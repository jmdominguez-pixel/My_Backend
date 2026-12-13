import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { DatabaseService } from '../database/database.service';

export interface PaymentRecord extends RowDataPacket {
  payment_id: number;
  order_id: number;
  payment_date: string | Date;
  payment_method: string;
  payment_status: string;
  amount: number;
}

@Injectable()
export class PaymentService {
  constructor(private readonly db: DatabaseService) {}

  private async ensureOrderExists(orderId: number): Promise<void> {
    const [rows] = await this.db
      .getPool()
      .query<RowDataPacket[]>('SELECT order_id FROM Orders WHERE order_id = ?', [orderId]);
    if (!rows.length) {
      throw new NotFoundException(`Order #${orderId} not found`);
    }
  }

  private async ensureOrderNotAlreadyPaid(orderId: number, excludePaymentId?: number): Promise<void> {
    const sql = excludePaymentId
      ? 'SELECT payment_id FROM Payment WHERE order_id = ? AND payment_id <> ?'
      : 'SELECT payment_id FROM Payment WHERE order_id = ?';
    const params = excludePaymentId ? [orderId, excludePaymentId] : [orderId];
    const [rows] = await this.db.getPool().query<RowDataPacket[]>(sql, params);
    if (rows.length) {
      throw new ConflictException(`Payment already exists for Order #${orderId}`);
    }
  }

  private formatMySqlDateTime(input?: string | Date): string {
    const d = input ? new Date(input) : new Date();
    if (Number.isNaN(d.getTime())) {
      throw new BadRequestException('Invalid payment_date value');
    }
    return d.toISOString().slice(0, 19).replace('T', ' ');
  }

  async getAll(): Promise<PaymentRecord[]> {
    const [rows] = await this.db.getPool().query<PaymentRecord[]>('SELECT * FROM Payment');
    return rows;
  }

  async findById(id: number): Promise<PaymentRecord> {
    const [rows] = await this.db
      .getPool()
      .query<PaymentRecord[]>('SELECT * FROM Payment WHERE payment_id = ?', [id]);
    if (!rows.length) {
      throw new NotFoundException(`Payment #${id} not found`);
    }
    return rows[0];
  }

  async createPayment(body: {
    order_id: number;
    payment_date?: string | Date;
    payment_method: string;
    payment_status?: string;
    amount: number;
  }): Promise<PaymentRecord> {
    const orderId = Number(body.order_id);
    await this.ensureOrderExists(orderId);
    await this.ensureOrderNotAlreadyPaid(orderId);

    if (!body.payment_method || body.amount === undefined || Number.isNaN(Number(body.amount))) {
      throw new BadRequestException('order_id, payment_method, and amount are required');
    }

    const paymentDate = this.formatMySqlDateTime(body.payment_date);
    const paymentStatus = body.payment_status || 'Pending';

    const [result] = await this.db.getPool().execute<ResultSetHeader>(
      `INSERT INTO Payment (order_id, payment_date, payment_method, payment_status, amount)
       VALUES (?, ?, ?, ?, ?)`,
      [orderId, paymentDate, body.payment_method, paymentStatus, Number(body.amount)],
    );

    return this.findById(result.insertId);
  }

  async updatePayment(
    id: number,
    body: Partial<{
      order_id: number;
      payment_date: string | Date;
      payment_method: string;
      payment_status: string;
      amount: number;
    }>,
  ): Promise<PaymentRecord> {
    const current = await this.findById(id);
    const next = { ...current, ...body };
    const orderId = Number(next.order_id);

    await this.ensureOrderExists(orderId);
    await this.ensureOrderNotAlreadyPaid(orderId, id);

    const paymentDate = this.formatMySqlDateTime(next.payment_date);

    await this.db.getPool().execute<ResultSetHeader>(
      `UPDATE Payment
       SET order_id = ?, payment_date = ?, payment_method = ?, payment_status = ?, amount = ?
       WHERE payment_id = ?`,
      [
        orderId,
        paymentDate,
        next.payment_method,
        next.payment_status || 'Pending',
        Number(next.amount),
        id,
      ],
    );

    return this.findById(id);
  }

  async deletePayment(id: number): Promise<{ message: string; deletedId: number }> {
    const [result] = await this.db
      .getPool()
      .execute<ResultSetHeader>('DELETE FROM Payment WHERE payment_id = ?', [id]);
    if (!result.affectedRows) {
      throw new NotFoundException(`Payment #${id} not found`);
    }
    return { message: 'Payment deleted successfully', deletedId: id };
  }
}