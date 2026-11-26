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
