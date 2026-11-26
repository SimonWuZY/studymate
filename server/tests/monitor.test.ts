import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { CHILD_ID, createFakeServices } from './fakes';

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

async function createTask(input: { title: string; date: string; estimatedMinutes: number }) {
  const response = await app.fetch(
    jsonRequest(`/v1/children/${CHILD_ID}/tasks`, 'POST', {
      ...input,
      subject: '数学',
      source: 'manual',
    }),
  );
  return (await response.json()).data.task;
}

describe('全局学习监控', () => {
  it('未登录时拒绝读取监控数据', async () => {
    const response = await app.request('/v1/monitor/overview');
    expect(response.status).toBe(401);
  });

  it('拒绝倒置或超过 62 天的日期范围', async () => {
    const reversed = await app.fetch(authorized('/v1/monitor/overview?from=2026-11-26&to=2026-11-25'));
    const tooLong = await app.fetch(authorized('/v1/monitor/overview?from=2026-01-01&to=2026-03-15'));
    expect(reversed.status).toBe(400);
    expect(tooLong.status).toBe(400);
  });

  it('按已绑定孩子汇总每日任务、计划时长和待复习错题', async () => {
    const first = await createTask({ title: '数学练习', date: '2026-11-25', estimatedMinutes: 30 });
    await createTask({ title: '错题回顾', date: '2026-11-26', estimatedMinutes: 20 });
    await app.fetch(jsonRequest(`/v1/children/${CHILD_ID}/tasks/${first.id}`, 'PATCH', { completed: true }));
    await app.fetch(
      jsonRequest(`/v1/children/${CHILD_ID}/questions`, 'POST', {
        title: '分数加法错题',
        subject: '数学',
        nextReviewDate: '2026-11-25',
      }),
    );

    const response = await app.fetch(
      authorized('/v1/monitor/overview?from=2026-11-25&to=2026-11-26', 'other-token'),
    );
    const body = await response.json();
    const overview = body.data.overview;

    expect(response.status).toBe(200);
    expect(overview.summary.totalChildren).toBe(2);
    expect(overview.summary.period).toMatchObject({
      totalTasks: 2,
      completedTasks: 1,
      completionRate: 50,
      plannedMinutes: 50,
      completedMinutes: 30,
    });
    expect(overview.summary.dueForReview).toBe(1);
    expect(overview.children[0].child.id).toBe(CHILD_ID);
    expect(overview.children[0].daily[0]).toMatchObject({
      date: '2026-11-25',
      totalTasks: 1,
      completedTasks: 1,
      completionRate: 100,
      plannedMinutes: 30,
      completedMinutes: 30,
    });
    expect(overview.children[0].daily[1]).toMatchObject({
      date: '2026-11-26',
      totalTasks: 1,
      completedTasks: 0,
    });
  });

  it('没有安排时返回零值和完整日期序列', async () => {
    const response = await app.fetch(
      authorized('/v1/monitor/overview?from=2026-11-25&to=2026-11-27'),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.overview.summary.period.totalTasks).toBe(0);
    expect(body.data.overview.children[0].daily.map((day: { date: string }) => day.date)).toEqual([
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
    ]);
  });
});
