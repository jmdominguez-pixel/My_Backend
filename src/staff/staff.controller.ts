import { Controller, Get, Post, Put, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { StaffService } from './staff.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('staff')
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  async getAll() {
    return this.staffService.getAll();
  }

  @Get(':id')
  async findById(@Param('id') id: string) {
    return this.staffService.findById(Number(id));
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  async createStaff(
    @Body()
    body: {
      restaurant_id: number;
      first_name: string;
      last_name: string;
      role: string;
      phone: string;
    },
  ) {
    return this.staffService.createStaff(body);
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id')
  async updateStaff(@Param('id') id: string, @Body() body: any) {
    return this.staffService.updateStaff(Number(id), body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  async deleteStaff(@Param('id') id: string) {
    return this.staffService.deleteStaff(Number(id));
  }
}