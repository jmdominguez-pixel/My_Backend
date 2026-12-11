import { Controller, Get, Post, Put, Delete, Param, Body, UseGuards, ParseIntPipe } from '@nestjs/common';
import { CategoryRecord, CategoryService } from './category.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('category')
export class CategoryController {
  constructor(private readonly categoryService: CategoryService) {}

  // Get all categories (protected)
  @UseGuards(JwtAuthGuard)
  @Get()
  async getAll() {
    return this.categoryService.getAll();
  }

  @Get(':id')
  findById(@Param('id', ParseIntPipe) id: number) {
    return this.categoryService.findById(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  async createCategory(
    @Body()
    body: {
      restaurant_id: number;
      category_name: string;
    },
  ) {
    return this.categoryService.createCategory(body.restaurant_id, body.category_name);
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id')
  async updateCategory(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Partial<Omit<CategoryRecord, 'category_id'>>,
  ) {
    return this.categoryService.updateCategory(id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  async removeCategory(@Param('id', ParseIntPipe) id: number) {
    return this.categoryService.deleteCategory(id);
  }
}