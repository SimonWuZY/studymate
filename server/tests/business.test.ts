import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { CHILD_ID, createFakeServices, UNBOUND_CHILD_ID } from './fakes';

let app: ReturnType<typeof createApp>;

beforeEach(() => {
  app = createApp({
    allowedOrigins: ['http://localhost:7100'],
    services: createFakeServices().services,
  });
});

function authorized(path: string, token = 'valid-token') {
  return new Request(`http://test${path}`, { headers: { Authorization: `Bearer ${token}` } });
}

function jsonRequest(path: string, method: string, body: unknown, token = 'valid-token') {
  return new Request(`http://test${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('认证与孩子绑定', () => {
  it('登录时把账号统一转换为小写', async () => {
    const response = await app.fetch(
      jsonRequest('/v1/auth/login', 'POST', { account: 'Parent_Demo', password: 'password123' }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.session.user.account).toBe('parent_demo');
    expect(body.data.session.accessToken).toBe('valid-token');
  });

  it('非法账号在调用认证服务前返回 400', async () => {
    const response = await app.fetch(
      jsonRequest('/v1/auth/login', 'POST', { account: 'x', password: 'password123' }),
    );
    expect(response.status).toBe(400);
  });

  it('注册时两次密码不一致返回 400', async () => {
    const response = await app.fetch(
      jsonRequest('/v1/auth/register', 'POST', {
        account: 'parent_demo',
        password: 'password123',
        confirmPassword: 'password456',
      }),
    );
    expect(response.status).toBe(400);
  });

  it('注册成功后直接返回账号密码会话', async () => {
    const response = await app.fetch(
      jsonRequest('/v1/auth/register', 'POST', {
        account: 'Parent_Demo',
        password: 'password123',
        confirmPassword: 'password123',
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.session.user.account).toBe('parent_demo');
    expect(body.data.session.accessToken).toBe('valid-token');
  });

  it('没有访问令牌时拒绝读取学习数据', async () => {
    const response = await app.request(`/v1/children/${CHILD_ID}/tasks`);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error.code).toBe('UNAUTHORIZED');
  });

  it('仅知道孩子 UUID 但未绑定时返回 403', async () => {
    const response = await app.fetch(authorized(`/v1/children/${UNBOUND_CHILD_ID}/tasks`));
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error.code).toBe('CHILD_ACCESS_DENIED');
  });

  it('通过 UUID 绑定后允许访问同一孩子', async () => {
    const bindResponse = await app.fetch(
      jsonRequest('/v1/children/bind', 'POST', { childId: UNBOUND_CHILD_ID, role: 'parent' }),
    );
    const listResponse = await app.fetch(authorized(`/v1/children/${UNBOUND_CHILD_ID}/tasks`));

    expect(bindResponse.status).toBe(200);
    expect(listResponse.status).toBe(200);
  });
});

describe('今日、规划与错题业务', () => {
  it('一个账号创建的任务对另一个已绑定账号可见', async () => {
    const createResponse = await app.fetch(
      jsonRequest(`/v1/children/${CHILD_ID}/tasks`, 'POST', {
        title: '实验班数学第 1–3 页',
        subject: '数学',
        detail: '完成后检查计算过程',
        date: '2026-11-25',
        estimatedMinutes: 30,
        source: 'manual',
      }),
    );
    const created = await createResponse.json();
    const otherAccountResponse = await app.fetch(
      authorized(`/v1/children/${CHILD_ID}/tasks`, 'other-token'),
    );
    const list = await otherAccountResponse.json();

    expect(createResponse.status).toBe(201);
    expect(otherAccountResponse.status).toBe(200);
    expect(list.data.tasks.some((task: { id: string }) => task.id === created.data.task.id)).toBe(true);
  });

  it('完成任务时由服务端写入完成时间', async () => {
    const createdResponse = await app.fetch(
      jsonRequest(`/v1/children/${CHILD_ID}/tasks`, 'POST', {
        title: '英语单词',
        subject: '英语',
        date: '2026-11-25',
        estimatedMinutes: 20,
      }),
    );
    const created = await createdResponse.json();
    const response = await app.fetch(
      jsonRequest(`/v1/children/${CHILD_ID}/tasks/${created.data.task.id}`, 'PATCH', { completed: true }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.task.completed).toBe(true);
    expect(body.data.task.completedAt).toBeTruthy();
  });

  it('批量写入 Agent 月度规划', async () => {
    const response = await app.fetch(
      jsonRequest(`/v1/children/${CHILD_ID}/tasks/bulk`, 'POST', {
        tasks: [1, 2].map((day) => ({
          title: `数学练习第 ${day} 页`,
          subject: '数学',
          date: `2026-11-2${day}`,
          estimatedMinutes: 20,
          source: 'agent',
        })),
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.data.count).toBe(2);
  });

  it('保存错题并在标记掌握时结束后续复习日期', async () => {
    const createResponse = await app.fetch(
      jsonRequest(`/v1/children/${CHILD_ID}/questions`, 'POST', {
        title: '1/2 + 1/3 = ?',
        subject: '数学',
        tag: '分数加法',
        note: '通分错误',
      }),
    );
    const created = await createResponse.json();
    const updateResponse = await app.fetch(
      jsonRequest(`/v1/children/${CHILD_ID}/questions/${created.data.question.id}`, 'PATCH', {
        mastered: true,
      }),
    );
    const updated = await updateResponse.json();

    expect(createResponse.status).toBe(201);
    expect(created.data.question.nextReviewDate).toBeTruthy();
    expect(updated.data.question.mastered).toBe(true);
    expect(updated.data.question.reviewCount).toBe(1);
    expect(updated.data.question.nextReviewDate).toBeUndefined();
  });

  it('只有已绑定用户能获取私有错题图片上传地址', async () => {
    const createResponse = await app.fetch(
      jsonRequest(`/v1/children/${CHILD_ID}/questions`, 'POST', { subject: '数学' }),
    );
    const created = await createResponse.json();
    const uploadResponse = await app.fetch(
      jsonRequest(
        `/v1/children/${CHILD_ID}/questions/${created.data.question.id}/image-upload`,
        'POST',
        { contentType: 'image/jpeg' },
      ),
    );
    const upload = await uploadResponse.json();

    expect(uploadResponse.status).toBe(201);
    expect(upload.data.upload.path).toContain(`${CHILD_ID}/${created.data.question.id}/`);
    expect(upload.data.upload.signedUrl).toBe('https://storage.example/upload');
  });
});
