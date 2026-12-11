import { Module } from '@nestjs/common';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { DatabaseModule } from './database/database.module';
import { RestaurantModule } from './restaurant/restaurant.module';
import { CustomerModule } from './customer/customer.module';
import { CategoryModule } from './category/category.module';

@Module({
  imports: [DatabaseModule, UsersModule, AuthModule, RestaurantModule, CustomerModule, CategoryModule],
})
export class AppModule {}