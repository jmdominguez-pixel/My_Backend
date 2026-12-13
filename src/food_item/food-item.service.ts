import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { DatabaseService } from '../database/database.service';

export interface FoodItemRecord extends RowDataPacket {
  food_id: number;
  category_id: number;
  food_name: string;
  description: string | null;
  image_url: string | null;
  price: number;
  availability: number;
}

@Injectable()
export class FoodItemService {
  constructor(private readonly db: DatabaseService) {}

  private async ensureCategoryExists(categoryId: number): Promise<void> {
    const [rows] = await this.db
      .getPool()
      .query<RowDataPacket[]>('SELECT category_id FROM Category WHERE category_id = ?', [categoryId]);
    if (!rows.length) {
      throw new NotFoundException(`Category #${categoryId} not found`);
    }
  }

  async getAll(): Promise<FoodItemRecord[]> {
    const [rows] = await this.db.getPool().query<FoodItemRecord[]>('SELECT * FROM Food_Item');
    return rows;
  }

  async findById(id: number): Promise<FoodItemRecord> {
    const [rows] = await this.db
      .getPool()
      .query<FoodItemRecord[]>('SELECT * FROM Food_Item WHERE food_id = ?', [id]);
    if (!rows.length) {
      throw new NotFoundException(`Food_Item #${id} not found`);
    }
    return rows[0];
  }

  async createFoodItem(body: {
    category_id: number;
    food_name: string;
    description?: string | null;
    image_url?: string | null;
    price: number;
    availability?: number;
  }): Promise<FoodItemRecord> {
    const categoryId = Number(body.category_id);
    await this.ensureCategoryExists(categoryId);

    if (!body.food_name || body.price === undefined || Number.isNaN(Number(body.price))) {
      throw new BadRequestException('category_id, food_name, and valid price are required');
    }

    const availability = body.availability !== undefined ? Number(body.availability) : 1;
    const imageUrl = body.image_url?.trim() || null;

    const [result] = await this.db.getPool().execute<ResultSetHeader>(
      `INSERT INTO Food_Item (category_id, food_name, description, image_url, price, availability)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [categoryId, body.food_name.trim(), body.description ?? null, imageUrl, Number(body.price), availability],
    );

    return this.findById(result.insertId);
  }

  async updateFoodItem(
    id: number,
    body: Partial<{
      category_id: number;
      food_name: string;
      description: string | null;
      image_url: string | null;
      price: number;
      availability: number;
    }>,
  ): Promise<FoodItemRecord> {
    const current = await this.findById(id);
    const next = { ...current, ...body };
    const categoryId = Number(next.category_id);
    await this.ensureCategoryExists(categoryId);

    await this.db.getPool().execute<ResultSetHeader>(
      `UPDATE Food_Item
       SET category_id = ?, food_name = ?, description = ?, image_url = ?, price = ?, availability = ?
       WHERE food_id = ?`,
      [
        categoryId,
        next.food_name,
        next.description ?? null,
        next.image_url ?? null,
        Number(next.price),
        next.availability !== undefined ? Number(next.availability) : 1,
        id,
      ],
    );

    return this.findById(id);
  }

  async deleteFoodItem(id: number): Promise<{ message: string; deletedId: number }> {
    const [result] = await this.db
      .getPool()
      .execute<ResultSetHeader>('DELETE FROM Food_Item WHERE food_id = ?', [id]);
    if (!result.affectedRows) {
      throw new NotFoundException(`Food_Item #${id} not found`);
    }
    return { message: 'Food_Item deleted successfully', deletedId: id };
  }
}