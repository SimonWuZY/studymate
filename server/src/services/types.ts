import type { z } from 'zod';
import type { AuthSession, AuthUser, Child, ImageUploadTarget, Membership, Question, Task } from '../domain';
import type {
  bindChildSchema,
  createChildSchema,
  loginSchema,
  questionInputSchema,
  questionPatchSchema,
  registerSchema,
  taskInputSchema,
  taskPatchSchema,
  verifySchema,
} from '../schemas';

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type VerifyInput = z.infer<typeof verifySchema>;
export type CreateChildInput = z.infer<typeof createChildSchema>;
export type BindChildInput = z.infer<typeof bindChildSchema>;
export type TaskInput = z.infer<typeof taskInputSchema>;
export type TaskPatch = z.infer<typeof taskPatchSchema>;
export type QuestionInput = z.infer<typeof questionInputSchema>;
export type QuestionPatch = z.infer<typeof questionPatchSchema>;

export type RegisterResult =
  | { requiresVerification: true; phone: string }
  | { requiresVerification: false; session: AuthSession };

export interface AuthService {
  register(input: RegisterInput): Promise<RegisterResult>;
  verify(input: VerifyInput): Promise<AuthSession>;
  login(input: LoginInput): Promise<AuthSession>;
  refresh(refreshToken: string): Promise<AuthSession>;
  getUser(accessToken: string): Promise<AuthUser>;
  logout(accessToken: string): Promise<void>;
}

export interface StudyRepository {
  ensureProfile(user: AuthUser): Promise<AuthUser>;
  listChildren(userId: string): Promise<Child[]>;
  createChild(userId: string, input: CreateChildInput): Promise<Child>;
  bindChild(userId: string, input: BindChildInput): Promise<Child>;
  getMembership(userId: string, childId: string): Promise<Membership | null>;
  listTasks(childId: string, from?: string, to?: string): Promise<Task[]>;
  createTask(userId: string, childId: string, input: TaskInput): Promise<Task>;
  createTasks(userId: string, childId: string, inputs: TaskInput[]): Promise<Task[]>;
  updateTask(childId: string, taskId: string, input: TaskPatch): Promise<Task>;
  deleteTask(childId: string, taskId: string): Promise<void>;
  listQuestions(childId: string, subject?: string, mastered?: boolean): Promise<Question[]>;
  createQuestion(userId: string, childId: string, input: QuestionInput): Promise<Question>;
  updateQuestion(childId: string, questionId: string, input: QuestionPatch): Promise<Question>;
  deleteQuestion(childId: string, questionId: string): Promise<void>;
  createImageUpload(
    childId: string,
    questionId: string,
    contentType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/heic',
  ): Promise<ImageUploadTarget>;
  createImageUrl(childId: string, questionId: string): Promise<string>;
}

export type AppServices = {
  auth: AuthService;
  db: StudyRepository;
};
