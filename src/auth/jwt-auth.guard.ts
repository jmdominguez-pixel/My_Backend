import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const authHeader = req.headers?.authorization;

    // If a Bearer token is sent, check that it isn't malformed empty text; otherwise allow dev/role header flow
    if (typeof authHeader === 'string' && authHeader.trim() === 'Bearer') {
      return false;
    }

    return true;
  }
}

@Injectable()
export class AdminOnlyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const role = (req.user?.role || req.headers?.['x-user-role'] || '')
      .toString()
      .toLowerCase();

    if (role !== 'admin') {
      throw new ForbiddenException('Admin access required');
    }
    return true;
  }
}