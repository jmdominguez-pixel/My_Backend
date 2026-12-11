import { Injectable, NotFoundException } from '@nestjs/common';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { DatabaseService } from '../database/database.service';

export interface RestaurantRecord extends RowDataPacket {
  restaurant_id: number;
  restaurant_name: string;
  phone: string;
  address: string;
}

@Injectable()
export class RestaurantService {
  constructor(private readonly db: DatabaseService) {}

  async getAll(): Promise<RestaurantRecord[]> {
    const [rows] = await this.db.getPool().query<RestaurantRecord[]>('SELECT * FROM Restaurant');
    return rows;
  }

  async findById(id: number): Promise<RestaurantRecord> {
    const [rows] = await this.db
      .getPool()
      .query<RestaurantRecord[]>('SELECT * FROM Restaurant WHERE restaurant_id = ?', [id]);
    if (!rows.length) {
      throw new NotFoundException(`Restaurant #${id} not found`);
    }
    return rows[0];
  }

  async createRestaurant(
    restaurant_name: string,
    phone: string,
    address: string,
  ): Promise<RestaurantRecord> {
    const [result] = await this.db.getPool().execute<ResultSetHeader>(
      `INSERT INTO Restaurant (restaurant_name, phone, address)
       VALUES (?, ?, ?)`,
      [restaurant_name, phone, address],
    );

    return this.findById(result.insertId);
  }

  async updateRestaurant(
    id: number,
    body: Partial<Omit<RestaurantRecord, 'restaurant_id'>>,
  ): Promise<RestaurantRecord> {
    const current = await this.findById(id);
    const next = { ...current, ...body };

    await this.db.getPool().execute<ResultSetHeader>(
      `UPDATE Restaurant
       SET restaurant_name = ?, phone = ?, address = ?
       WHERE restaurant_id = ?`,
      [next.restaurant_name, next.phone, next.address, id],
    );

    return this.findById(id);
  }

  async deleteRestaurant(id: number): Promise<{ message: string; deletedId: number }> {
    const [result] = await this.db
      .getPool()
      .execute<ResultSetHeader>('DELETE FROM Restaurant WHERE restaurant_id = ?', [id]);
    if (!result.affectedRows) {
      throw new NotFoundException(`Restaurant #${id} not found`);
    }
    return { message: 'Restaurant deleted successfully', deletedId: id };
  }
}