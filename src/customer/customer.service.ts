import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { DatabaseService } from '../database/database.service';

export interface CustomerRecord extends RowDataPacket {
  customer_id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  address: string;
  password: string;
}

@Injectable()
export class CustomerService {
  constructor(private readonly db: DatabaseService) {}

  async getAll(): Promise<CustomerRecord[]> {
    const [rows] = await this.db.getPool().query<CustomerRecord[]>('SELECT * FROM Customer');
    return rows;
  }

  async findById(id: number): Promise<CustomerRecord> {
    const [rows] = await this.db
      .getPool()
      .query<CustomerRecord[]>('SELECT * FROM Customer WHERE customer_id = ?', [id]);
    if (!rows.length) {
      throw new NotFoundException(`Customer #${id} not found`);
    }
    return rows[0];
  }

  async createCustomer(
    first_name: string,
    last_name: string,
    email: string,
    phone: string,
    address: string,
    password: string,
  ): Promise<CustomerRecord> {
    const [existing] = await this.db
      .getPool()
      .query<RowDataPacket[]>('SELECT customer_id FROM Customer WHERE email = ?', [email]);
    if (existing.length) {
      throw new ConflictException('Email already exists');
    }

    const [result] = await this.db.getPool().execute<ResultSetHeader>(
      `INSERT INTO Customer (first_name, last_name, email, phone, address, password)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [first_name, last_name, email, phone, address, password],
    );

    return this.findById(result.insertId);
  }

  async updateCustomer(
    id: number,
    body: Partial<Omit<CustomerRecord, 'customer_id'>>,
  ): Promise<CustomerRecord> {
    const current = await this.findById(id);

    if (body.email && body.email !== current.email) {
      const [duplicate] = await this.db
        .getPool()
        .query<RowDataPacket[]>(
          'SELECT customer_id FROM Customer WHERE email = ? AND customer_id <> ?',
          [body.email, id],
        );
      if (duplicate.length) {
        throw new ConflictException('Email already exists');
      }
    }

    const next = { ...current, ...body };
    await this.db.getPool().execute<ResultSetHeader>(
      `UPDATE Customer
       SET first_name = ?, last_name = ?, email = ?, phone = ?, address = ?, password = ?
       WHERE customer_id = ?`,
      [next.first_name, next.last_name, next.email, next.phone, next.address, next.password, id],
    );

    return this.findById(id);
  }

  async deleteCustomer(id: number): Promise<{ message: string; deletedId: number }> {
    const [result] = await this.db
      .getPool()
      .execute<ResultSetHeader>('DELETE FROM Customer WHERE customer_id = ?', [id]);
    if (!result.affectedRows) {
      throw new NotFoundException(`Customer #${id} not found`);
    }
    return { message: 'Customer deleted successfully', deletedId: id };
  }
}