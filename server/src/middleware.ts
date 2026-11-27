import type { MiddlewareHandler } from 'hono';
import { AppError } from './errors.js';
import type { AuthUser, Membership } from './domain.js';
import { uuidSchema } from './schemas.js';
import type { AppServices } from './services/types.js';

export type AppVariables = {
  authUser: AuthUser;
  membership: Membership;
};

export type AppEnv = {
  Variables: AppVariables;
};

export function requireAuth(services: AppServices): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const authorization = c.req.header('Authorization');
    const match = authorization?.match(/^Bearer\s+(.+)$/i);
    if (!match) throw new AppError(401, 'UNAUTHORIZED', '请先登录。');

    const user = await services.auth.getUser(match[1]);
    c.set('authUser', user);
    await next();
  };
}

export function requireChild(services: AppServices): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const parsedChildId = uuidSchema.safeParse(c.req.param('childId'));
    if (!parsedChildId.success) {
      throw new AppError(400, 'VALIDATION_ERROR', '孩子 UUID 格式不正确。');
    }

    const user = c.get('authUser');
    const membership = await services.db.getMembership(user.id, parsedChildId.data);
    if (!membership) {
      throw new AppError(403, 'CHILD_ACCESS_DENIED', '你尚未绑定这个孩子，无权访问其学习数据。');
    }

    c.set('membership', membership);
    await next();
  };
}
