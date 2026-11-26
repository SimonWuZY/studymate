import type {
  AuthSession,
  AuthUser,
  Child,
  MemberRole,
  MonitorOverview,
  Question,
  QuestionDraft,
  SimilarQuestion,
  Task,
  TaskDraft,
} from '../types';
import { clearSession, getCurrentSession, saveSession } from './session';

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');
export const isCloudEnabled = Boolean(API_URL);

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  auth?: boolean;
  retry?: boolean;
};

type Envelope<T> = { data: T };
type ErrorEnvelope = { error?: { message?: string; code?: string } };

let refreshing: Promise<AuthSession | null> | null = null;

async function refreshTokens(): Promise<AuthSession | null> {
  const current = getCurrentSession();
  if (!current?.refreshToken) return null;
  if (refreshing) return refreshing;

  refreshing = (async () => {
    try {
      const result = await request<{ session: AuthSession }>('/v1/auth/refresh', {
        method: 'POST',
        body: { refreshToken: current.refreshToken },
        auth: false,
        retry: false,
      });
      await saveSession(result.session);
      return result.session;
    } catch {
      await clearSession();
      return null;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (!API_URL) throw new ApiError('尚未配置 EXPO_PUBLIC_API_URL。', 0, 'API_NOT_CONFIGURED');
  const { method = 'GET', body, auth = true, retry = true } = options;
  const session = getCurrentSession();
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(auth && session ? { Authorization: `Bearer ${session.accessToken}` } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new ApiError('无法连接小芽学习后端，请检查网络和服务地址。', 0, 'NETWORK_ERROR');
  }

  if (response.status === 401 && auth && retry) {
    const refreshed = await refreshTokens();
    if (refreshed) return request<T>(path, { ...options, retry: false });
  }

  const payload = (await response.json().catch(() => ({}))) as Envelope<T> & ErrorEnvelope;
  if (!response.ok) {
    throw new ApiError(
      payload.error?.message ?? `请求失败（${response.status}）。`,
      response.status,
      payload.error?.code ?? 'REQUEST_FAILED',
    );
  }
  return payload.data;
}

export const authApi = {
  register: (input: { account: string; password: string; confirmPassword: string; displayName?: string }) =>
    request<{ session: AuthSession }>('/v1/auth/register', { method: 'POST', body: input, auth: false }),
  login: (input: { account: string; password: string }) =>
    request<{ session: AuthSession }>('/v1/auth/login', { method: 'POST', body: input, auth: false }),
  me: () => request<{ user: AuthUser; children: Child[] }>('/v1/auth/me'),
  logout: () => request<{ loggedOut: boolean }>('/v1/auth/logout', { method: 'POST' }),
};

export const childApi = {
  create: (input: { name: string; grade?: string; birthDate?: string }) =>
    request<{ child: Child }>('/v1/children', { method: 'POST', body: input }),
  bind: (input: { childId: string; role: MemberRole }) =>
    request<{ child: Child }>('/v1/children/bind', { method: 'POST', body: input }),
};

export const monitorApi = {
  overview: () =>
    request<{ overview: MonitorOverview }>('/v1/monitor/overview').then((result) => result.overview),
};

export const studyApi = {
  listTasks: (childId: string) =>
    request<{ tasks: Task[] }>(`/v1/children/${childId}/tasks`).then((result) => result.tasks),
  createTask: (childId: string, task: Task) =>
    request<{ task: Task }>(`/v1/children/${childId}/tasks`, { method: 'POST', body: task }).then(
      (result) => result.task,
    ),
  createTasks: (childId: string, tasks: Task[]) =>
    request<{ tasks: Task[] }>(`/v1/children/${childId}/tasks/bulk`, {
      method: 'POST',
      body: { tasks },
    }).then((result) => result.tasks),
  updateTask: (childId: string, taskId: string, input: Partial<TaskDraft> & { completed?: boolean }) =>
    request<{ task: Task }>(`/v1/children/${childId}/tasks/${taskId}`, {
      method: 'PATCH',
      body: input,
    }).then((result) => result.task),
  deleteTask: (childId: string, taskId: string) =>
    request<{ deleted: boolean }>(`/v1/children/${childId}/tasks/${taskId}`, { method: 'DELETE' }),
  listQuestions: (childId: string) =>
    request<{ questions: Question[] }>(`/v1/children/${childId}/questions`).then(
      (result) => result.questions,
    ),
  createQuestion: (childId: string, id: string, input: QuestionDraft, nextReviewDate?: string) =>
    request<{ question: Question }>(`/v1/children/${childId}/questions`, {
      method: 'POST',
      body: {
        id,
        title: input.title,
        subject: input.subject,
        tag: input.tag,
        note: input.note,
        sourceTaskId: input.sourceTaskId,
        nextReviewDate,
      },
    }).then((result) => result.question),
  updateQuestion: (
    childId: string,
    questionId: string,
    input: Omit<
      Partial<Omit<Question, 'id' | 'createdAt' | 'imageUri'>>,
      'note' | 'sourceTaskId' | 'nextReviewDate' | 'imagePath'
    > & {
      note?: string | null;
      sourceTaskId?: string | null;
      nextReviewDate?: string | null;
      imagePath?: string | null;
    },
  ) =>
    request<{ question: Question }>(`/v1/children/${childId}/questions/${questionId}`, {
      method: 'PATCH',
      body: input,
    }).then((result) => result.question),
  deleteQuestion: (childId: string, questionId: string) =>
    request<{ deleted: boolean }>(`/v1/children/${childId}/questions/${questionId}`, {
      method: 'DELETE',
    }),
  imageUrl: (childId: string, questionId: string) =>
    request<{ signedUrl: string }>(`/v1/children/${childId}/questions/${questionId}/image-url`).then(
      (result) => result.signedUrl,
    ),
  similarQuestions: (childId: string, question: Question) =>
    request<{ questions: SimilarQuestion[] }>(`/v1/children/${childId}/similar-questions`, {
      method: 'POST',
      body: {
        title: question.title,
        subject: question.subject,
        tag: question.tag,
        note: question.note,
        imageUri: question.imageUri,
      },
    }).then((result) => result.questions),
};

export async function uploadQuestionImage(
  childId: string,
  questionId: string,
  imageUri: string,
): Promise<Question> {
  const fileResponse = await fetch(imageUri);
  const blob = await fileResponse.blob();
  if (blob.size > 10 * 1024 * 1024) {
    throw new ApiError('错题照片不能超过 10 MB，请压缩后重试。', 400, 'IMAGE_TOO_LARGE');
  }
  const supported = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'] as const;
  const contentType = supported.includes(blob.type as (typeof supported)[number])
    ? (blob.type as (typeof supported)[number])
    : 'image/jpeg';
  const { upload } = await request<{ upload: { path: string; signedUrl: string } }>(
    `/v1/children/${childId}/questions/${questionId}/image-upload`,
    { method: 'POST', body: { contentType } },
  );
  const uploadResponse = await fetch(upload.signedUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: blob,
  });
  if (!uploadResponse.ok) throw new ApiError('错题照片上传失败，请稍后重试。', 500, 'UPLOAD_FAILED');
  return studyApi.updateQuestion(childId, questionId, { imagePath: upload.path });
}
