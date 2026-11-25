import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { createDemoData } from '../data/demo';
import { isCloudEnabled, studyApi, uploadQuestionImage } from '../services/api';
import { Question, QuestionDraft, Task, TaskDraft } from '../types';
import { addDays, toDateKey } from '../utils/date';

type StudyState = {
  tasks: Task[];
  questions: Question[];
  activeChildId?: string;
  loadedChildId?: string;
  syncing: boolean;
  syncError: string;
  loadChild: (childId: string) => Promise<void>;
  leaveRemote: () => void;
  clearSyncError: () => void;
  addTask: (input: TaskDraft) => Promise<Task>;
  updateTask: (taskId: string, input: Partial<TaskDraft>) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  toggleTask: (taskId: string) => Promise<void>;
  addQuestion: (input: QuestionDraft) => Promise<Question>;
  toggleQuestion: (questionId: string) => Promise<void>;
  deleteQuestion: (questionId: string) => Promise<void>;
  addGeneratedTasks: (tasks: Task[]) => Promise<number>;
  resetDemo: () => void;
};

const makeId = () => Crypto.randomUUID();
const messageFor = (error: unknown) =>
  error instanceof Error ? error.message : '数据同步失败，请稍后重试。';

export const useStudyStore = create<StudyState>()(
  persist(
    (set, get) => ({
      ...createDemoData(),
      syncing: false,
      syncError: '',
      loadChild: async (childId) => {
        set({
          activeChildId: childId,
          loadedChildId: undefined,
          tasks: [],
          questions: [],
          syncing: true,
          syncError: '',
        });
        try {
          const [tasks, remoteQuestions] = await Promise.all([
            studyApi.listTasks(childId),
            studyApi.listQuestions(childId),
          ]);
          const questions = await Promise.all(
            remoteQuestions.map(async (question) => {
              if (!question.imagePath) return question;
              try {
                return { ...question, imageUri: await studyApi.imageUrl(childId, question.id) };
              } catch {
                return question;
              }
            }),
          );
          set({ tasks, questions, loadedChildId: childId, syncing: false });
        } catch (error) {
          set({
            tasks: [],
            questions: [],
            loadedChildId: childId,
            syncing: false,
            syncError: messageFor(error),
          });
        }
      },
      leaveRemote: () =>
        set({
          tasks: [],
          questions: [],
          activeChildId: undefined,
          loadedChildId: undefined,
          syncing: false,
          syncError: '',
        }),
      clearSyncError: () => set({ syncError: '' }),
      addTask: async (input) => {
        const childId = get().activeChildId;
        let task: Task = { ...input, id: makeId(), completed: false };
        if (isCloudEnabled && childId) task = await studyApi.createTask(childId, task);
        set((state) => ({ tasks: [...state.tasks, task], syncError: '' }));
        return task;
      },
      updateTask: async (taskId, input) => {
        const childId = get().activeChildId;
        let updated: Task | undefined;
        if (isCloudEnabled && childId) {
          updated = await studyApi.updateTask(childId, taskId, input);
        }
        set((state) => ({
          tasks: state.tasks.map((task) =>
            task.id === taskId ? updated ?? { ...task, ...input } : task,
          ),
          syncError: '',
        }));
      },
      deleteTask: async (taskId) => {
        const childId = get().activeChildId;
        if (isCloudEnabled && childId) await studyApi.deleteTask(childId, taskId);
        set((state) => ({
          tasks: state.tasks.filter((task) => task.id !== taskId),
          questions: state.questions.map((question) =>
            question.sourceTaskId === taskId ? { ...question, sourceTaskId: undefined } : question,
          ),
          syncError: '',
        }));
      },
      toggleTask: async (taskId) => {
        const current = get().tasks.find((task) => task.id === taskId);
        if (!current) return;
        const completed = !current.completed;
        const childId = get().activeChildId;
        let updated: Task | undefined;
        if (isCloudEnabled && childId) {
          updated = await studyApi.updateTask(childId, taskId, { completed });
        }
        set((state) => ({
          tasks: state.tasks.map((task) =>
            task.id === taskId
              ? updated ?? {
                  ...task,
                  completed,
                  completedAt: completed ? new Date().toISOString() : undefined,
                }
              : task,
          ),
          syncError: '',
        }));
      },
      addQuestion: async (input) => {
        const childId = get().activeChildId;
        const nextReviewDate = addDays(toDateKey(new Date()), 1);
        let question: Question = {
          ...input,
          id: makeId(),
          title: input.title.trim() || '拍照记录的错题',
          tag: input.tag.trim() || '待分类',
          mastered: false,
          createdAt: new Date().toISOString(),
          nextReviewDate,
          reviewCount: 0,
        };

        if (isCloudEnabled && childId) {
          question = {
            ...(await studyApi.createQuestion(childId, question.id, input, nextReviewDate)),
            imageUri: input.imageUri,
          };
        }
        set((state) => ({ questions: [question, ...state.questions], syncError: '' }));

        if (isCloudEnabled && childId && input.imageUri) {
          try {
            const uploaded = await uploadQuestionImage(childId, question.id, input.imageUri);
            set((state) => ({
              questions: state.questions.map((item) =>
                item.id === question.id
                  ? { ...uploaded, imageUri: input.imageUri }
                  : item,
              ),
            }));
            return { ...uploaded, imageUri: input.imageUri };
          } catch (error) {
            set({
              syncError: `错题内容已保存，但照片未上传：${messageFor(error)}`,
            });
          }
        }
        return question;
      },
      toggleQuestion: async (questionId) => {
        const current = get().questions.find((question) => question.id === questionId);
        if (!current) return;
        const mastered = !current.mastered;
        const reviewCount = mastered ? current.reviewCount + 1 : current.reviewCount;
        const nextReviewDate = mastered ? undefined : addDays(toDateKey(new Date()), 1);
        const childId = get().activeChildId;
        let updated: Question | undefined;
        if (isCloudEnabled && childId) {
          updated = await studyApi.updateQuestion(childId, questionId, {
            mastered,
            reviewCount,
            nextReviewDate: nextReviewDate ?? null,
          });
        }
        set((state) => ({
          questions: state.questions.map((question) =>
            question.id === questionId
              ? {
                  ...(updated ?? { ...question, mastered, reviewCount, nextReviewDate }),
                  imageUri: question.imageUri,
                }
              : question,
          ),
          syncError: '',
        }));
      },
      deleteQuestion: async (questionId) => {
        const childId = get().activeChildId;
        if (isCloudEnabled && childId) await studyApi.deleteQuestion(childId, questionId);
        set((state) => ({
          questions: state.questions.filter((question) => question.id !== questionId),
          tasks: state.tasks.map((task) => ({
            ...task,
            relatedQuestionIds: task.relatedQuestionIds?.filter((id) => id !== questionId),
          })),
          syncError: '',
        }));
      },
      addGeneratedTasks: async (generatedTasks) => {
        const existing = new Set(
          get().tasks.map((task) => `${task.date}|${task.title}|${task.detail}`),
        );
        let additions: Task[] = generatedTasks
          .filter((task) => !existing.has(`${task.date}|${task.title}|${task.detail}`))
          .map((task) => ({ ...task, id: makeId(), completed: false, completedAt: undefined }));
        const childId = get().activeChildId;
        if (isCloudEnabled && childId && additions.length) {
          additions = await studyApi.createTasks(childId, additions);
        }
        if (additions.length) {
          set((state) => ({ tasks: [...state.tasks, ...additions], syncError: '' }));
        }
        return additions.length;
      },
      resetDemo: () => {
        if (!get().activeChildId) set(createDemoData());
      },
    }),
    {
      name: 'sprout-study-demo',
      storage: createJSONStorage(() => AsyncStorage),
      version: 3,
      partialize: (state) => ({ tasks: state.tasks, questions: state.questions }),
      migrate: (persistedState) => {
        const legacy = persistedState as {
          tasks?: Partial<Task>[];
          questions?: Partial<Question>[];
        };
        const demo = createDemoData();
        const today = toDateKey(new Date());
        return {
          tasks: (legacy.tasks?.length ? legacy.tasks : demo.tasks).map((task) => ({
            id: task.id ?? makeId(),
            title: task.title ?? '学习任务',
            subject: task.subject ?? '其他',
            detail: task.detail ?? '',
            date: task.date ?? today,
            estimatedMinutes: task.estimatedMinutes ?? 20,
            completed: task.completed ?? false,
            completedAt: task.completedAt,
            source: task.source ?? 'manual',
            relatedQuestionIds: task.relatedQuestionIds,
          })),
          questions: (legacy.questions?.length ? legacy.questions : demo.questions).map((question) => ({
            id: question.id ?? makeId(),
            title: question.title ?? '拍照记录的错题',
            subject: question.subject ?? '其他',
            tag: question.tag ?? '待分类',
            note: question.note,
            imageUri: question.imageUri,
            imagePath: question.imagePath,
            mastered: question.mastered ?? false,
            createdAt: question.createdAt ?? new Date().toISOString(),
            sourceTaskId: question.sourceTaskId,
            nextReviewDate: question.mastered
              ? undefined
              : question.nextReviewDate ?? addDays(today, 1),
            reviewCount: question.reviewCount ?? 0,
          })),
        };
      },
    },
  ),
);
