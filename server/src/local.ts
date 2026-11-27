import 'dotenv/config';
import { serve } from '@hono/node-server';
import { getPort } from './config.js';
import app from './index.js';

const port = getPort();

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`小芽学习 API 已启动：http://localhost:${info.port}`);
  console.log(`健康检查：http://localhost:${info.port}/health`);
});
