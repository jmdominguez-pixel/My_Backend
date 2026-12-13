import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { DatabaseService } from '../database/database.service';

export interface UserRecord extends RowDataPacket {
  user_id: number;
  customer_id: number | null;
  email: string;
  password: string;
  role: 'admin' | 'customer';
  created_at: string | Date;
}

@Injectable()
export class UsersService {
  constructor(private readonly db: DatabaseService) {}

  async getAll(): Promise<Omit<UserRecord, 'password'>[]> {
    const [rows] = await this.db
      .getPool()
      .query<RowDataPacket[]>('SELECT user_id, customer_id, email, role, created_at FROM Users');
    return rows as Omit<UserRecord, 'password'>[];
  }

  async findById(id: number): Promise<Omit<UserRecord, 'password'>> {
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
  }

  async register(body: {
    email: string;
    password: string;
    customer_id?: number | null;
    role?: 'admin' | 'customer';
  }): Promise<{ user: Omit<UserRecord, 'password'> }> {
    if (!body.email || !body.password) {
      throw new BadRequestException('email and password are required');
    }

    const [existing] = await this.db
      .getPool()
      .query<RowDataPacket[]>('SELECT user_id FROM Users WHERE email = ?', [body.email]);
    if (existing.length) {
      throw new ConflictException('Email already registered');
    }

    // Public registration always creates a 'customer' account unless created by an admin
    const safeRole: 'admin' | 'customer' = body.role === 'admin' ? 'admin' : 'customer';
    const customerId = body.customer_id ? Number(body.customer_id) : null;

    if (customerId) {
      const [cust] = await this.db
        .getPool()
        .query<RowDataPacket[]>('SELECT customer_id FROM Customer WHERE customer_id = ?', [customerId]);
      if (!cust.length) {
        throw new NotFoundException(`Customer #${customerId} not found`);
      }
    }

    const [result] = await this.db.getPool().execute<ResultSetHeader>(
      `INSERT INTO Users (customer_id, email, password, role)
       VALUES (?, ?, ?, ?)`,
      [customerId, body.email, body.password, safeRole],
    );

    const user = await this.findById(result.insertId);
    return { user };
  }

  async login(email: string, password: string) {
    const [rows] = await this.db
      .getPool()
      .query<UserRecord[]>('SELECT * FROM Users WHERE email = ? LIMIT 1', [email]);

    const user = rows[0];
    if (!user || user.password !== password) {
      throw new BadRequestException('Invalid email or password');
    }

    return {
      user: {
        user_id: user.user_id,
        customer_id: user.customer_id,
        email: user.email,
        role: user.role,
      },
    };
  }

  async updateRole(id: number, role: 'admin' | 'customer') {
    if (role !== 'admin' && role !== 'customer') {
      throw new BadRequestException('Role must be admin or customer');
    }
    const [result] = await this.db
      .getPool()
      .execute<ResultSetHeader>('UPDATE Users SET role = ? WHERE user_id = ?', [role, id]);
    if (!result.affectedRows) {
      throw new NotFoundException(`User #${id} not found`);
    }
    return this.findById(id);
  }

  async deleteUser(id: number): Promise<{ message: string; deletedId: number }> {
    const [result] = await this.db
      .getPool()
      .execute<ResultSetHeader>('DELETE FROM Users WHERE user_id = ?', [id]);
    if (!result.affectedRows) {
      throw new NotFoundException(`User #${id} not found`);
    }
    return { message: 'User deleted successfully', deletedId: id };
  }
}