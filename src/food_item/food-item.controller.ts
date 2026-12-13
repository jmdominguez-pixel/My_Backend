import { Controller, Get, Post, Put, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { FoodItemService } from './food-item.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('food-item')
export class FoodItemController {
  constructor(private readonly foodItemService: FoodItemService) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  async getAll() {
    return this.foodItemService.getAll();
  }

  @Get(':id')
  async findById(@Param('id') id: string) {
    return this.foodItemService.findById(Number(id));
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  async createFoodItem(
    @Body()
    body: {
      category_id: number;
      food_name: string;
      description?: string | null;
      price: number;
      availability?: number;
    },
  ) {
    return this.foodItemService.createFoodItem(body);
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id')
  async updateFoodItem(@Param('id') id: string, @Body() body: any) {
    return this.foodItemService.updateFoodItem(Number(id), body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  async deleteFoodItem(@Param('id') id: string) {
    return this.foodItemService.deleteFoodItem(Number(id));
  }
}