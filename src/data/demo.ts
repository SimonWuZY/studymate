import { Question, Task } from '../types';
import { addDays, toDateKey } from '../utils/date';

export function createDemoData(): { tasks: Task[]; questions: Question[] } {
  const today = toDateKey(new Date());
  const createdAt = new Date().toISOString();
  const questions: Question[] = [
    {
      id: 'question-equation',
      title: '解方程：3(x − 2) = 2x + 5',
      subject: '数学',
      tag: '一元一次方程',
      note: '移项时符号出错，需要重新检查计算过程。',
      mastered: false,
      createdAt,
      sourceTaskId: 'task-math',
      nextReviewDate: today,
      reviewCount: 0,
    },
    {
      id: 'question-reading',
      title: '概括文章第 2 自然段的主要内容',
      subject: '语文',
      tag: '阅读理解',
      mastered: false,
      createdAt,
      nextReviewDate: addDays(today, 1),
      reviewCount: 0,
    },
    {
      id: 'question-grammar',
      title: '选择正确的一般过去时动词形式',
      subject: '英语',
      tag: '时态',
      mastered: true,
      createdAt,
      reviewCount: 2,
    },
  ];

  const tasks: Task[] = [
    {
      id: 'task-words',
      title: '背诵 Unit 4 英语单词',
      subject: '英语',
      detail: '20 个单词，完成后大声朗读一遍',
      date: today,
      estimatedMinutes: 20,
      completed: false,
      source: 'manual',
    },
    {
      id: 'task-math',
      title: '实验班数学 · 一元一次方程',
      subject: '数学',
      detail: '完成第 1–3 页，并检查计算过程',
      date: today,
      estimatedMinutes: 30,
      completed: false,
      source: 'agent',
    },
    {
      id: 'task-reading',
      title: '阅读《草房子》',
      subject: '语文',
      detail: '阅读 20 分钟，摘抄一句最喜欢的话',
      date: today,
      estimatedMinutes: 20,
      completed: true,
      completedAt: createdAt,
      source: 'manual',
    },
    {
      id: 'task-review',
      title: '错题回顾 · 一元一次方程',
      subject: '数学',
      detail: questions[0].title,
      date: addDays(today, 1),
      estimatedMinutes: 10,
      completed: false,
      source: 'review',
      relatedQuestionIds: ['question-equation'],
    },
  ];

  return { tasks, questions };
}
