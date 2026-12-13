import { Controller, Get, Post, Put, Delete, Param, Body, UseGuards, Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { UsersService } from './users.service';

@Injectable()
export class AdminOnlyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();

    if (request.user?.role !== 'admin') {
      throw new ForbiddenException('Admin access required');
    }

    return true;
  }
}

const JwtAuthGuard = AuthGuard('jwt');

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @UseGuards(JwtAuthGuard, AdminOnlyGuard)
  @Get()
  async getAll() {
    return this.usersService.getAll();
  }

  @Post('register')
  async register(
    @Body()
    body: {
      email: string;
      password: string;
      customer_id?: number | null;
    },
  ) {
    return this.usersService.register({ ...body, role: 'customer' });
  }

  @Post('login')
  async login(@Body() body: { email: string; password: string }) {
    return this.usersService.login(body.email, body.password);
  }

  @UseGuards(JwtAuthGuard, AdminOnlyGuard)
  @Post()
  async createByAdmin(
    @Body()
    body: {
      email: string;
      password: string;
      customer_id?: number | null;
      role?: 'admin' | 'customer';
    },
  ) {
    return this.usersService.register(body);
  }

  @UseGuards(JwtAuthGuard, AdminOnlyGuard)
  @Put(':id/role')
  async updateRole(@Param('id') id: string, @Body() body: { role: 'admin' | 'customer' }) {
    return this.usersService.updateRole(Number(id), body.role);
  }

  @UseGuards(JwtAuthGuard, AdminOnlyGuard)
  @Delete(':id')
  async deleteUser(@Param('id') id: string) {
    return this.usersService.deleteUser(Number(id));
  }
}