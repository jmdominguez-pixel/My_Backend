import { Controller, Get, Post, Put, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { PaymentService } from './payment.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('payment')
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  async getAll() {
    return this.paymentService.getAll();
  }

  @Get(':id')
  async findById(@Param('id') id: string) {
    return this.paymentService.findById(Number(id));
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  async createPayment(
    @Body()
    body: {
      order_id: number;
      payment_date?: string | Date;
      payment_method: string;
      payment_status?: string;
      amount: number;
    },
  ) {
    return this.paymentService.createPayment(body);
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id')
  async updatePayment(@Param('id') id: string, @Body() body: any) {
    return this.paymentService.updatePayment(Number(id), body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  async deletePayment(@Param('id') id: string) {
    return this.paymentService.deletePayment(Number(id));
  }
}