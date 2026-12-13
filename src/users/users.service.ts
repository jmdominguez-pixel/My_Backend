import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { createHmac } from 'crypto';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { DatabaseService } from '../database/database.service';

export interface UserRecord extends RowDataPacket {
  user_id: number;
  username: string;
  password: string;
  role: string;
  refresh_token?: string | null;
  created_at?: string | Date;
  updated_at?: string | Date;
}

export interface CustomerAuthRecord extends RowDataPacket {
  customer_id: number;
  first_name: string;
  last_name: string;
  email: string;
  password: string;
}

@Injectable()
export class UsersService {
  private readonly tokenSecret = process.env.JWT_SECRET || 'kusinaflow_dev_secret';

  constructor(private readonly db: DatabaseService) {}

  private signBearerToken(payload: Record<string, string | number | null>): string {
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const body = Buffer.from(
      JSON.stringify({ ...payload, iat: Math.floor(Date.now() / 1000) }),
    ).toString('base64url');
    const signature = createHmac('sha256', this.tokenSecret)
      .update(`${header}.${body}`)
      .digest('base64url');
    return `${header}.${body}.${signature}`;
  }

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
          'SELECT user_id, username, role, created_at, updated_at FROM users',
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
          'SELECT user_id, username, role, created_at, updated_at FROM users WHERE user_id = ?',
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
    role?: string;
  }) {
    const loginName = (body.username || body.email || '').trim();
    if (!loginName || !body.password) {
      throw new BadRequestException('username and password are required');
    }

    try {
      const [existing] = await this.db
        .getPool()
        .query<RowDataPacket[]>('SELECT user_id FROM users WHERE username = ?', [loginName]);
      if (existing.length) {
        throw new ConflictException('Username already registered');
      }

      const [result] = await this.db.getPool().execute<ResultSetHeader>(
        `INSERT INTO users (username, password, role)
         VALUES (?, ?, 'admin')`,
        [loginName, body.password],
      );

      const user = await this.findById(result.insertId);
      const token = this.signBearerToken({
        sub: user.user_id,
        username: user.username,
        role: 'admin',
      });

      return { user, access_token: token, token };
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
      // 1. Check separate admin `users` table first
      const [adminRows] = identifier
        ? await this.db
            .getPool()
            .query<UserRecord[]>('SELECT * FROM users WHERE username = ? LIMIT 1', [identifier])
        : await this.db
            .getPool()
            .query<UserRecord[]>('SELECT * FROM users WHERE password = ? LIMIT 1', [password]);

      const adminUser = adminRows[0];
      if (adminUser && adminUser.password === password) {
        const userPayload = {
          user_id: adminUser.user_id,
          username: adminUser.username,
          email: adminUser.username,
          role: 'admin' as const,
        };
        const token = this.signBearerToken({
          sub: adminUser.user_id,
          username: adminUser.username,
          role: 'admin',
        });

        return {
          user: userPayload,
          access_token: token,
          token,
        };
      }

      // 2. Otherwise check separate `Customer` table by email
      if (identifier) {
        const [customerRows] = await this.db
          .getPool()
          .query<CustomerAuthRecord[]>('SELECT * FROM Customer WHERE email = ? LIMIT 1', [
            identifier,
          ]);
        const customer = customerRows[0];
        if (customer && customer.password === password) {
          const customerPayload = {
            customer_id: customer.customer_id,
            username: `${customer.first_name} ${customer.last_name}`.trim(),
            email: customer.email,
            role: 'customer' as const,
          };
          const token = this.signBearerToken({
            sub: customer.customer_id,
            customer_id: customer.customer_id,
            email: customer.email,
            role: 'customer',
          });

          return {
            user: customerPayload,
            access_token: token,
            token,
          };
        }
      }

      throw new BadRequestException('Invalid credentials');
    } catch (err) {
      this.handleDbError(err, 'Login failed');
    }
  }

  async updateRole(id: number, role: string) {
    if (role !== 'admin') {
      throw new BadRequestException('Role must be admin');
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