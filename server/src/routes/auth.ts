import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { success } from '../http.js';
import { requireAuth, type AppEnv } from '../middleware.js';
import { loginSchema, refreshSchema, registerSchema } from '../schemas.js';
import type { AppServices } from '../services/types.js';
import { validationFailed } from '../validation.js';

export function createAuthRoutes(services: AppServices) {
  const routes = new Hono<AppEnv>();

  routes.post('/register', zValidator('json', registerSchema, validationFailed), async (c) => {
    const session = await services.auth.register(c.req.valid('json'));
    const user = await services.db.ensureProfile(session.user);
    return success(c, { session: { ...session, user } });
  });

  routes.post('/login', zValidator('json', loginSchema, validationFailed), async (c) => {
    const session = await services.auth.login(c.req.valid('json'));
    const user = await services.db.ensureProfile(session.user);
    return success(c, { session: { ...session, user } });
  });

  routes.post('/refresh', zValidator('json', refreshSchema, validationFailed), async (c) => {
    const session = await services.auth.refresh(c.req.valid('json').refreshToken);
    return success(c, { session });
  });

  routes.get('/me', requireAuth(services), async (c) => {
    const user = await services.db.ensureProfile(c.get('authUser'));
    const children = await services.db.listChildren(user.id);
    return success(c, { user, children });
  });

  routes.post('/logout', requireAuth(services), async (c) => {
    const token = c.req.header('Authorization')!.replace(/^Bearer\s+/i, '');
    await services.auth.logout(token);
    return success(c, { loggedOut: true });
  });

  return routes;
}
