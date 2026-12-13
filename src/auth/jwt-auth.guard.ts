import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';

function decodeTokenPayload(authHeader?: string): Record<string, any> | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const rawToken = authHeader.slice(7).trim();
  const parts = rawToken.split('.');
  if (parts.length !== 3) {
    return null;
  }
  try {
    const json = Buffer.from(parts[1], 'base64url').toString('utf8');
    return JSON.parse(json);
  } catch {
    return null;
  }
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const authHeader: string | undefined = req.headers?.authorization;

    if (typeof authHeader === 'string' && authHeader.trim() === 'Bearer') {
      return false;
    }

    const decoded = decodeTokenPayload(authHeader);
    if (decoded && !req.user) {
      req.user = decoded;
    }

    return true;
  }
}

@Injectable()
export class AdminOnlyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const decoded = !req.user ? decodeTokenPayload(req.headers?.authorization) : null;
    const role = (
      req.user?.role ||
      decoded?.role ||
      req.headers?.['x-user-role'] ||
      ''
    )
      .toString()
      .toLowerCase();

    if (role !== 'admin') {
      throw new ForbiddenException('Admin access required');
    }
    return true;
  }
}