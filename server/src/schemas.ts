import { z } from 'zod';

export const subjectSchema = z.enum(['语文', '数学', '英语', '其他']);
export const taskSourceSchema = z.enum(['manual', 'agent', 'review']);
export const uuidSchema = z.uuid();

const dateKeySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(`${value}T00:00:00.000Z`);
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() + 1 === month &&
      date.getUTCDate() === day
    );
  }, '无效日期');

export const accountSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9_]{2,31}$/, '账号需为 3–32 位字母、数字或下划线，且以字母或数字开头');

const passwordSchema = z.string().min(1, '请输入密码');

export const registerSchema = z
  .object({
    account: accountSchema,
    password: passwordSchema,
    confirmPassword: passwordSchema,
    displayName: z.string().trim().min(1).max(100).optional(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: '两次输入的密码不一致',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({ account: accountSchema, password: passwordSchema });
export const refreshSchema = z.object({ refreshToken: z.string().trim().min(1).max(4096) });

export const createChildSchema = z.object({
  name: z.string().trim().min(1).max(100),
  grade: z.string().trim().max(100).optional(),
  birthDate: dateKeySchema.optional(),
});

export const bindChildSchema = z.object({
  childId: uuidSchema,
  role: z.enum(['parent', 'teacher']).default('parent'),
});

export const taskInputSchema = z
  .object({
    id: uuidSchema.optional(),
    title: z.string().trim().min(1).max(300),
    subject: subjectSchema,
    detail: z.string().trim().max(4000).default(''),
    date: dateKeySchema,
    estimatedMinutes: z.number().int().min(1).max(1440),
    source: taskSourceSchema.default('manual'),
    relatedQuestionIds: z.array(uuidSchema).max(100).optional(),
  })
  .strict();

export const taskPatchSchema = taskInputSchema
  .omit({ id: true })
  .partial()
  .extend({ completed: z.boolean().optional() })
  .strict()
  .refine((value) => Object.keys(value).length > 0, '至少修改一个字段');

export const bulkTasksSchema = z.object({
  tasks: z.array(taskInputSchema).min(1).max(500),
});

export const taskQuerySchema = z.object({
  from: dateKeySchema.optional(),
  to: dateKeySchema.optional(),
});

export const monitorQuerySchema = z.object({
  from: dateKeySchema.optional(),
  to: dateKeySchema.optional(),
});

export const questionInputSchema = z
  .object({
    id: uuidSchema.optional(),
    title: z.string().trim().max(2000).default(''),
    subject: subjectSchema,
    tag: z.string().trim().max(100).default(''),
    note: z.string().trim().max(4000).optional(),
    sourceTaskId: uuidSchema.optional(),
    nextReviewDate: dateKeySchema.optional(),
  })
  .strict();

export const questionPatchSchema = z
  .object({
    title: z.string().trim().min(1).max(2000).optional(),
    subject: subjectSchema.optional(),
    tag: z.string().trim().min(1).max(100).optional(),
    note: z.string().trim().max(4000).nullable().optional(),
    sourceTaskId: uuidSchema.nullable().optional(),
    nextReviewDate: dateKeySchema.nullable().optional(),
    mastered: z.boolean().optional(),
    reviewCount: z.number().int().min(0).max(100000).optional(),
    imagePath: z.string().trim().max(1024).nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, '至少修改一个字段');

export const questionQuerySchema = z.object({
  subject: subjectSchema.optional(),
  mastered: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
});

export const imageUploadSchema = z.object({
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/heic']),
});

export const similarQuestionInputSchema = z
  .object({
    title: z.string().trim().min(1).max(2000),
    subject: subjectSchema,
    tag: z.string().trim().min(1).max(100),
    note: z.string().trim().max(4000).optional(),
    imageUri: z.string().trim().max(4096).optional(),
  })
  .strict();
