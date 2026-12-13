import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { DatabaseService } from '../database/database.service';

export interface StaffRecord extends RowDataPacket {
  staff_id: number;
  restaurant_id: number;
  first_name: string;
  last_name: string;
  role: string;
  phone: string;
}

@Injectable()
export class StaffService {
  constructor(private readonly db: DatabaseService) {}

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

  async getAll(): Promise<StaffRecord[]> {
    const [rows] = await this.db.getPool().query<StaffRecord[]>('SELECT * FROM Staff');
    return rows;
  }

  async findById(id: number): Promise<StaffRecord> {
    const [rows] = await this.db
      .getPool()
      .query<StaffRecord[]>('SELECT * FROM Staff WHERE staff_id = ?', [id]);
    if (!rows.length) {
      throw new NotFoundException(`Staff #${id} not found`);
    }
    return rows[0];
  }

  async createStaff(body: {
    restaurant_id: number;
    first_name: string;
    last_name: string;
    role: string;
    phone: string;
  }): Promise<StaffRecord> {
    const restaurantId = Number(body.restaurant_id);
    await this.ensureRestaurantExists(restaurantId);

    if (!body.first_name || !body.last_name || !body.role || !body.phone) {
      throw new BadRequestException('restaurant_id, first_name, last_name, role, and phone are required');
    }

    const [result] = await this.db.getPool().execute<ResultSetHeader>(
      `INSERT INTO Staff (restaurant_id, first_name, last_name, role, phone)
       VALUES (?, ?, ?, ?, ?)`,
      [restaurantId, body.first_name, body.last_name, body.role, body.phone],
    );

    return this.findById(result.insertId);
  }

  async updateStaff(
    id: number,
    body: Partial<{
      restaurant_id: number;
      first_name: string;
      last_name: string;
      role: string;
      phone: string;
    }>,
  ): Promise<StaffRecord> {
    const current = await this.findById(id);
    const next = { ...current, ...body };
    const restaurantId = Number(next.restaurant_id);
    await this.ensureRestaurantExists(restaurantId);

    await this.db.getPool().execute<ResultSetHeader>(
      `UPDATE Staff
       SET restaurant_id = ?, first_name = ?, last_name = ?, role = ?, phone = ?
       WHERE staff_id = ?`,
      [restaurantId, next.first_name, next.last_name, next.role, next.phone, id],
    );

    return this.findById(id);
  }

  async deleteStaff(id: number): Promise<{ message: string; deletedId: number }> {
    const [result] = await this.db
      .getPool()
      .execute<ResultSetHeader>('DELETE FROM Staff WHERE staff_id = ?', [id]);
    if (!result.affectedRows) {
      throw new NotFoundException(`Staff #${id} not found`);
    }
    return { message: 'Staff deleted successfully', deletedId: id };
  }
}