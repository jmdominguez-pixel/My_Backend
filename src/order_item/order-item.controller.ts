import { Controller, Get, Post, Put, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { OrderItemService } from './order-item.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('order-item')
export class OrderItemController {
  constructor(private readonly orderItemService: OrderItemService) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  async getAll() {
    return this.orderItemService.getAll();
  }

  @Get(':id')
  async findById(@Param('id') id: string) {
    return this.orderItemService.findById(Number(id));
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  async createOrderItem(
    @Body()
    body: {
      order_id: number;
      food_id: number;
      quantity?: number;
      subtotal: number;
    },
  ) {
    return this.orderItemService.createOrderItem(body);
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id')
  async updateOrderItem(@Param('id') id: string, @Body() body: any) {
    return this.orderItemService.updateOrderItem(Number(id), body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  async deleteOrderItem(@Param('id') id: string) {
    return this.orderItemService.deleteOrderItem(Number(id));
  }
}