import type { AuthSession, AuthUser, Child, Membership, Question, Task } from '../src/domain';
import { AppError } from '../src/errors';
import type { AppServices } from '../src/services/types';

export const USER_ID = '10000000-0000-4000-8000-000000000001';
export const OTHER_USER_ID = '10000000-0000-4000-8000-000000000002';
export const CHILD_ID = '20000000-0000-4000-8000-000000000001';
export const UNBOUND_CHILD_ID = '20000000-0000-4000-8000-000000000002';

const users: Record<string, AuthUser> = {
  'valid-token': { id: USER_ID, phone: '+8613800138000', displayName: '家长' },
  'other-token': { id: OTHER_USER_ID, phone: '+8613900139000', displayName: '老师' },
};

function session(user: AuthUser): AuthSession {
  return {
    accessToken: user.id === USER_ID ? 'valid-token' : 'other-token',
    refreshToken: 'refresh-token',
    tokenType: 'bearer',
    user,
  };
}

export function createFakeServices() {
  const children: Child[] = [
    {
      id: CHILD_ID,
      name: '妹妹',
      createdBy: USER_ID,
      createdAt: new Date().toISOString(),
      role: 'parent',
    },
    {
      id: UNBOUND_CHILD_ID,
      name: '另一个孩子',
      createdBy: OTHER_USER_ID,
      createdAt: new Date().toISOString(),
      role: 'parent',
    },
  ];
  const memberships: Membership[] = [
    { userId: USER_ID, childId: CHILD_ID, role: 'parent' },
    { userId: OTHER_USER_ID, childId: CHILD_ID, role: 'teacher' },
    { userId: OTHER_USER_ID, childId: UNBOUND_CHILD_ID, role: 'parent' },
  ];
  const tasks: Task[] = [];
  const questions: Question[] = [];

  const services: AppServices = {
    auth: {
      async register(input) {
        return { requiresVerification: true as const, phone: input.phone };
      },
      async verify(input) {
        return session({ id: USER_ID, phone: input.phone, displayName: '家长' });
      },
      async login(input) {
        return session({ id: USER_ID, phone: input.phone, displayName: '家长' });
      },
      async refresh() {
        return session(users['valid-token']);
      },
      async getUser(token) {
        const user = users[token];
        if (!user) throw new AppError(401, 'UNAUTHORIZED', '登录状态无效或已过期。');
        return user;
      },
      async logout() {},
    },
    db: {
      async ensureProfile(user) {
        return user;
      },
      async listChildren(userId) {
        return memberships
          .filter((membership) => membership.userId === userId)
          .flatMap((membership) => {
            const child = children.find((item) => item.id === membership.childId);
            return child ? [{ ...child, role: membership.role }] : [];
          });
      },
      async createChild(userId, input) {
        const child: Child = {
          id: crypto.randomUUID(),
          name: input.name,
          grade: input.grade,
          birthDate: input.birthDate,
          createdBy: userId,
          createdAt: new Date().toISOString(),
          role: 'parent',
        };
        children.push(child);
        memberships.push({ userId, childId: child.id, role: 'parent' });
        return child;
      },
      async bindChild(userId, input) {
        const child = children.find((item) => item.id === input.childId);
        if (!child) throw new AppError(404, 'CHILD_NOT_FOUND', '未找到孩子。');
        if (!memberships.some((item) => item.userId === userId && item.childId === child.id)) {
          memberships.push({ userId, childId: child.id, role: input.role });
        }
        return { ...child, role: input.role };
      },
      async getMembership(userId, childId) {
        return memberships.find((item) => item.userId === userId && item.childId === childId) ?? null;
      },
      async listTasks(childId, from, to) {
        return tasks.filter(
          (task) => task.id.startsWith(childId.slice(0, 1)) && (!from || task.date >= from) && (!to || task.date <= to),
        );
      },
      async createTask(_userId, childId, input) {
        const task: Task = {
          ...input,
          id: input.id ?? `${childId.slice(0, 1)}${crypto.randomUUID().slice(1)}`,
          completed: false,
          relatedQuestionIds: input.relatedQuestionIds ?? [],
        };
        tasks.push(task);
        return task;
      },
      async createTasks(userId, childId, inputs) {
        const created: Task[] = [];
        for (const input of inputs) created.push(await this.createTask(userId, childId, input));
        return created;
      },
      async updateTask(childId, taskId, input) {
        const task = tasks.find((item) => item.id === taskId && item.id.startsWith(childId.slice(0, 1)));
        if (!task) throw new AppError(404, 'TASK_NOT_FOUND', '任务不存在。');
        Object.assign(task, input);
        if (input.completed !== undefined) {
          task.completedAt = input.completed ? new Date().toISOString() : undefined;
        }
        return task;
      },
      async deleteTask(childId, taskId) {
        const index = tasks.findIndex((item) => item.id === taskId && item.id.startsWith(childId.slice(0, 1)));
        if (index < 0) throw new AppError(404, 'TASK_NOT_FOUND', '任务不存在。');
        tasks.splice(index, 1);
      },
      async listQuestions(childId, subject, mastered) {
        return questions.filter(
          (question) =>
            question.id.startsWith(childId.slice(0, 1)) &&
            (!subject || question.subject === subject) &&
            (mastered === undefined || question.mastered === mastered),
        );
      },
      async createQuestion(_userId, childId, input) {
        const question: Question = {
          ...input,
          id: input.id ?? `${childId.slice(0, 1)}${crypto.randomUUID().slice(1)}`,
          title: input.title || '拍照记录的错题',
          tag: input.tag || '待分类',
          mastered: false,
          createdAt: new Date().toISOString(),
          nextReviewDate: input.nextReviewDate ?? '2026-11-26',
          reviewCount: 0,
        };
        questions.push(question);
        return question;
      },
      async updateQuestion(childId, questionId, input) {
        const question = questions.find(
          (item) => item.id === questionId && item.id.startsWith(childId.slice(0, 1)),
        );
        if (!question) throw new AppError(404, 'QUESTION_NOT_FOUND', '错题不存在。');
        Object.assign(question, input);
        if (input.mastered !== undefined) {
          question.nextReviewDate = input.mastered ? undefined : input.nextReviewDate ?? '2026-11-26';
          if (input.mastered && input.reviewCount === undefined) question.reviewCount += 1;
        }
        return question;
      },
      async deleteQuestion(childId, questionId) {
        const index = questions.findIndex(
          (item) => item.id === questionId && item.id.startsWith(childId.slice(0, 1)),
        );
        if (index >= 0) questions.splice(index, 1);
      },
      async createImageUpload(childId, questionId) {
        return {
          path: `${childId}/${questionId}/image.jpg`,
          token: 'upload-token',
          signedUrl: 'https://storage.example/upload',
        };
      },
      async createImageUrl() {
        return 'https://storage.example/private-image';
      },
    },
  };

  return { services, tasks, questions, memberships, children };
}
