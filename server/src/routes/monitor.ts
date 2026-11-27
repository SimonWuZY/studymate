import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import type {
  Child,
  MonitorChild,
  MonitorDay,
  MonitorOverview,
  MonitorTotals,
  Question,
  Task,
} from '../domain.js';
import { AppError } from '../errors.js';
import { success } from '../http.js';
import { requireAuth, type AppEnv } from '../middleware.js';
import { monitorQuerySchema } from '../schemas.js';
import type { AppServices } from '../services/types.js';
import { validationFailed } from '../validation.js';

const EMPTY_TOTALS: MonitorTotals = {
  totalTasks: 0,
  completedTasks: 0,
  completionRate: 0,
  plannedMinutes: 0,
  completedMinutes: 0,
};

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

function datesBetween(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date);
  return dates;
}

function summarizeTasks(tasks: Task[]): MonitorTotals {
  const completed = tasks.filter((task) => task.completed);
  return {
    totalTasks: tasks.length,
    completedTasks: completed.length,
    completionRate: tasks.length ? Math.round((completed.length / tasks.length) * 100) : 0,
    plannedMinutes: tasks.reduce((total, task) => total + task.estimatedMinutes, 0),
    completedMinutes: completed.reduce((total, task) => total + task.estimatedMinutes, 0),
  };
}

function summarizeQuestions(questions: Question[], today: string) {
  const pending = questions.filter((question) => !question.mastered);
  return {
    total: questions.length,
    mastered: questions.length - pending.length,
    pending: pending.length,
    dueForReview: pending.filter((question) => question.nextReviewDate && question.nextReviewDate <= today).length,
  };
}

function summarizeChild(child: Child, tasks: Task[], questions: Question[], today: string, dates: string[]): MonitorChild {
  const daily: MonitorDay[] = dates.map((date) => ({
    date,
    ...summarizeTasks(tasks.filter((task) => task.date === date)),
  }));
  return {
    child,
    today: daily.find((day) => day.date === today) ?? { date: today, ...EMPTY_TOTALS },
    period: summarizeTasks(tasks),
    questions: summarizeQuestions(questions, today),
    daily,
  };
}

export function createMonitorRoutes(services: AppServices) {
  const routes = new Hono<AppEnv>();
  routes.use('*', requireAuth(services));

  routes.get('/overview', zValidator('query', monitorQuerySchema, validationFailed), async (c) => {
    const today = todayKey();
    const query = c.req.valid('query');
    const from = query.from ?? addDays(today, -6);
    const to = query.to ?? addDays(today, 7);
    if (from > to) throw new AppError(400, 'VALIDATION_ERROR', '开始日期不能晚于结束日期。');
    const dates = datesBetween(from, to);
    if (dates.length > 62) throw new AppError(400, 'VALIDATION_ERROR', '单次监控范围不能超过 62 天。');

    const children = await services.db.listChildren(c.get('authUser').id);
    const childSummaries = await Promise.all(
      children.map(async (child) => {
        const [tasks, questions] = await Promise.all([
          services.db.listTasks(child.id, from, to),
          services.db.listQuestions(child.id),
        ]);
        return summarizeChild(child, tasks, questions, today, dates);
      }),
    );

    const combineTotals = (select: (summary: MonitorChild) => MonitorTotals): MonitorTotals => {
      const totals = childSummaries.map(select);
      const totalTasks = totals.reduce((total, item) => total + item.totalTasks, 0);
      const completedTasks = totals.reduce((total, item) => total + item.completedTasks, 0);
      return {
        totalTasks,
        completedTasks,
        completionRate: totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0,
        plannedMinutes: totals.reduce((total, item) => total + item.plannedMinutes, 0),
        completedMinutes: totals.reduce((total, item) => total + item.completedMinutes, 0),
      };
    };

    const overview: MonitorOverview = {
      today,
      range: { from, to },
      summary: {
        totalChildren: childSummaries.length,
        today: combineTotals((summary) => summary.today),
        period: combineTotals((summary) => summary.period),
        dueForReview: childSummaries.reduce((total, summary) => total + summary.questions.dueForReview, 0),
      },
      children: childSummaries,
    };
    return success(c, { overview });
  });

  return routes;
}
