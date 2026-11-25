import { GeneratedPlan, PlannerInput, Question, Task } from '../types';
import { addDays, parseDateKey, toDateKey, toMonthKey } from '../utils/date';

const makeTaskId = () => `task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

function parseChapters(text: string, totalUnits: number): { name: string; units: number }[] {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) return [{ name: '全部内容', units: totalUnits }];

  const parsed = lines.map((line) => {
    const match = line.match(/^(.*?)(?:[,，:：\s]+)(\d+)\s*(?:页|题|课|单元)?$/);
    return match ? { name: match[1].trim(), units: Number(match[2]) } : null;
  });

  if (parsed.every(Boolean)) {
    const chapters = parsed as { name: string; units: number }[];
    const sum = chapters.reduce((total, chapter) => total + chapter.units, 0);
    if (sum !== totalUnits) {
      throw new Error(`章节题量合计为 ${sum}，与总任务量 ${totalUnits} 不一致。`);
    }
    if (chapters.some((chapter) => !chapter.name || chapter.units <= 0)) {
      throw new Error('请检查章节名称和题量，题量必须大于 0。');
    }
    return chapters;
  }

  if (parsed.some(Boolean)) {
    throw new Error('请为每一章都填写题量，或全部只填写章节名称。');
  }

  const base = Math.floor(totalUnits / lines.length);
  const remainder = totalUnits % lines.length;
  return lines.map((name, index) => ({
    name,
    units: base + (index < remainder ? 1 : 0),
  }));
}

function availableDates(input: PlannerInput, now: Date): string[] {
  const currentMonth = toMonthKey(now);
  if (input.month < currentMonth) throw new Error('不能为已经结束的月份自动生成规划。');

  const [year, month] = input.month.split('-').map(Number);
  const start = input.month === currentMonth ? toDateKey(now) : `${input.month}-01`;
  const end = toDateKey(new Date(year, month, 0));
  const dates: string[] = [];
  let cursor = start;

  while (cursor <= end) {
    const weekday = parseDateKey(cursor).getDay();
    if (input.includeWeekends || (weekday !== 0 && weekday !== 6)) dates.push(cursor);
    cursor = addDays(cursor, 1);
  }
  if (!dates.length) throw new Error('本月没有可安排的日期，请调整月份或周末设置。');
  return dates;
}

function reviewTasks(questions: Question[], dates: string[], month: string): Task[] {
  if (!dates.length) return [];
  const start = dates[0];
  const end = `${month}-31`;
  const tasks: Task[] = [];

  questions
    .filter((question) => !question.mastered)
    .forEach((question) => {
      const firstReview = question.nextReviewDate && question.nextReviewDate > start
        ? question.nextReviewDate
        : start;
      [0, 2, 6].forEach((offset) => {
        const date = addDays(firstReview, offset);
        if (date < start || date > end || !date.startsWith(month)) return;
        tasks.push({
          id: makeTaskId(),
          title: `错题回顾 · ${question.tag || question.subject}`,
          subject: question.subject,
          detail: question.title,
          date,
          estimatedMinutes: 10,
          completed: false,
          source: 'review',
          relatedQuestionIds: [question.id],
        });
      });
    });
  return tasks;
}

export function generateAutoPlan(
  input: PlannerInput,
  questions: Question[],
  now = new Date(),
): GeneratedPlan {
  if (!input.goal.trim()) throw new Error('请填写本月学习目标。');
  if (!input.materialName.trim()) throw new Error('请填写练习资料名称。');
  if (!Number.isInteger(input.totalUnits) || input.totalUnits <= 0) {
    throw new Error('总任务量必须是大于 0 的整数。');
  }
  if (!Number.isInteger(input.dailyLimit) || input.dailyLimit <= 0) {
    throw new Error('每日任务量必须是大于 0 的整数。');
  }

  const dates = availableDates(input, now);
  const chapters = parseChapters(input.chaptersText, input.totalUnits);
  const tasks: Task[] = [];
  let dateIndex = 0;
  let capacity = input.dailyLimit;
  let globalUnit = 1;
  const unitLabel = input.unitLabel.trim() || '页';

  chapters.forEach((chapter) => {
    let remaining = chapter.units;
    while (remaining > 0 && dateIndex < dates.length) {
      const amount = Math.min(remaining, capacity);
      const firstUnit = globalUnit;
      const lastUnit = globalUnit + amount - 1;
      const range = firstUnit === lastUnit ? `第 ${firstUnit} ${unitLabel}` : `第 ${firstUnit}–${lastUnit} ${unitLabel}`;
      tasks.push({
        id: makeTaskId(),
        title: `${input.materialName.trim()} · ${chapter.name}`,
        subject: input.subject,
        detail: `完成${range}｜目标：${input.goal.trim()}`,
        date: dates[dateIndex],
        estimatedMinutes: Math.max(10, amount * 10),
        completed: false,
        source: 'agent',
      });
      remaining -= amount;
      capacity -= amount;
      globalUnit += amount;
      if (capacity === 0) {
        dateIndex += 1;
        capacity = input.dailyLimit;
      }
    }
  });

  const reviews = reviewTasks(questions, dates, input.month);
  return {
    tasks: [...tasks, ...reviews].sort((a, b) => a.date.localeCompare(b.date)),
    unscheduledUnits: input.totalUnits - globalUnit + 1,
    reviewTaskCount: reviews.length,
  };
}
