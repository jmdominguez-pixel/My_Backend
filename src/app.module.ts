import { Module } from '@nestjs/common';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { DatabaseModule } from './database/database.module';
import { RestaurantModule } from './restaurant/restaurant.module';
import { CustomerModule } from './customer/customer.module';
import { CategoryModule } from './category/category.module';
import { StaffModule } from './staff/staff.module';
import { FoodItemModule } from './food_item/food-item.module';
import { OrdersModule } from './orders/orders.module';
import { OrderItemModule } from './order_item/order-item.module';
import { PaymentModule } from './payment/payment.module';
import { DeliveryModule } from './delivery/delivery.module';
@Module({
  imports: [
    DatabaseModule, 
    UsersModule, 
    AuthModule, 
    RestaurantModule, 
    CustomerModule, 
    CategoryModule, 
    StaffModule, 
    FoodItemModule,
    OrdersModule,
    OrderItemModule,
    PaymentModule,
    DeliveryModule,
    StaffModule, ],
})
export class AppModule {}