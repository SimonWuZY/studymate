import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AuthSession } from '../types';

const SESSION_KEY = 'sprout-study-auth-session';
const ACTIVE_CHILD_KEY = 'sprout-study-active-child';
let currentSession: AuthSession | null = null;

export async function loadSession(): Promise<AuthSession | null> {
  if (currentSession) return currentSession;
  const raw = await AsyncStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    const session = JSON.parse(raw) as AuthSession;
    if (!session.accessToken || !session.refreshToken || !session.user?.id || !session.user.account) {
      throw new Error('invalid');
    }
    currentSession = session;
    return session;
  } catch {
    await AsyncStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export function getCurrentSession(): AuthSession | null {
  return currentSession;
}

export async function saveSession(session: AuthSession): Promise<void> {
  currentSession = session;
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export async function clearSession(): Promise<void> {
  currentSession = null;
  await AsyncStorage.multiRemove([SESSION_KEY, ACTIVE_CHILD_KEY]);
}

export async function loadActiveChildId(): Promise<string | undefined> {
  return (await AsyncStorage.getItem(ACTIVE_CHILD_KEY)) ?? undefined;
}

export async function saveActiveChildId(childId: string): Promise<void> {
  await AsyncStorage.setItem(ACTIVE_CHILD_KEY, childId);
}
