import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

const app = createApp({ allowedOrigins: ['http://localhost:7100'] });

describe('StudyMate API', () => {
  it('返回健康检查成功', async () => {
    const response = await app.request('/health');
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.status).toBe('ok');
    expect(body.data.service).toBe('studymate-api');
    expect(response.headers.get('X-Request-Id')).toBeTruthy();
  });

  it('声明登录、孩子绑定和数据同步接口已具备', async () => {
    const response = await app.request('/v1/meta');
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.features.authentication).toBe(true);
    expect(body.data.features.childBinding).toBe(true);
    expect(body.data.features.dataSync).toBe(true);
    expect(body.data.remoteConfigured).toBe(false);
  });

  it('校验非法相似题请求并返回 400', async () => {
    const response = await app.request('/v1/similar-questions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '', subject: '数学', tag: '分数' }),
    });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('合法相似题请求只返回未配置，不伪造生成结果', async () => {
    const response = await app.request('/v1/similar-questions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '1/2 + 1/3 = ?', subject: '数学', tag: '分数加法' }),
    });
    const body = await response.json();

    expect(response.status).toBe(501);
    expect(body.error.code).toBe('SIMILAR_QUESTIONS_NOT_CONFIGURED');
  });

  it('允许已配置前端的 CORS 预检', async () => {
    const response = await app.request('/v1/similar-questions', {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://localhost:7100',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'Content-Type',
      },
    });

    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:7100');
  });

  it('不为未配置的前端来源开放 CORS', async () => {
    const response = await app.request('/health', {
      headers: { Origin: 'https://untrusted.example' },
    });

    expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('未知接口返回统一 404 错误', async () => {
    const response = await app.request('/v1/unknown');
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error.code).toBe('NOT_FOUND');
  });
});
