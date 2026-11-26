import 'dotenv/config';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { createApp } from '../src/app';
import type { AuthSession } from '../src/domain';

type ApiBody = {
  data?: any;
  error?: { code?: string; message?: string };
};

type ApiResult = {
  status: number;
  body: ApiBody;
};

type Account = {
  name: string;
  password: string;
};

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`缺少 ${name}，请按 .env.example 配置专用云端测试账号。`);
  return value;
}

const accountA: Account = {
  name: requiredEnv('CLOUD_TEST_ACCOUNT_A'),
  password: requiredEnv('CLOUD_TEST_PASSWORD_A'),
};
const accountB: Account = {
  name: requiredEnv('CLOUD_TEST_ACCOUNT_B'),
  password: requiredEnv('CLOUD_TEST_PASSWORD_B'),
};
assert.notEqual(accountA.name, accountB.name, '两个云端测试账号必须不同');

const supabaseUrl = requiredEnv('SUPABASE_URL');
const admin = createClient(supabaseUrl, requiredEnv('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
const app = createApp({ allowedOrigins: ['http://localhost:7100'] });
const userIds = new Set<string>();
let childId: string | undefined;
let imagePath: string | undefined;

async function api(
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {},
): Promise<ApiResult> {
  const response = await app.request(path, {
    method: options.method ?? 'GET',
    headers: {
      ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
  });
  return { status: response.status, body: (await response.json()) as ApiBody };
}

function expectStatus(result: ApiResult, expected: number, label: string): void {
  assert.equal(
    result.status,
    expected,
    `${label}：预期 HTTP ${expected}，实际 ${result.status}，${JSON.stringify(result.body.error ?? result.body.data)}`,
  );
}

function remember(session: AuthSession): AuthSession {
  assert.ok(session.accessToken, '会话缺少 access token');
  assert.ok(session.refreshToken, '会话缺少 refresh token');
  assert.ok(session.user.id, '会话缺少用户 ID');
  assert.ok(session.user.account, '会话缺少账号名');
  userIds.add(session.user.id);
  return session;
}

async function ensureAccount(account: Account, displayName: string): Promise<AuthSession> {
  const existingLogin = await api('/v1/auth/login', {
    method: 'POST',
    body: { account: account.name, password: account.password },
  });
  if (existingLogin.status === 200) return remember(existingLogin.body.data.session as AuthSession);
  expectStatus(existingLogin, 401, `${displayName} 首次登录应为未注册`);

  const registration = await api('/v1/auth/register', {
    method: 'POST',
    body: {
      account: account.name,
      password: account.password,
      confirmPassword: account.password,
      displayName,
    },
  });
  expectStatus(registration, 200, `${displayName} 注册`);
  remember(registration.body.data.session as AuthSession);

  const login = await api('/v1/auth/login', {
    method: 'POST',
    body: { account: account.name, password: account.password },
  });
  expectStatus(login, 200, `${displayName} 注册后密码登录`);
  return remember(login.body.data.session as AuthSession);
}

async function cleanup(): Promise<void> {
  const problems: string[] = [];
  if (imagePath) {
    const { error } = await admin.storage.from('question-images').remove([imagePath]);
    if (error) problems.push(`图片清理失败：${error.message}`);
  }
  if (childId) {
    const { error } = await admin.from('children').delete().eq('id', childId);
    if (error) problems.push(`孩子及级联业务数据清理失败：${error.message}`);
  }
  for (const userId of userIds) {
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) problems.push(`测试 Auth 用户 ${userId} 清理失败：${error.message}`);
  }
  if (problems.length) throw new Error(problems.join('\n'));
  console.log('✓ 测试图片、孩子、绑定、任务、错题和测试账号已清理');
}

async function run(): Promise<void> {
  const unauthenticated = await api('/v1/children/00000000-0000-4000-8000-000000000000/tasks');
  expectStatus(unauthenticated, 401, '未登录访问拦截');
  console.log('✓ 未登录请求返回 401');

  const sessionA = await ensureAccount(accountA, '云端验收家长');
  console.log('✓ 账号 A 账号密码注册与登录通过');

  const createdChild = await api('/v1/children', {
    method: 'POST',
    token: sessionA.accessToken,
    body: { name: '云端验收孩子', grade: '测试年级' },
  });
  expectStatus(createdChild, 201, '账号 A 创建孩子');
  childId = createdChild.body.data.child.id as string;
  assert.match(childId, /^[0-9a-f-]{36}$/i);
  console.log('✓ 孩子创建成功并取得 UUID');

  const sessionB = await ensureAccount(accountB, '云端验收老师');
  console.log('✓ 账号 B 账号密码注册与登录通过');

  const forbidden = await api(`/v1/children/${childId}/tasks`, { token: sessionB.accessToken });
  expectStatus(forbidden, 403, '账号 B 绑定前访问');
  console.log('✓ 仅知道 UUID 但未绑定的账号返回 403');

  const binding = await api('/v1/children/bind', {
    method: 'POST',
    token: sessionB.accessToken,
    body: { childId, role: 'teacher' },
  });
  expectStatus(binding, 200, '账号 B 通过 UUID 绑定');
  assert.equal(binding.body.data.child.role, 'teacher');
  console.log('✓ 账号 B 以老师身份绑定同一孩子');

  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: process.env.APP_TIMEZONE ?? 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const createdTask = await api(`/v1/children/${childId}/tasks`, {
    method: 'POST',
    token: sessionA.accessToken,
    body: {
      title: '云端共享验收任务',
      subject: '数学',
      detail: '验证家长与老师读取同一份数据',
      date: today,
      estimatedMinutes: 20,
      source: 'manual',
    },
  });
  expectStatus(createdTask, 201, '账号 A 创建今日任务');
  const taskId = createdTask.body.data.task.id as string;

  const sharedTasks = await api(`/v1/children/${childId}/tasks?from=${today}&to=${today}`, {
    token: sessionB.accessToken,
  });
  expectStatus(sharedTasks, 200, '账号 B 读取共享任务');
  assert.ok(sharedTasks.body.data.tasks.some((task: { id: string }) => task.id === taskId));
  console.log('✓ 账号 B 能读取账号 A 创建的同一任务');

  const createdQuestion = await api(`/v1/children/${childId}/questions`, {
    method: 'POST',
    token: sessionA.accessToken,
    body: {
      title: '云端验收错题',
      subject: '数学',
      tag: '权限与照片验收',
      sourceTaskId: taskId,
      nextReviewDate: today,
    },
  });
  expectStatus(createdQuestion, 201, '创建关联错题');
  const questionId = createdQuestion.body.data.question.id as string;
  assert.equal(createdQuestion.body.data.question.sourceTaskId, taskId);
  console.log('✓ 错题已关联今日任务');

  const uploadTarget = await api(`/v1/children/${childId}/questions/${questionId}/image-upload`, {
    method: 'POST',
    token: sessionB.accessToken,
    body: { contentType: 'image/png' },
  });
  expectStatus(uploadTarget, 201, '老师获取私有图片签名上传地址');
  const upload = uploadTarget.body.data.upload;
  imagePath = upload.path as string;
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  );
  const uploaded = await fetch(upload.signedUrl as string, {
    method: 'PUT',
    headers: { 'Content-Type': 'image/png' },
    body: new Uint8Array(png),
  });
  assert.equal(uploaded.status, 200, `私有图片 PUT 上传失败：${await uploaded.text()}`);

  const attached = await api(`/v1/children/${childId}/questions/${questionId}`, {
    method: 'PATCH',
    token: sessionB.accessToken,
    body: { imagePath },
  });
  expectStatus(attached, 200, '错题关联已上传图片');
  assert.equal(attached.body.data.question.imagePath, imagePath);

  const imageUrl = await api(`/v1/children/${childId}/questions/${questionId}/image-url`, {
    token: sessionB.accessToken,
  });
  expectStatus(imageUrl, 200, '获取私有图片签名读取地址');
  assert.equal(imageUrl.body.data.expiresIn, 300);
  const downloaded = await fetch(imageUrl.body.data.signedUrl as string);
  assert.equal(downloaded.status, 200, '签名图片读取应返回 HTTP 200');
  assert.deepEqual(Buffer.from(await downloaded.arrayBuffer()), png, '下载图片内容必须与上传一致');
  console.log('✓ 私有照片签名上传、关联、签名读取及内容校验通过');

  const unauthenticatedImage = await api(`/v1/children/${childId}/questions/${questionId}/image-url`);
  expectStatus(unauthenticatedImage, 401, '未登录读取照片拦截');
  console.log('✓ 未登录读取私有照片返回 401');

  const completed = await api(`/v1/children/${childId}/tasks/${taskId}`, {
    method: 'PATCH',
    token: sessionB.accessToken,
    body: { completed: true },
  });
  expectStatus(completed, 200, '老师完成共享任务');
  const monitor = await api(`/v1/monitor/overview?from=${today}&to=${today}`, {
    token: sessionA.accessToken,
  });
  expectStatus(monitor, 200, '家长读取全局学习监控');
  const monitoredChild = monitor.body.data.overview.children.find(
    (summary: { child: { id: string } }) => summary.child.id === childId,
  );
  assert.ok(monitoredChild, '监控中应包含已绑定孩子');
  assert.equal(monitoredChild.today.totalTasks, 1);
  assert.equal(monitoredChild.today.completedTasks, 1);
  assert.equal(monitoredChild.today.completionRate, 100);
  assert.equal(monitoredChild.today.completedMinutes, 20);
  assert.equal(monitoredChild.questions.dueForReview, 1);
  console.log('✓ 跨账号监控今日完成率、预计时长和到期错题通过');
}

let mainError: unknown;
try {
  await run();
  console.log('\n真实 Supabase 云端端到端验收全部通过。');
} catch (error) {
  mainError = error;
}

try {
  await cleanup();
} catch (cleanupError) {
  if (mainError) {
    console.error('主验收失败：', mainError);
    throw cleanupError;
  }
  throw cleanupError;
}
if (mainError) throw mainError;
