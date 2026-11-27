import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';
import { secureHeaders } from 'hono/secure-headers';
import { getAllowedOrigins } from './config.js';
import { AppError, hasSupabaseConfiguration } from './errors.js';
import { failure, success } from './http.js';
import type { AppEnv } from './middleware.js';
import { createAuthRoutes } from './routes/auth.js';
import { createChildRoutes } from './routes/children.js';
import { createMonitorRoutes } from './routes/monitor.js';
import { similarQuestionInputSchema } from './schemas.js';
import { createSupabaseServices } from './services/supabase.js';
import type { AppServices } from './services/types.js';
import { validationFailed } from './validation.js';

const SERVICE_VERSION = '0.3.0';

type CreateAppOptions = {
  allowedOrigins?: string[];
  services?: AppServices;
};

export function createApp(options: CreateAppOptions = {}) {
  const allowedOrigins = options.allowedOrigins ?? getAllowedOrigins();
  const services = options.services ?? createSupabaseServices();
  const app = new Hono<AppEnv>();

  app.use('*', async (c, next) => {
    c.header('X-Request-Id', crypto.randomUUID());
    await next();
  });
  app.use('*', secureHeaders());
  app.use(
    '*',
    cors({
      origin: (origin) => (allowedOrigins.includes(origin) ? origin : undefined),
      allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
      exposeHeaders: ['X-Request-Id'],
      maxAge: 600,
    }),
  );
  app.use(
    '/v1/*',
    bodyLimit({
      maxSize: 256 * 1024,
      onError: (c) => failure(c, 413, 'BODY_TOO_LARGE', '请求体不能超过 256 KB。'),
    }),
  );

  app.get('/', (c) =>
    success(c, { service: 'studymate-api', version: SERVICE_VERSION, health: '/health' }),
  );

  app.get('/health', (c) =>
    success(c, {
      status: 'ok',
      service: 'studymate-api',
      version: SERVICE_VERSION,
      remoteConfigured: hasSupabaseConfiguration(),
      timestamp: new Date().toISOString(),
    }),
  );

  app.get('/v1/meta', (c) =>
    success(c, {
      apiVersion: 'v1',
      remoteConfigured: hasSupabaseConfiguration(),
      features: {
        authentication: true,
        childBinding: true,
        dataSync: true,
        monitoring: true,
        privateQuestionImages: true,
        similarQuestions: false,
      },
    }),
  );

  app.route('/v1/auth', createAuthRoutes(services));
  app.route('/v1/children', createChildRoutes(services));
  app.route('/v1/monitor', createMonitorRoutes(services));

  // 兼容最初的预留入口；真实相似题服务启用后应迁移到受保护的孩子作用域接口。
  app.post('/v1/similar-questions', zValidator('json', similarQuestionInputSchema, validationFailed), (c) =>
    failure(c, 501, 'SIMILAR_QUESTIONS_NOT_CONFIGURED', '相似题服务尚未配置，未调用外部检索或模型服务。'),
  );

  app.notFound((c) => failure(c, 404, 'NOT_FOUND', '接口不存在。'));

  app.onError((error, c) => {
    if (error instanceof AppError) {
      return failure(c, error.status, error.code, error.message, error.details);
    }
    if (error instanceof HTTPException && error.status === 400) {
      return failure(c, 400, 'VALIDATION_ERROR', '请求格式不正确。');
    }
    console.error(`[${c.req.header('X-Request-Id') ?? 'unknown'}]`, error);
    return failure(c, 500, 'INTERNAL_ERROR', '服务暂时不可用，请稍后重试。');
  });

  return app;
}

// Vercel 的 Hono 构建器直接加载 src/app.ts，并要求默认导出应用实例。
const app = createApp();

export default app;
