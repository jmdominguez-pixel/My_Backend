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
  username: string;
  password: string;
  role: string;
  refresh_token?: string | null;
  created_at?: string | Date;
  updated_at?: string | Date;
}

@Injectable()
export class UsersService {
  constructor(private readonly db: DatabaseService) {}

  private handleDbError(err: any, fallbackMessage: string): never {
    if (err?.status || err?.response) {
      throw err;
    }
    if (err?.code === 'ER_DUP_ENTRY') {
      throw new ConflictException('Username already exists');
    }
    if (err?.code === 'ER_NO_SUCH_TABLE') {
      throw new BadRequestException(`Database table missing (${err.sqlMessage})`);
    }
    if (err?.code === 'ER_BAD_FIELD_ERROR') {
      throw new BadRequestException(`Database column mismatch (${err.sqlMessage})`);
    }
    throw new InternalServerErrorException(err?.sqlMessage || fallbackMessage);
  }

  async getAll(): Promise<Omit<UserRecord, 'password' | 'refresh_token'>[]> {
    try {
      const [rows] = await this.db
        .getPool()
        .query<RowDataPacket[]>(
          'SELECT user_id, customer_id, username, role, created_at, updated_at FROM users',
        );
      return rows as Omit<UserRecord, 'password' | 'refresh_token'>[];
    } catch (err) {
      this.handleDbError(err, 'Failed to fetch users');
    }
  }

  async findById(id: number): Promise<Omit<UserRecord, 'password' | 'refresh_token'>> {
    try {
      const [rows] = await this.db
        .getPool()
        .query<RowDataPacket[]>(
          'SELECT user_id, customer_id, username, role, created_at, updated_at FROM users WHERE user_id = ?',
          [id],
        );
      if (!rows.length) {
        throw new NotFoundException(`User #${id} not found`);
      }
      return rows[0] as Omit<UserRecord, 'password' | 'refresh_token'>;
    } catch (err) {
      this.handleDbError(err, 'Failed to fetch user');
    }
  }

  async register(body: {
    email?: string;
    username?: string;
    password: string;
    customer_id?: number | null;
    role?: string;
  }) {
    const loginName = (body.username || body.email || '').trim();
    if (!loginName || !body.password) {
      throw new BadRequestException('username/email and password are required');
    }

    try {
      const [existing] = await this.db
        .getPool()
        .query<RowDataPacket[]>('SELECT user_id FROM users WHERE username = ?', [loginName]);
      if (existing.length) {
        throw new ConflictException('Username already registered');
      }

      const safeRole =
        (body.role || 'customer').toLowerCase() === 'admin' ? 'admin' : 'customer';
      let customerId = body.customer_id ? Number(body.customer_id) : null;

      if (!customerId && body.email) {
        const [custByEmail] = await this.db
          .getPool()
          .query<RowDataPacket[]>('SELECT customer_id FROM Customer WHERE email = ? LIMIT 1', [
            body.email.trim(),
          ]);
        if (custByEmail.length) {
          customerId = Number(custByEmail[0].customer_id);
        }
      }

      const [result] = await this.db.getPool().execute<ResultSetHeader>(
        `INSERT INTO users (customer_id, username, password, role)
         VALUES (?, ?, ?, ?)`,
        [customerId, loginName, body.password, safeRole],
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

    const identifier = (username || email || '').trim();

    try {
      const [rows] = identifier
        ? await this.db
            .getPool()
            .query<UserRecord[]>('SELECT * FROM users WHERE username = ? LIMIT 1', [identifier])
        : await this.db
            .getPool()
            .query<UserRecord[]>('SELECT * FROM users WHERE password = ? LIMIT 1', [password]);

      const user = rows[0];
      if (!user || user.password !== password) {
        throw new BadRequestException('Invalid credentials');
      }

      return {
        user: {
          user_id: user.user_id,
          customer_id: user.customer_id,
          username: user.username,
          email: user.username,
          role: user.role,
        },
      };
    } catch (err) {
      this.handleDbError(err, 'Login failed');
    }
  }

  async updateRole(id: number, role: string) {
    if (role !== 'admin' && role !== 'customer' && role !== 'user') {
      throw new BadRequestException('Role must be admin, customer, or user');
    }
    try {
      const [result] = await this.db
        .getPool()
        .execute<ResultSetHeader>('UPDATE users SET role = ? WHERE user_id = ?', [role, id]);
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
      const [result] = await this.db
        .getPool()
        .execute<ResultSetHeader>('DELETE FROM users WHERE user_id = ?', [id]);
      if (!result.affectedRows) {
        throw new NotFoundException(`User #${id} not found`);
      }
      return { message: 'User deleted successfully', deletedId: id };
    } catch (err) {
      this.handleDbError(err, 'Failed to delete user');
    }
  }
}