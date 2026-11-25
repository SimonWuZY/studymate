import { create } from 'zustand';
import { authApi, childApi, isCloudEnabled } from '../services/api';
import {
  clearSession,
  loadActiveChildId,
  loadSession,
  saveActiveChildId,
  saveSession,
} from '../services/session';
import type { AuthSession, AuthUser, Child, MemberRole, RegisterResult } from '../types';
import { useStudyStore } from './useStudyStore';

type AuthStatus = 'loading' | 'unauthenticated' | 'authenticated';

type AuthState = {
  status: AuthStatus;
  user: AuthUser | null;
  children: Child[];
  activeChildId?: string;
  busy: boolean;
  error: string;
  initialize: () => Promise<void>;
  login: (phone: string, password: string) => Promise<void>;
  register: (phone: string, password: string, displayName?: string) => Promise<RegisterResult>;
  verify: (phone: string, token: string) => Promise<void>;
  logout: () => Promise<void>;
  createChild: (name: string, grade?: string) => Promise<Child>;
  bindChild: (childId: string, role: MemberRole) => Promise<Child>;
  selectChild: (childId: string) => Promise<void>;
  refreshChildren: () => Promise<void>;
  clearError: () => void;
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '操作暂时失败，请稍后重试。';
}

export const useAuthStore = create<AuthState>((set, get) => {
  const finishSession = async (session: AuthSession) => {
    await saveSession(session);
    const { user, children } = await authApi.me();
    const savedChildId = await loadActiveChildId();
    const activeChildId = children.some((child) => child.id === savedChildId)
      ? savedChildId
      : children[0]?.id;
    if (activeChildId) await saveActiveChildId(activeChildId);
    set({ status: 'authenticated', user, children, activeChildId, busy: false, error: '' });
  };

  return {
    status: 'loading',
    user: null,
    children: [],
    busy: false,
    error: '',
    initialize: async () => {
      if (!isCloudEnabled) {
        set({ status: 'unauthenticated' });
        return;
      }
      set({ status: 'loading', error: '' });
      try {
        const session = await loadSession();
        if (!session) {
          set({ status: 'unauthenticated', user: null, children: [], activeChildId: undefined });
          return;
        }
        await finishSession(session);
      } catch (error) {
        await clearSession();
        useStudyStore.getState().leaveRemote();
        set({
          status: 'unauthenticated',
          user: null,
          children: [],
          activeChildId: undefined,
          error: errorMessage(error),
        });
      }
    },
    login: async (phone, password) => {
      set({ busy: true, error: '' });
      try {
        const { session } = await authApi.login({ phone, password });
        await finishSession(session);
      } catch (error) {
        set({ busy: false, error: errorMessage(error) });
        throw error;
      }
    },
    register: async (phone, password, displayName) => {
      set({ busy: true, error: '' });
      try {
        const result = await authApi.register({ phone, password, displayName });
        if (!result.requiresVerification) await finishSession(result.session);
        else set({ busy: false });
        return result;
      } catch (error) {
        set({ busy: false, error: errorMessage(error) });
        throw error;
      }
    },
    verify: async (phone, token) => {
      set({ busy: true, error: '' });
      try {
        const { session } = await authApi.verify({ phone, token });
        await finishSession(session);
      } catch (error) {
        set({ busy: false, error: errorMessage(error) });
        throw error;
      }
    },
    logout: async () => {
      set({ busy: true, error: '' });
      try {
        await authApi.logout();
      } catch {
        // 即使网络不可用也清除本机令牌，避免下一个账号看到当前孩子数据。
      }
      await clearSession();
      useStudyStore.getState().leaveRemote();
      set({
        status: 'unauthenticated',
        user: null,
        children: [],
        activeChildId: undefined,
        busy: false,
      });
    },
    createChild: async (name, grade) => {
      set({ busy: true, error: '' });
      try {
        const { child } = await childApi.create({ name, grade });
        await saveActiveChildId(child.id);
        set((state) => ({
          children: [...state.children, child],
          activeChildId: child.id,
          busy: false,
        }));
        return child;
      } catch (error) {
        set({ busy: false, error: errorMessage(error) });
        throw error;
      }
    },
    bindChild: async (childId, role) => {
      set({ busy: true, error: '' });
      try {
        const { child } = await childApi.bind({ childId, role });
        await saveActiveChildId(child.id);
        set((state) => ({
          children: [...state.children.filter((item) => item.id !== child.id), child],
          activeChildId: child.id,
          busy: false,
        }));
        return child;
      } catch (error) {
        set({ busy: false, error: errorMessage(error) });
        throw error;
      }
    },
    selectChild: async (childId) => {
      if (!get().children.some((child) => child.id === childId)) return;
      await saveActiveChildId(childId);
      useStudyStore.getState().leaveRemote();
      set({ activeChildId: childId });
    },
    refreshChildren: async () => {
      const { user, children } = await authApi.me();
      const current = get().activeChildId;
      const activeChildId = children.some((child) => child.id === current) ? current : children[0]?.id;
      set({ user, children, activeChildId });
    },
    clearError: () => set({ error: '' }),
  };
});
