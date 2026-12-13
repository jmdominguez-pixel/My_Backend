import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { DatabaseService } from '../database/database.service';

export interface DeliveryRecord extends RowDataPacket {
  delivery_id: number;
  order_id: number;
  delivery_address: string;
  delivery_date: string | Date | null;
  delivery_status: string;
}

@Injectable()
export class DeliveryService {
  constructor(private readonly db: DatabaseService) {}

  private async ensureOrderExists(orderId: number): Promise<void> {
    const [rows] = await this.db
      .getPool()
      .query<RowDataPacket[]>('SELECT order_id FROM Orders WHERE order_id = ?', [orderId]);
    if (!rows.length) {
      throw new NotFoundException(`Order #${orderId} not found`);
    }
  }

  private async ensureOrderHasNoDelivery(
    orderId: number,
    excludeDeliveryId?: number,
  ): Promise<void> {
    const sql = excludeDeliveryId
      ? 'SELECT delivery_id FROM Delivery WHERE order_id = ? AND delivery_id <> ?'
      : 'SELECT delivery_id FROM Delivery WHERE order_id = ?';
    const params = excludeDeliveryId ? [orderId, excludeDeliveryId] : [orderId];
    const [rows] = await this.db.getPool().query<RowDataPacket[]>(sql, params);
    if (rows.length) {
      throw new ConflictException(`Delivery already exists for Order #${orderId}`);
    }
  }

  private formatOptionalDateTime(input?: string | Date | null): string | null {
    if (input === undefined || input === null || input === '') {
      return null;
    }
    const d = new Date(input);
    if (Number.isNaN(d.getTime())) {
      throw new BadRequestException('Invalid delivery_date value');
    }
    return d.toISOString().slice(0, 19).replace('T', ' ');
  }

  async getAll(): Promise<DeliveryRecord[]> {
    const [rows] = await this.db.getPool().query<DeliveryRecord[]>('SELECT * FROM Delivery');
    return rows;
  }

  async findById(id: number): Promise<DeliveryRecord> {
    const [rows] = await this.db
      .getPool()
      .query<DeliveryRecord[]>('SELECT * FROM Delivery WHERE delivery_id = ?', [id]);
    if (!rows.length) {
      throw new NotFoundException(`Delivery #${id} not found`);
    }
    return rows[0];
  }

  async createDelivery(body: {
    order_id: number;
    delivery_address: string;
    delivery_date?: string | Date | null;
    delivery_status?: string;
  }): Promise<DeliveryRecord> {
    const orderId = Number(body.order_id);
    await this.ensureOrderExists(orderId);
    await this.ensureOrderHasNoDelivery(orderId);

    if (!body.delivery_address) {
      throw new BadRequestException('order_id and delivery_address are required');
    }

    const deliveryDate = this.formatOptionalDateTime(body.delivery_date);
    const deliveryStatus = body.delivery_status || 'Pending';

    const [result] = await this.db.getPool().execute<ResultSetHeader>(
      `INSERT INTO Delivery (order_id, delivery_address, delivery_date, delivery_status)
       VALUES (?, ?, ?, ?)`,
      [orderId, body.delivery_address, deliveryDate, deliveryStatus],
    );

    return this.findById(result.insertId);
  }

  async updateDelivery(
    id: number,
    body: Partial<{
      order_id: number;
      delivery_address: string;
      delivery_date: string | Date | null;
      delivery_status: string;
    }>,
  ): Promise<DeliveryRecord> {
    const current = await this.findById(id);
    const next = { ...current, ...body };
    const orderId = Number(next.order_id);

    await this.ensureOrderExists(orderId);
    await this.ensureOrderHasNoDelivery(orderId, id);

    const deliveryDate = this.formatOptionalDateTime(next.delivery_date);

    await this.db.getPool().execute<ResultSetHeader>(
      `UPDATE Delivery
       SET order_id = ?, delivery_address = ?, delivery_date = ?, delivery_status = ?
       WHERE delivery_id = ?`,
      [orderId, next.delivery_address, deliveryDate, next.delivery_status || 'Pending', id],
    );

    return this.findById(id);
  }

  async deleteDelivery(id: number): Promise<{ message: string; deletedId: number }> {
    const [result] = await this.db
      .getPool()
      .execute<ResultSetHeader>('DELETE FROM Delivery WHERE delivery_id = ?', [id]);
    if (!result.affectedRows) {
      throw new NotFoundException(`Delivery #${id} not found`);
    }
    return { message: 'Delivery deleted successfully', deletedId: id };
  }
}