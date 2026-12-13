import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { DatabaseService } from '../database/database.service';

export interface UserRecord extends RowDataPacket {
  user_id: number;
  customer_id: number | null;
  email: string;
  password: string;
  role: 'admin' | 'customer';
  created_at?: string | Date;
}

@Injectable()
export class UsersService {
  constructor(private readonly db: DatabaseService) {}

  private async ensureUsersTable(): Promise<void> {
    await this.db.getPool().query(`
      CREATE TABLE IF NOT EXISTS Users (
        user_id INT AUTO_INCREMENT,
        customer_id INT NULL,
        email VARCHAR(100) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'customer',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id),
        FOREIGN KEY (customer_id) REFERENCES Customer(customer_id)
          ON DELETE SET NULL
          ON UPDATE CASCADE
      )
    `);
  }

  private handleDbError(err: any, fallbackMessage: string): never {
    if (err?.status || err?.response) {
      throw err;
    }
    if (err?.code === 'ER_DUP_ENTRY') {
      throw new ConflictException('Record already exists');
    }
    if (err?.code === 'ER_NO_SUCH_TABLE') {
      throw new BadRequestException(
        `Database table missing (${err.sqlMessage || 'check MySQL defaultdb tables'})`,
      );
    }
    if (err?.code === 'ER_BAD_FIELD_ERROR') {
      throw new BadRequestException(
        `Database column mismatch (${err.sqlMessage || 'check Users table columns'})`,
      );
    }
    throw new InternalServerErrorException(err?.sqlMessage || fallbackMessage);
  }

  async getAll(): Promise<Omit<UserRecord, 'password'>[]> {
    try {
      await this.ensureUsersTable();
      const [rows] = await this.db
        .getPool()
        .query<RowDataPacket[]>('SELECT user_id, customer_id, email, role, created_at FROM Users');
      return rows as Omit<UserRecord, 'password'>[];
    } catch (err) {
      this.handleDbError(err, 'Failed to fetch users');
    }
  }

  async findById(id: number): Promise<Omit<UserRecord, 'password'>> {
    try {
      await this.ensureUsersTable();
      const [rows] = await this.db
        .getPool()
        .query<RowDataPacket[]>(
          'SELECT user_id, customer_id, email, role, created_at FROM Users WHERE user_id = ?',
          [id],
        );
      if (!rows.length) {
        throw new NotFoundException(`User #${id} not found`);
      }
      return rows[0] as Omit<UserRecord, 'password'>;
    } catch (err) {
      this.handleDbError(err, 'Failed to fetch user');
    }
  }

  async register(body: {
    email?: string;
    username?: string;
    password: string;
    customer_id?: number | null;
    role?: 'admin' | 'customer';
  }): Promise<{ user: Omit<UserRecord, 'password'> }> {
    const loginIdentifier = (body.email || body.username || '').trim();
    if (!loginIdentifier || !body.password) {
      throw new BadRequestException('email and password are required');
    }

    try {
      await this.ensureUsersTable();

      const [existing] = await this.db
        .getPool()
        .query<RowDataPacket[]>('SELECT user_id FROM Users WHERE email = ?', [loginIdentifier]);
      if (existing.length) {
        throw new ConflictException('Email already registered');
      }

      const safeRole: 'admin' | 'customer' = body.role === 'admin' ? 'admin' : 'customer';
      let customerId = body.customer_id ? Number(body.customer_id) : null;

      if (customerId) {
        const [cust] = await this.db
          .getPool()
          .query<RowDataPacket[]>('SELECT customer_id FROM Customer WHERE customer_id = ?', [
            customerId,
          ]);
        if (!cust.length) {
          customerId = null;
        }
      }

      if (!customerId) {
        const [custByEmail] = await this.db
          .getPool()
          .query<RowDataPacket[]>('SELECT customer_id FROM Customer WHERE email = ? LIMIT 1', [
            loginIdentifier,
          ]);
        if (custByEmail.length) {
          customerId = Number(custByEmail[0].customer_id);
        }
      }

      const [result] = await this.db.getPool().execute<ResultSetHeader>(
        `INSERT INTO Users (customer_id, email, password, role)
         VALUES (?, ?, ?, ?)`,
        [customerId, loginIdentifier, body.password, safeRole],
      );

      const user = await this.findById(result.insertId);
      return { user };
    } catch (err) {
      this.handleDbError(err, 'Failed to register user');
    }
  }

  async login(email: string | undefined, password: string, username?: string) {
    if (!password) {
      throw new BadRequestException('Password is required');
    }

    const identifier = (email || username || '').trim();

    try {
      await this.ensureUsersTable();

      const [rows] = identifier
        ? await this.db
            .getPool()
            .query<UserRecord[]>('SELECT * FROM Users WHERE email = ? LIMIT 1', [identifier])
        : await this.db
            .getPool()
            .query<UserRecord[]>('SELECT * FROM Users WHERE password = ? LIMIT 1', [password]);

      const user = rows[0];
      if (!user || user.password !== password) {
        throw new BadRequestException('Invalid credentials');
      }

      return {
        user: {
          user_id: user.user_id,
          customer_id: user.customer_id,
          email: user.email,
          role: user.role,
        },
      };
    } catch (err) {
      this.handleDbError(err, 'Login failed');
    }
  }

  async updateRole(id: number, role: 'admin' | 'customer') {
    if (role !== 'admin' && role !== 'customer') {
      throw new BadRequestException('Role must be admin or customer');
    }
    try {
      await this.ensureUsersTable();
      const [result] = await this.db
        .getPool()
        .execute<ResultSetHeader>('UPDATE Users SET role = ? WHERE user_id = ?', [role, id]);
      if (!result.affectedRows) {
        throw new NotFoundException(`User #${id} not found`);
      }
      return this.findById(id);
    } catch (err) {
      this.handleDbError(err, 'Failed to update user role');
    }
  }

  async deleteUser(id: number): Promise<{ message: string; deletedId: number }> {
    try {
      await this.ensureUsersTable();
      const [result] = await this.db
        .getPool()
        .execute<ResultSetHeader>('DELETE FROM Users WHERE user_id = ?', [id]);
      if (!result.affectedRows) {
        throw new NotFoundException(`User #${id} not found`);
      }
      return { message: 'User deleted successfully', deletedId: id };
    } catch (err) {
      this.handleDbError(err, 'Failed to delete user');
    }
  }
}