import { Controller, Get, Post, Put, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { CustomerService } from './customer.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('customer')
export class CustomerController {
  constructor(private  customerService: CustomerService) {}

  // Get all customers (protected)
  @UseGuards(JwtAuthGuard)
  @Get()
  async getAll() {
    return this.customerService.getAll();
  }

  @Get(':id')
  findById(@Param('id') id: string) {
    return this.customerService.findById(Number(id));
  }

  @Post()
  async createCustomer(
    @Body()
    body: {
      first_name: string;
      last_name: string;
      email: string;
      phone: string;
      address: string;
    },
  ) {
    return this.customerService.createCustomer(
      body.first_name,
      body.last_name,
      body.email,
      body.phone,
      body.address,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id')
  async updateCustomer(@Param('id') id: string, @Body() body: any) {
    return this.customerService.updateCustomer(Number(id), body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  async removeCustomer(@Param('id') id: string) {
    return this.customerService.deleteCustomer(Number(id));
  }
}