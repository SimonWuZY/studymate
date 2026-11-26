export type Subject = '语文' | '数学' | '英语' | '其他';
export type TaskSource = 'manual' | 'agent' | 'review';
export type MemberRole = 'parent' | 'teacher';

export type AuthUser = {
  id: string;
  account: string;
  displayName?: string;
};

export type AuthSession = {
  accessToken: string;
  refreshToken: string;
  tokenType: 'bearer';
  expiresAt?: number;
  user: AuthUser;
};

export type Child = {
  id: string;
  name: string;
  grade?: string;
  birthDate?: string;
  avatarPath?: string;
  createdBy: string;
  createdAt: string;
  role: MemberRole;
};

export type Membership = {
  userId: string;
  childId: string;
  role: MemberRole;
};

export type Task = {
  id: string;
  title: string;
  subject: Subject;
  detail: string;
  date: string;
  estimatedMinutes: number;
  completed: boolean;
  completedAt?: string;
  source: TaskSource;
  relatedQuestionIds: string[];
};

export type Question = {
  id: string;
  title: string;
  subject: Subject;
  tag: string;
  note?: string;
  imagePath?: string;
  mastered: boolean;
  createdAt: string;
  sourceTaskId?: string;
  nextReviewDate?: string;
  reviewCount: number;
};

export type ImageUploadTarget = {
  path: string;
  token: string;
  signedUrl: string;
};

export type MonitorTotals = {
  totalTasks: number;
  completedTasks: number;
  completionRate: number;
  plannedMinutes: number;
  completedMinutes: number;
};

export type MonitorDay = MonitorTotals & { date: string };

export type MonitorChild = {
  child: Child;
  today: MonitorDay;
  period: MonitorTotals;
  questions: {
    total: number;
    mastered: number;
    pending: number;
    dueForReview: number;
  };
  daily: MonitorDay[];
};

export type MonitorOverview = {
  today: string;
  range: { from: string; to: string };
  summary: {
    totalChildren: number;
    today: MonitorTotals;
    period: MonitorTotals;
    dueForReview: number;
  };
  children: MonitorChild[];
};
