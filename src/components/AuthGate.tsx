import { Ionicons } from '@expo/vector-icons';
import { useEffect, type PropsWithChildren } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { isCloudEnabled } from '../services/api';
import { useAuthStore } from '../store/useAuthStore';
import { useStudyStore } from '../store/useStudyStore';
import { colors } from '../constants/theme';
import { AuthScreen } from './AuthScreen';
import { ChildSetup } from './ChildSetup';
import { Screen } from './Screen';

function Loading({ label }: { label: string }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={styles.loadingText}>{label}</Text>
    </View>
  );
}

export function AuthGate({ children }: PropsWithChildren) {
  const { status, activeChildId, initialize } = useAuthStore();
  const { loadedChildId, syncing, syncError, loadChild } = useStudyStore();

  useEffect(() => {
    if (isCloudEnabled) void initialize();
  }, [initialize]);

  useEffect(() => {
    if (status === 'authenticated' && activeChildId && loadedChildId !== activeChildId && !syncing) {
      void loadChild(activeChildId);
    }
  }, [activeChildId, loadChild, loadedChildId, status, syncing]);

  if (!isCloudEnabled) return children;
  if (status === 'loading') return <Loading label="正在恢复登录状态…" />;
  if (status === 'unauthenticated') return <AuthScreen />;
  if (!activeChildId) {
    return <Screen><View style={styles.setup}><ChildSetup /></View></Screen>;
  }
  if (loadedChildId !== activeChildId) return <Loading label="正在加载孩子的学习数据…" />;
  if (syncError && !useStudyStore.getState().tasks.length && !useStudyStore.getState().questions.length) {
    return (
      <View style={styles.center}>
        <Ionicons name="cloud-offline-outline" size={38} color={colors.primary} />
        <Text style={styles.errorTitle}>暂时无法同步学习数据</Text>
        <Text style={styles.errorText}>{syncError}</Text>
        <Pressable accessibilityRole="button" onPress={() => void loadChild(activeChildId)} style={styles.retry}>
          <Ionicons name="refresh" size={18} color={colors.white} />
          <Text style={styles.retryText}>重新加载</Text>
        </Pressable>
      </View>
    );
  }
  return children;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 13, padding: 28, backgroundColor: colors.background },
  loadingText: { color: colors.muted, fontSize: 13 },
  setup: { paddingTop: 22 },
  errorTitle: { color: colors.text, fontSize: 20, fontWeight: '800' },
  errorText: { maxWidth: 420, color: colors.muted, fontSize: 13, lineHeight: 20, textAlign: 'center' },
  retry: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 18, borderRadius: 13, backgroundColor: colors.primary },
  retryText: { color: colors.white, fontSize: 13, fontWeight: '800' },
});
