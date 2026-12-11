import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { DatabaseService } from '../database/database.service';
import { RestaurantService } from '../restaurant/restaurant.service';

export interface CategoryRecord extends RowDataPacket {
  category_id: number;
  restaurant_id: number;
  category_name: string;
}

@Injectable()
export class CategoryService {
  constructor(
    private readonly db: DatabaseService,
    private readonly restaurantService: RestaurantService,
  ) {}

  async getAll(): Promise<CategoryRecord[]> {
    const [rows] = await this.db.getPool().query<CategoryRecord[]>('SELECT * FROM Category');
    return rows;
  }

  async findById(id: number): Promise<CategoryRecord> {
    const [rows] = await this.db
      .getPool()
      .query<CategoryRecord[]>('SELECT * FROM Category WHERE category_id = ?', [id]);
    if (!rows.length) {
      throw new NotFoundException(`Category #${id} not found`);
    }
    return rows[0];
  }

  async createCategory(
    restaurant_id: number,
    category_name: string,
  ): Promise<CategoryRecord> {
    const numericRestaurantId = Number(restaurant_id);
    await this.restaurantService.findById(numericRestaurantId);

    if (!category_name) {
      throw new BadRequestException('category_name is required');
    }

    const [result] = await this.db.getPool().execute<ResultSetHeader>(
      `INSERT INTO Category (restaurant_id, category_name)
       VALUES (?, ?)`,
      [numericRestaurantId, category_name],
    );

    return this.findById(result.insertId);
  }

  async updateCategory(
    id: number,
    body: Partial<Omit<CategoryRecord, 'category_id'>>,
  ): Promise<CategoryRecord> {
    const current = await this.findById(id);
    const next = { ...current, ...body };
    const numericRestaurantId = Number(next.restaurant_id);

    await this.restaurantService.findById(numericRestaurantId);

    await this.db.getPool().execute<ResultSetHeader>(
      `UPDATE Category
       SET restaurant_id = ?, category_name = ?
       WHERE category_id = ?`,
      [numericRestaurantId, next.category_name, id],
    );

    return this.findById(id);
  }

  async deleteCategory(id: number): Promise<{ message: string; deletedId: number }> {
    const [result] = await this.db
      .getPool()
      .execute<ResultSetHeader>('DELETE FROM Category WHERE category_id = ?', [id]);
    if (!result.affectedRows) {
      throw new NotFoundException(`Category #${id} not found`);
    }
    return { message: 'Category deleted successfully', deletedId: id };
  }
}