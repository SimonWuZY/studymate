import { Ionicons } from '@expo/vector-icons';
import { PropsWithChildren } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../constants/theme';
import { useStudyStore } from '../store/useStudyStore';

type ScreenProps = PropsWithChildren<{
  scroll?: boolean;
}>;

export function Screen({ children, scroll = true }: ScreenProps) {
  const { syncError, clearSyncError } = useStudyStore();
  const content = (
    <View style={styles.content}>
      {syncError ? (
        <View style={styles.syncError}>
          <Ionicons name="warning-outline" size={18} color={colors.danger} />
          <Text style={styles.syncErrorText}>{syncError}</Text>
          <Pressable accessibilityLabel="关闭同步错误" onPress={clearSyncError} style={styles.syncClose}>
            <Ionicons name="close" size={17} color={colors.danger} />
          </Pressable>
        </View>
      ) : null}
      {children}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {scroll ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scrollContent: { flexGrow: 1 },
  content: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 32,
    gap: 20,
  },
  syncError: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 13, backgroundColor: '#F9E9E4' },
  syncErrorText: { flex: 1, color: colors.danger, fontSize: 12, lineHeight: 18 },
  syncClose: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});
