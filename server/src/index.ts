import { createApp } from './app.js';

// Hono 在 Vercel 上零配置运行：默认导出即可由 Vercel Functions 接管。
const app = createApp();

export default app;
