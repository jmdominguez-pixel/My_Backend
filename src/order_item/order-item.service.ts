import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { DatabaseService } from '../database/database.service';

export interface OrderItemRecord extends RowDataPacket {
  order_item_id: number;
  order_id: number;
  food_id: number;
  quantity: number;
  subtotal: number;
}

@Injectable()
export class OrderItemService {
  constructor(private readonly db: DatabaseService) {}

  private async ensureOrderExists(orderId: number): Promise<void> {
    const [rows] = await this.db
      .getPool()
      .query<RowDataPacket[]>('SELECT order_id FROM Orders WHERE order_id = ?', [orderId]);
    if (!rows.length) {
      throw new NotFoundException(`Order #${orderId} not found`);
    }
  }

  private async ensureFoodItemExists(foodId: number): Promise<void> {
    const [rows] = await this.db
      .getPool()
      .query<RowDataPacket[]>('SELECT food_id FROM Food_Item WHERE food_id = ?', [foodId]);
    if (!rows.length) {
      throw new NotFoundException(`Food_Item #${foodId} not found`);
    }
  }

  async getAll(): Promise<OrderItemRecord[]> {
    const [rows] = await this.db.getPool().query<OrderItemRecord[]>('SELECT * FROM Order_Item');
    return rows;
  }

  async findById(id: number): Promise<OrderItemRecord> {
    const [rows] = await this.db
      .getPool()
      .query<OrderItemRecord[]>('SELECT * FROM Order_Item WHERE order_item_id = ?', [id]);
    if (!rows.length) {
      throw new NotFoundException(`Order_Item #${id} not found`);
    }
    return rows[0];
  }

  async createOrderItem(body: {
    order_id: number;
    food_id: number;
    quantity?: number;
    subtotal: number;
  }): Promise<OrderItemRecord> {
    const orderId = Number(body.order_id);
    const foodId = Number(body.food_id);

    await this.ensureOrderExists(orderId);
    await this.ensureFoodItemExists(foodId);

    if (body.subtotal === undefined || Number.isNaN(Number(body.subtotal))) {
      throw new BadRequestException('subtotal is required');
    }

    const quantity = body.quantity !== undefined ? Number(body.quantity) : 1;

    const [result] = await this.db.getPool().execute<ResultSetHeader>(
      `INSERT INTO Order_Item (order_id, food_id, quantity, subtotal)
       VALUES (?, ?, ?, ?)`,
      [orderId, foodId, quantity, Number(body.subtotal)],
    );

    return this.findById(result.insertId);
  }

  async updateOrderItem(
    id: number,
    body: Partial<{
      order_id: number;
      food_id: number;
      quantity: number;
      subtotal: number;
    }>,
  ): Promise<OrderItemRecord> {
    const current = await this.findById(id);
    const next = { ...current, ...body };

    const orderId = Number(next.order_id);
    const foodId = Number(next.food_id);
    await this.ensureOrderExists(orderId);
    await this.ensureFoodItemExists(foodId);

    await this.db.getPool().execute<ResultSetHeader>(
      `UPDATE Order_Item
       SET order_id = ?, food_id = ?, quantity = ?, subtotal = ?
       WHERE order_item_id = ?`,
      [
        orderId,
        foodId,
        next.quantity !== undefined ? Number(next.quantity) : 1,
        Number(next.subtotal),
        id,
      ],
    );

    return this.findById(id);
  }

  async deleteOrderItem(id: number): Promise<{ message: string; deletedId: number }> {
    const [result] = await this.db
      .getPool()
      .execute<ResultSetHeader>('DELETE FROM Order_Item WHERE order_item_id = ?', [id]);
    if (!result.affectedRows) {
      throw new NotFoundException(`Order_Item #${id} not found`);
    }
    return { message: 'Order_Item deleted successfully', deletedId: id };
  }
}