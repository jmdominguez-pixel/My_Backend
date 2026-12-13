import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { DatabaseService } from '../database/database.service';

export interface OrdersRecord extends RowDataPacket {
  order_id: number;
  customer_id: number;
  restaurant_id: number;
  order_date: string | Date;
  total_amount: number;
  order_status: string;
}

@Injectable()
export class OrdersService {
  constructor(private readonly db: DatabaseService) {}

  private async ensureCustomerExists(customerId: number): Promise<void> {
    const [rows] = await this.db
      .getPool()
      .query<RowDataPacket[]>('SELECT customer_id FROM Customer WHERE customer_id = ?', [customerId]);
    if (!rows.length) {
      throw new NotFoundException(`Customer #${customerId} not found`);
    }
  }

  private async ensureRestaurantExists(restaurantId: number): Promise<void> {
    const [rows] = await this.db
      .getPool()
      .query<RowDataPacket[]>('SELECT restaurant_id FROM Restaurant WHERE restaurant_id = ?', [
        restaurantId,
      ]);
    if (!rows.length) {
      throw new NotFoundException(`Restaurant #${restaurantId} not found`);
    }
  }

  private formatMySqlDateTime(input?: string | Date): string {
    const d = input ? new Date(input) : new Date();
    if (Number.isNaN(d.getTime())) {
      throw new BadRequestException('Invalid order_date value');
    }
    return d.toISOString().slice(0, 19).replace('T', ' ');
  }

  async getAll(): Promise<OrdersRecord[]> {
    const [rows] = await this.db.getPool().query<OrdersRecord[]>('SELECT * FROM Orders');
    return rows;
  }

  async findById(id: number): Promise<OrdersRecord> {
    const [rows] = await this.db
      .getPool()
      .query<OrdersRecord[]>('SELECT * FROM Orders WHERE order_id = ?', [id]);
    if (!rows.length) {
      throw new NotFoundException(`Order #${id} not found`);
    }
    return rows[0];
  }

  async createOrder(body: {
    customer_id: number;
    restaurant_id: number;
    order_date?: string | Date;
    total_amount: number;
    order_status?: string;
  }): Promise<OrdersRecord> {
    const customerId = Number(body.customer_id);
    const restaurantId = Number(body.restaurant_id);

    await this.ensureCustomerExists(customerId);
    await this.ensureRestaurantExists(restaurantId);

    if (body.total_amount === undefined || Number.isNaN(Number(body.total_amount))) {
      throw new BadRequestException('total_amount is required');
    }

    const orderDate = this.formatMySqlDateTime(body.order_date);
    const orderStatus = body.order_status || 'Pending';

    const [result] = await this.db.getPool().execute<ResultSetHeader>(
      `INSERT INTO Orders (customer_id, restaurant_id, order_date, total_amount, order_status)
       VALUES (?, ?, ?, ?, ?)`,
      [customerId, restaurantId, orderDate, Number(body.total_amount), orderStatus],
    );

    return this.findById(result.insertId);
  }

  async updateOrder(
    id: number,
    body: Partial<{
      customer_id: number;
      restaurant_id: number;
      order_date: string | Date;
      total_amount: number;
      order_status: string;
    }>,
  ): Promise<OrdersRecord> {
    const current = await this.findById(id);
    const next = { ...current, ...body };

    const customerId = Number(next.customer_id);
    const restaurantId = Number(next.restaurant_id);
    await this.ensureCustomerExists(customerId);
    await this.ensureRestaurantExists(restaurantId);

    const orderDate = this.formatMySqlDateTime(next.order_date);

    await this.db.getPool().execute<ResultSetHeader>(
      `UPDATE Orders
       SET customer_id = ?, restaurant_id = ?, order_date = ?, total_amount = ?, order_status = ?
       WHERE order_id = ?`,
      [
        customerId,
        restaurantId,
        orderDate,
        Number(next.total_amount),
        next.order_status || 'Pending',
        id,
      ],
    );

    return this.findById(id);
  }

  async deleteOrder(id: number): Promise<{ message: string; deletedId: number }> {
    const [result] = await this.db
      .getPool()
      .execute<ResultSetHeader>('DELETE FROM Orders WHERE order_id = ?', [id]);
    if (!result.affectedRows) {
      throw new NotFoundException(`Order #${id} not found`);
    }
    return { message: 'Order deleted successfully', deletedId: id };
  }
}