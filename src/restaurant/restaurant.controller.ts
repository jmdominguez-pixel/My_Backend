import { Controller, Get, Post, Put, Delete, Param, Body } from '@nestjs/common';
import { RestaurantService } from './restaurant.service';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('restaurant')
export class RestaurantController {
  constructor(private readonly restaurantService: RestaurantService) {}

  // Get all restaurants (protected)
  @UseGuards(JwtAuthGuard)
  @Get()
  async getAll() {
    return this.restaurantService.getAll();
  }

  @Get(':id')
  findById(@Param('id') id: string) {
    return this.restaurantService.findById(Number(id));
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  async createRestaurant(
    @Body()
    body: {
      restaurant_name: string;
      phone: string;
      address: string;
    },
  ) {
    return this.restaurantService.createRestaurant(
      body.restaurant_name,
      body.phone,
      body.address,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id')
  async updateRestaurant(@Param('id') id: string, @Body() body: any) {
    return this.restaurantService.updateRestaurant(Number(id), body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  async removeRestaurant(@Param('id') id: string) {
    return this.restaurantService.deleteRestaurant(Number(id));
  }
}