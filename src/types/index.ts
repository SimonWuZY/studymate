export type Subject = '语文' | '数学' | '英语' | '其他';
export type TaskSource = 'manual' | 'agent' | 'review';
export type MemberRole = 'parent' | 'teacher';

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
  relatedQuestionIds?: string[];
};

export type TaskDraft = Omit<Task, 'id' | 'completed' | 'completedAt'>;

export type Question = {
  id: string;
  title: string;
  subject: Subject;
  tag: string;
  note?: string;
  /** 当前设备可显示的图片 URI，可能是本地图片或短时签名 URL。 */
  imageUri?: string;
  /** Supabase 私有 Storage 路径，不是公开 URL。 */
  imagePath?: string;
  mastered: boolean;
  createdAt: string;
  sourceTaskId?: string;
  nextReviewDate?: string;
  reviewCount: number;
};

export type QuestionDraft = Pick<
  Question,
  'title' | 'subject' | 'tag' | 'note' | 'imageUri' | 'sourceTaskId'
>;

export type AuthUser = {
  id: string;
  phone: string;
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

export type RegisterResult =
  | { requiresVerification: true; phone: string }
  | { requiresVerification: false; session: AuthSession };

export type PlannerInput = {
  month: string;
  goal: string;
  materialName: string;
  subject: Subject;
  totalUnits: number;
  unitLabel: string;
  chaptersText: string;
  dailyLimit: number;
  includeWeekends: boolean;
};

export type GeneratedPlan = {
  tasks: Task[];
  unscheduledUnits: number;
  reviewTaskCount: number;
};

export type SimilarQuestion = {
  title: string;
  explanation?: string;
  sourceUrl?: string;
};
