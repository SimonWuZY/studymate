import { createHmac } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AuthSession,
  AuthUser,
  Child,
  MemberRole,
  Membership,
  Question,
  Subject,
  Task,
  TaskSource,
} from '../domain.js';
import { AppError, requireSupabaseConfiguration } from '../errors.js';
import type {
  AppServices,
  AuthService,
  BindChildInput,
  CreateChildInput,
  LoginInput,
  QuestionInput,
  QuestionPatch,
  RegisterInput,
  StudyRepository,
  TaskInput,
  TaskPatch,
} from './types.js';

const QUESTION_IMAGE_BUCKET = 'question-images';

let anonClient: SupabaseClient | undefined;
let adminClient: SupabaseClient | undefined;

function clients() {
  if (anonClient && adminClient) return { anon: anonClient, admin: adminClient };
  const config = requireSupabaseConfiguration();
  const options = {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  };
  anonClient = createClient(config.url, config.anonKey, options);
  adminClient = createClient(config.url, config.serviceRoleKey, options);
  return { anon: anonClient, admin: adminClient };
}

const AUTH_EMAIL_SUFFIX = '@studymate.invalid';

function authEmail(account: string): string {
  // 使用保留的 .invalid 域名承载 Supabase 邮箱密码身份，不会向真实邮箱发送邮件。
  return `${account}${AUTH_EMAIL_SUFFIX}`;
}

function authPassword(account: string, password: string): string {
  // 保持已有账号的 6 位及以上密码不变；更短的密码由服务端派生内部凭据。
  if (password.length >= 6) return password;
  // 原始短密码不写入数据库或日志，账号与派生版本共同保证内部凭据稳定且隔离。
  return createHmac('sha256', requireSupabaseConfiguration().serviceRoleKey)
    .update(`studymate-password-v1:${account}:${password}`)
    .digest('hex');
}

function mapAuthUser(user: {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
}): AuthUser {
  const displayName = user.user_metadata?.display_name;
  const metadataAccount = user.user_metadata?.account;
  const emailAccount = user.email?.endsWith(AUTH_EMAIL_SUFFIX)
    ? user.email.slice(0, -AUTH_EMAIL_SUFFIX.length)
    : '';
  return {
    id: user.id,
    account: typeof metadataAccount === 'string' ? metadataAccount : emailAccount,
    displayName: typeof displayName === 'string' ? displayName : undefined,
  };
}

function mapSession(session: {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  user: Parameters<typeof mapAuthUser>[0];
} | null): AuthSession {
  if (!session?.access_token || !session.refresh_token || !session.user) {
    throw new AppError(401, 'AUTH_SESSION_MISSING', '登录成功但未返回有效会话，请重试。');
  }
  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    tokenType: 'bearer',
    expiresAt: session.expires_at,
    user: mapAuthUser(session.user),
  };
}

function throwAuth(error: { message: string; status?: number }, operation: 'login' | 'register' | 'refresh'): never {
  if (error.status === 429) {
    throw new AppError(429, 'AUTH_RATE_LIMITED', '请求过于频繁，请稍后再试。');
  }
  if (operation === 'register' && /already|registered|exists/i.test(error.message)) {
    throw new AppError(409, 'ACCOUNT_EXISTS', '这个账号已被注册，请换一个账号或直接登录。');
  }
  const messages = {
    login: '账号或密码不正确。',
    register: '暂时无法注册，请检查账号或稍后重试。',
    refresh: '登录状态已过期，请重新登录。',
  };
  const codes = {
    login: 'INVALID_CREDENTIALS',
    register: 'REGISTRATION_FAILED',
    refresh: 'INVALID_REFRESH_TOKEN',
  };
  throw new AppError(operation === 'register' ? 400 : 401, codes[operation], messages[operation]);
}

class SupabaseAuthService implements AuthService {
  async register(input: RegisterInput): Promise<AuthSession> {
    const { admin } = clients();
    const { error } = await admin.auth.admin.createUser({
      email: authEmail(input.account),
      password: authPassword(input.account, input.password),
      email_confirm: true,
      user_metadata: { display_name: input.displayName, account: input.account },
    });
    if (error) throwAuth(error, 'register');
    return this.login({ account: input.account, password: input.password });
  }

  async login(input: LoginInput) {
    const { anon } = clients();
    const { data, error } = await anon.auth.signInWithPassword({
      email: authEmail(input.account),
      password: authPassword(input.account, input.password),
    });
    if (error) throwAuth(error, 'login');
    return mapSession(data.session);
  }

  async refresh(refreshToken: string) {
    const { anon } = clients();
    const { data, error } = await anon.auth.refreshSession({ refresh_token: refreshToken });
    if (error) throwAuth(error, 'refresh');
    return mapSession(data.session);
  }

  async getUser(accessToken: string): Promise<AuthUser> {
    const { admin } = clients();
    const { data, error } = await admin.auth.getUser(accessToken);
    if (error || !data.user) throw new AppError(401, 'UNAUTHORIZED', '登录状态无效或已过期。');
    return mapAuthUser(data.user);
  }

  async logout(accessToken: string): Promise<void> {
    const { admin } = clients();
    const { error } = await admin.auth.admin.signOut(accessToken);
    if (error) console.error('Supabase signOut failed', error);
  }
}

type ChildRow = {
  id: string;
  name: string;
  grade: string | null;
  birth_date: string | null;
  avatar_path: string | null;
  created_by: string;
  created_at: string;
};

type MembershipRow = { user_id: string; child_id: string; role: MemberRole };
type TaskRow = {
  id: string;
  title: string;
  subject: Subject;
  detail: string;
  task_date: string;
  estimated_minutes: number;
  completed: boolean;
  completed_at: string | null;
  source: TaskSource;
};
type LinkRow = { task_id: string; question_id: string };
type QuestionRow = {
  id: string;
  title: string;
  subject: Subject;
  tag: string;
  note: string | null;
  image_path: string | null;
  mastered: boolean;
  created_at: string;
  source_task_id: string | null;
  next_review_date: string | null;
  review_count: number;
};

function throwDatabase(error: unknown): never {
  console.error('Supabase database operation failed', error);
  throw new AppError(500, 'DATABASE_ERROR', '数据服务暂时不可用，请稍后重试。');
}

function mapChild(row: ChildRow, role: MemberRole): Child {
  return {
    id: row.id,
    name: row.name,
    grade: row.grade ?? undefined,
    birthDate: row.birth_date ?? undefined,
    avatarPath: row.avatar_path ?? undefined,
    createdBy: row.created_by,
    createdAt: row.created_at,
    role,
  };
}

function mapTask(row: TaskRow, relatedQuestionIds: string[] = []): Task {
  return {
    id: row.id,
    title: row.title,
    subject: row.subject,
    detail: row.detail,
    date: row.task_date,
    estimatedMinutes: row.estimated_minutes,
    completed: row.completed,
    completedAt: row.completed_at ?? undefined,
    source: row.source,
    relatedQuestionIds,
  };
}

function mapQuestion(row: QuestionRow): Question {
  return {
    id: row.id,
    title: row.title,
    subject: row.subject,
    tag: row.tag,
    note: row.note ?? undefined,
    imagePath: row.image_path ?? undefined,
    mastered: row.mastered,
    createdAt: row.created_at,
    sourceTaskId: row.source_task_id ?? undefined,
    nextReviewDate: row.next_review_date ?? undefined,
    reviewCount: row.review_count,
  };
}

function taskRow(userId: string, childId: string, input: TaskInput) {
  return {
    ...(input.id ? { id: input.id } : {}),
    child_id: childId,
    title: input.title,
    subject: input.subject,
    detail: input.detail,
    task_date: input.date,
    estimated_minutes: input.estimatedMinutes,
    completed: false,
    completed_at: null,
    source: input.source,
    created_by: userId,
  };
}

function todayKey(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: process.env.APP_TIMEZONE ?? 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function addDays(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

class SupabaseStudyRepository implements StudyRepository {
  async ensureProfile(user: AuthUser): Promise<AuthUser> {
    const { admin } = clients();
    const { error } = await admin.from('users').upsert(
      { id: user.id, account: user.account, display_name: user.displayName ?? null },
      { onConflict: 'id' },
    );
    if (error) throwDatabase(error);
    return user;
  }

  async listChildren(userId: string): Promise<Child[]> {
    const { admin } = clients();
    const { data: memberships, error: membershipError } = await admin
      .from('user_children')
      .select('user_id, child_id, role')
      .eq('user_id', userId)
      .order('created_at');
    if (membershipError) throwDatabase(membershipError);
    const rows = (memberships ?? []) as MembershipRow[];
    if (!rows.length) return [];

    const { data: children, error: childError } = await admin
      .from('children')
      .select('id, name, grade, birth_date, avatar_path, created_by, created_at')
      .in('id', rows.map((row) => row.child_id));
    if (childError) throwDatabase(childError);
    const childMap = new Map(((children ?? []) as ChildRow[]).map((child) => [child.id, child]));
    return rows.flatMap((membership) => {
      const child = childMap.get(membership.child_id);
      return child ? [mapChild(child, membership.role)] : [];
    });
  }

  async createChild(userId: string, input: CreateChildInput): Promise<Child> {
    const { admin } = clients();
    const { data, error } = await admin
      .from('children')
      .insert({
        name: input.name,
        grade: input.grade ?? null,
        birth_date: input.birthDate ?? null,
        created_by: userId,
      })
      .select('id, name, grade, birth_date, avatar_path, created_by, created_at')
      .single();
    if (error) throwDatabase(error);
    const child = data as ChildRow;
    const { error: membershipError } = await admin
      .from('user_children')
      .insert({ user_id: userId, child_id: child.id, role: 'parent' });
    if (membershipError) {
      await admin.from('children').delete().eq('id', child.id);
      throwDatabase(membershipError);
    }
    return mapChild(child, 'parent');
  }

  async bindChild(userId: string, input: BindChildInput): Promise<Child> {
    const { admin } = clients();
    const { data, error } = await admin
      .from('children')
      .select('id, name, grade, birth_date, avatar_path, created_by, created_at')
      .eq('id', input.childId)
      .maybeSingle();
    if (error) throwDatabase(error);
    if (!data) throw new AppError(404, 'CHILD_NOT_FOUND', '未找到这个孩子，请核对 UUID。');
    const child = data as ChildRow;

    const { error: bindError } = await admin
      .from('user_children')
      .insert({ user_id: userId, child_id: child.id, role: input.role });
    if (bindError && bindError.code !== '23505') throwDatabase(bindError);
    if (bindError?.code === '23505') {
      const membership = await this.getMembership(userId, child.id);
      return mapChild(child, membership?.role ?? input.role);
    }
    return mapChild(child, input.role);
  }

  async getMembership(userId: string, childId: string): Promise<Membership | null> {
    const { admin } = clients();
    const { data, error } = await admin
      .from('user_children')
      .select('user_id, child_id, role')
      .eq('user_id', userId)
      .eq('child_id', childId)
      .maybeSingle();
    if (error) throwDatabase(error);
    if (!data) return null;
    const row = data as MembershipRow;
    return { userId: row.user_id, childId: row.child_id, role: row.role };
  }

  async listTasks(childId: string, from?: string, to?: string): Promise<Task[]> {
    const { admin } = clients();
    let query = admin
      .from('tasks')
      .select('id, title, subject, detail, task_date, estimated_minutes, completed, completed_at, source')
      .eq('child_id', childId)
      .order('task_date')
      .order('created_at');
    if (from) query = query.gte('task_date', from);
    if (to) query = query.lte('task_date', to);
    const { data, error } = await query;
    if (error) throwDatabase(error);
    const rows = (data ?? []) as TaskRow[];
    if (!rows.length) return [];

    const { data: links, error: linkError } = await admin
      .from('task_question_links')
      .select('task_id, question_id')
      .eq('child_id', childId)
      .in('task_id', rows.map((row) => row.id));
    if (linkError) throwDatabase(linkError);
    const linkMap = new Map<string, string[]>();
    ((links ?? []) as LinkRow[]).forEach((link) => {
      linkMap.set(link.task_id, [...(linkMap.get(link.task_id) ?? []), link.question_id]);
    });
    return rows.map((row) => mapTask(row, linkMap.get(row.id) ?? []));
  }

  private async insertLinks(childId: string, tasks: TaskInput[]): Promise<void> {
    const rows = tasks.flatMap((task) =>
      task.id
        ? (task.relatedQuestionIds ?? []).map((questionId) => ({
            child_id: childId,
            task_id: task.id,
            question_id: questionId,
          }))
        : [],
    );
    if (!rows.length) return;
    const { admin } = clients();
    const { error } = await admin.from('task_question_links').insert(rows);
    if (error) throwDatabase(error);
  }

  async createTask(userId: string, childId: string, input: TaskInput): Promise<Task> {
    const { admin } = clients();
    const { data, error } = await admin
      .from('tasks')
      .insert(taskRow(userId, childId, input))
      .select('id, title, subject, detail, task_date, estimated_minutes, completed, completed_at, source')
      .single();
    if (error) throwDatabase(error);
    const row = data as TaskRow;
    await this.insertLinks(childId, [{ ...input, id: row.id }]);
    return mapTask(row, input.relatedQuestionIds ?? []);
  }

  async createTasks(userId: string, childId: string, inputs: TaskInput[]): Promise<Task[]> {
    const { admin } = clients();
    const { data, error } = await admin
      .from('tasks')
      .insert(inputs.map((input) => taskRow(userId, childId, input)))
      .select('id, title, subject, detail, task_date, estimated_minutes, completed, completed_at, source');
    if (error) throwDatabase(error);
    const rows = (data ?? []) as TaskRow[];
    const persistedInputs = inputs.map((input, index) => ({ ...input, id: rows[index]?.id }));
    await this.insertLinks(childId, persistedInputs);
    const relatedMap = new Map(persistedInputs.map((input) => [input.id, input.relatedQuestionIds ?? []]));
    return rows.map((row) => mapTask(row, relatedMap.get(row.id) ?? []));
  }

  async updateTask(childId: string, taskId: string, input: TaskPatch): Promise<Task> {
    const { admin } = clients();
    const patch: Record<string, unknown> = {};
    if (input.title !== undefined) patch.title = input.title;
    if (input.subject !== undefined) patch.subject = input.subject;
    if (input.detail !== undefined) patch.detail = input.detail;
    if (input.date !== undefined) patch.task_date = input.date;
    if (input.estimatedMinutes !== undefined) patch.estimated_minutes = input.estimatedMinutes;
    if (input.source !== undefined) patch.source = input.source;
    if (input.completed !== undefined) {
      patch.completed = input.completed;
      patch.completed_at = input.completed ? new Date().toISOString() : null;
    }
    const { data, error } = await admin
      .from('tasks')
      .update(patch)
      .eq('id', taskId)
      .eq('child_id', childId)
      .select('id, title, subject, detail, task_date, estimated_minutes, completed, completed_at, source')
      .maybeSingle();
    if (error) throwDatabase(error);
    if (!data) throw new AppError(404, 'TASK_NOT_FOUND', '学习任务不存在。');

    let relatedQuestionIds: string[] = [];
    if (input.relatedQuestionIds !== undefined) {
      const { error: deleteError } = await admin.from('task_question_links').delete().eq('task_id', taskId);
      if (deleteError) throwDatabase(deleteError);
      relatedQuestionIds = input.relatedQuestionIds;
      await this.insertLinks(childId, [{ id: taskId, relatedQuestionIds } as TaskInput]);
    } else {
      const { data: links, error: linkError } = await admin
        .from('task_question_links')
        .select('task_id, question_id')
        .eq('task_id', taskId);
      if (linkError) throwDatabase(linkError);
      relatedQuestionIds = ((links ?? []) as LinkRow[]).map((link) => link.question_id);
    }
    return mapTask(data as TaskRow, relatedQuestionIds);
  }

  async deleteTask(childId: string, taskId: string): Promise<void> {
    const { admin } = clients();
    const { data, error } = await admin
      .from('tasks')
      .delete()
      .eq('id', taskId)
      .eq('child_id', childId)
      .select('id');
    if (error) throwDatabase(error);
    if (!data?.length) throw new AppError(404, 'TASK_NOT_FOUND', '学习任务不存在。');
  }

  async listQuestions(childId: string, subject?: string, mastered?: boolean): Promise<Question[]> {
    const { admin } = clients();
    let query = admin
      .from('questions')
      .select('id, title, subject, tag, note, image_path, mastered, created_at, source_task_id, next_review_date, review_count')
      .eq('child_id', childId)
      .order('created_at', { ascending: false });
    if (subject) query = query.eq('subject', subject);
    if (mastered !== undefined) query = query.eq('mastered', mastered);
    const { data, error } = await query;
    if (error) throwDatabase(error);
    return ((data ?? []) as QuestionRow[]).map(mapQuestion);
  }

  private async getQuestionRow(childId: string, questionId: string): Promise<QuestionRow> {
    const { admin } = clients();
    const { data, error } = await admin
      .from('questions')
      .select('id, title, subject, tag, note, image_path, mastered, created_at, source_task_id, next_review_date, review_count')
      .eq('id', questionId)
      .eq('child_id', childId)
      .maybeSingle();
    if (error) throwDatabase(error);
    if (!data) throw new AppError(404, 'QUESTION_NOT_FOUND', '错题不存在。');
    return data as QuestionRow;
  }

  private async assertSourceTask(childId: string, sourceTaskId?: string): Promise<void> {
    if (!sourceTaskId) return;
    const { admin } = clients();
    const { data, error } = await admin
      .from('tasks')
      .select('id')
      .eq('id', sourceTaskId)
      .eq('child_id', childId)
      .maybeSingle();
    if (error) throwDatabase(error);
    if (!data) throw new AppError(400, 'INVALID_SOURCE_TASK', '来源任务不存在或不属于当前孩子。');
  }

  async createQuestion(userId: string, childId: string, input: QuestionInput): Promise<Question> {
    await this.assertSourceTask(childId, input.sourceTaskId);
    const { admin } = clients();
    const { data, error } = await admin
      .from('questions')
      .insert({
        ...(input.id ? { id: input.id } : {}),
        child_id: childId,
        title: input.title || '拍照记录的错题',
        subject: input.subject,
        tag: input.tag || '待分类',
        note: input.note ?? null,
        mastered: false,
        source_task_id: input.sourceTaskId ?? null,
        next_review_date: input.nextReviewDate ?? addDays(todayKey(), 1),
        review_count: 0,
        created_by: userId,
      })
      .select('id, title, subject, tag, note, image_path, mastered, created_at, source_task_id, next_review_date, review_count')
      .single();
    if (error) throwDatabase(error);
    return mapQuestion(data as QuestionRow);
  }

  async updateQuestion(childId: string, questionId: string, input: QuestionPatch): Promise<Question> {
    const existing = await this.getQuestionRow(childId, questionId);
    if (input.sourceTaskId) await this.assertSourceTask(childId, input.sourceTaskId);
    if (input.imagePath && !input.imagePath.startsWith(`${childId}/${questionId}/`)) {
      throw new AppError(400, 'INVALID_IMAGE_PATH', '错题图片路径不属于当前孩子与题目。');
    }

    const patch: Record<string, unknown> = {};
    if (input.title !== undefined) patch.title = input.title;
    if (input.subject !== undefined) patch.subject = input.subject;
    if (input.tag !== undefined) patch.tag = input.tag;
    if (input.note !== undefined) patch.note = input.note;
    if (input.sourceTaskId !== undefined) patch.source_task_id = input.sourceTaskId;
    if (input.reviewCount !== undefined) patch.review_count = input.reviewCount;
    if (input.imagePath !== undefined) patch.image_path = input.imagePath;
    if (input.nextReviewDate !== undefined) patch.next_review_date = input.nextReviewDate;
    if (input.mastered !== undefined) {
      patch.mastered = input.mastered;
      patch.next_review_date = input.mastered
        ? null
        : input.nextReviewDate ?? addDays(todayKey(), 1);
      if (input.mastered && !existing.mastered && input.reviewCount === undefined) {
        patch.review_count = existing.review_count + 1;
      }
    }

    const { admin } = clients();
    const { data, error } = await admin
      .from('questions')
      .update(patch)
      .eq('id', questionId)
      .eq('child_id', childId)
      .select('id, title, subject, tag, note, image_path, mastered, created_at, source_task_id, next_review_date, review_count')
      .single();
    if (error) throwDatabase(error);
    return mapQuestion(data as QuestionRow);
  }

  async deleteQuestion(childId: string, questionId: string): Promise<void> {
    const existing = await this.getQuestionRow(childId, questionId);
    const { admin } = clients();
    const { error } = await admin.from('questions').delete().eq('id', questionId).eq('child_id', childId);
    if (error) throwDatabase(error);
    if (existing.image_path) {
      const { error: storageError } = await admin.storage.from(QUESTION_IMAGE_BUCKET).remove([existing.image_path]);
      if (storageError) console.error('Question image cleanup failed', storageError);
    }
  }

  async createImageUpload(
    childId: string,
    questionId: string,
    contentType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/heic',
  ) {
    await this.getQuestionRow(childId, questionId);
    const extension = contentType.split('/')[1].replace('jpeg', 'jpg');
    const path = `${childId}/${questionId}/${crypto.randomUUID()}.${extension}`;
    const { admin } = clients();
    const { data, error } = await admin.storage.from(QUESTION_IMAGE_BUCKET).createSignedUploadUrl(path);
    if (error) {
      console.error('Signed upload URL creation failed', error);
      throw new AppError(500, 'STORAGE_ERROR', '暂时无法创建图片上传地址。');
    }
    return { path, token: data.token, signedUrl: data.signedUrl };
  }

  async createImageUrl(childId: string, questionId: string): Promise<string> {
    const question = await this.getQuestionRow(childId, questionId);
    if (!question.image_path) throw new AppError(404, 'QUESTION_IMAGE_NOT_FOUND', '这道错题没有图片。');
    if (!question.image_path.startsWith(`${childId}/${questionId}/`)) {
      throw new AppError(500, 'INVALID_IMAGE_PATH', '错题图片路径异常。');
    }
    const { admin } = clients();
    const { data, error } = await admin.storage
      .from(QUESTION_IMAGE_BUCKET)
      .createSignedUrl(question.image_path, 300);
    if (error) throw new AppError(500, 'STORAGE_ERROR', '暂时无法读取错题图片。');
    return data.signedUrl;
  }
}

export function createSupabaseServices(): AppServices {
  return { auth: new SupabaseAuthService(), db: new SupabaseStudyRepository() };
}
