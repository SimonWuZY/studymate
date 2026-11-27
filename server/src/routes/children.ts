import { zValidator } from '@hono/zod-validator';
import { Hono, type Context } from 'hono';
import { AppError } from '../errors.js';
import { failure, success } from '../http.js';
import { requireAuth, requireChild, type AppEnv } from '../middleware.js';
import {
  bindChildSchema,
  bulkTasksSchema,
  createChildSchema,
  imageUploadSchema,
  questionInputSchema,
  questionPatchSchema,
  questionQuerySchema,
  similarQuestionInputSchema,
  taskInputSchema,
  taskPatchSchema,
  taskQuerySchema,
  uuidSchema,
} from '../schemas.js';
import type { AppServices } from '../services/types.js';
import { validationFailed } from '../validation.js';

function routeId(c: Context, name: string): string {
  const result = uuidSchema.safeParse(c.req.param(name));
  if (!result.success) throw new AppError(400, 'VALIDATION_ERROR', `${name} 格式不正确。`);
  return result.data;
}

export function createChildRoutes(services: AppServices) {
  const routes = new Hono<AppEnv>();
  routes.use('*', requireAuth(services));

  routes.get('/', async (c) => success(c, { children: await services.db.listChildren(c.get('authUser').id) }));

  routes.post('/', zValidator('json', createChildSchema, validationFailed), async (c) => {
    const user = c.get('authUser');
    await services.db.ensureProfile(user);
    const child = await services.db.createChild(user.id, c.req.valid('json'));
    return success(c, { child }, 201);
  });

  routes.post('/bind', zValidator('json', bindChildSchema, validationFailed), async (c) => {
    const user = c.get('authUser');
    await services.db.ensureProfile(user);
    const child = await services.db.bindChild(user.id, c.req.valid('json'));
    return success(c, { child });
  });

  routes.use('/:childId/*', requireChild(services));

  routes.get('/:childId/tasks', zValidator('query', taskQuerySchema, validationFailed), async (c) => {
    const { from, to } = c.req.valid('query');
    if (from && to && from > to) throw new AppError(400, 'VALIDATION_ERROR', '开始日期不能晚于结束日期。');
    return success(c, { tasks: await services.db.listTasks(routeId(c, 'childId'), from, to) });
  });

  routes.post('/:childId/tasks', zValidator('json', taskInputSchema, validationFailed), async (c) => {
    const task = await services.db.createTask(
      c.get('authUser').id,
      routeId(c, 'childId'),
      c.req.valid('json'),
    );
    return success(c, { task }, 201);
  });

  routes.post('/:childId/tasks/bulk', zValidator('json', bulkTasksSchema, validationFailed), async (c) => {
    const tasks = await services.db.createTasks(
      c.get('authUser').id,
      routeId(c, 'childId'),
      c.req.valid('json').tasks,
    );
    return success(c, { tasks, count: tasks.length }, 201);
  });

  routes.patch('/:childId/tasks/:taskId', zValidator('json', taskPatchSchema, validationFailed), async (c) => {
    const task = await services.db.updateTask(
      routeId(c, 'childId'),
      routeId(c, 'taskId'),
      c.req.valid('json'),
    );
    return success(c, { task });
  });

  routes.delete('/:childId/tasks/:taskId', async (c) => {
    await services.db.deleteTask(routeId(c, 'childId'), routeId(c, 'taskId'));
    return success(c, { deleted: true });
  });

  routes.get('/:childId/questions', zValidator('query', questionQuerySchema, validationFailed), async (c) => {
    const query = c.req.valid('query');
    const questions = await services.db.listQuestions(
      routeId(c, 'childId'),
      query.subject,
      query.mastered,
    );
    return success(c, { questions });
  });

  routes.post('/:childId/questions', zValidator('json', questionInputSchema, validationFailed), async (c) => {
    const question = await services.db.createQuestion(
      c.get('authUser').id,
      routeId(c, 'childId'),
      c.req.valid('json'),
    );
    return success(c, { question }, 201);
  });

  routes.patch('/:childId/questions/:questionId', zValidator('json', questionPatchSchema, validationFailed), async (c) => {
    const question = await services.db.updateQuestion(
      routeId(c, 'childId'),
      routeId(c, 'questionId'),
      c.req.valid('json'),
    );
    return success(c, { question });
  });

  routes.delete('/:childId/questions/:questionId', async (c) => {
    await services.db.deleteQuestion(routeId(c, 'childId'), routeId(c, 'questionId'));
    return success(c, { deleted: true });
  });

  routes.post(
    '/:childId/questions/:questionId/image-upload',
    zValidator('json', imageUploadSchema, validationFailed),
    async (c) => {
      const upload = await services.db.createImageUpload(
        routeId(c, 'childId'),
        routeId(c, 'questionId'),
        c.req.valid('json').contentType,
      );
      return success(c, { upload }, 201);
    },
  );

  routes.get('/:childId/questions/:questionId/image-url', async (c) => {
    const signedUrl = await services.db.createImageUrl(routeId(c, 'childId'), routeId(c, 'questionId'));
    return success(c, { signedUrl, expiresIn: 300 });
  });

  routes.post(
    '/:childId/similar-questions',
    zValidator('json', similarQuestionInputSchema, validationFailed),
    (c) =>
      failure(
        c,
        501,
        'SIMILAR_QUESTIONS_NOT_CONFIGURED',
        '相似题服务尚未配置，未调用外部检索或模型服务。',
      ),
  );

  return routes;
}
