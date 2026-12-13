import { Controller, Get, Post, Put, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { DeliveryService } from './delivery.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('delivery')
export class DeliveryController {
  constructor(private readonly deliveryService: DeliveryService) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  async getAll() {
    return this.deliveryService.getAll();
  }

  @Get(':id')
  async findById(@Param('id') id: string) {
    return this.deliveryService.findById(Number(id));
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  async createDelivery(
    @Body()
    body: {
      order_id: number;
      delivery_address: string;
      delivery_date?: string | Date | null;
      delivery_status?: string;
    },
  ) {
    return this.deliveryService.createDelivery(body);
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id')
  async updateDelivery(@Param('id') id: string, @Body() body: any) {
    return this.deliveryService.updateDelivery(Number(id), body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  async deleteDelivery(@Param('id') id: string) {
    return this.deliveryService.deleteDelivery(Number(id));
  }
}