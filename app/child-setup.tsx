import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { ChildSetup } from '../src/components/ChildSetup';
import { PageHeader } from '../src/components/PageHeader';
import { Screen } from '../src/components/Screen';
import { colors } from '../src/constants/theme';

export default function ChildSetupScreen() {
  const router = useRouter();
  return (
    <Screen>
      <PageHeader
        eyebrow="CHILD CONNECTION"
        title="添加孩子"
        subtitle="创建新的学习空间，或通过 UUID 连接已有空间。"
        action={
          <Pressable accessibilityLabel="返回我的页面" onPress={() => router.back()} style={styles.back}>
            <Ionicons name="close" size={22} color={colors.text} />
          </Pressable>
        }
      />
      <ChildSetup onDone={() => router.back()} />
      <Text style={styles.hint}>绑定完成后会自动切换到该孩子，可在“我的”页面随时切换回来。</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: colors.card },
  hint: { color: colors.muted, fontSize: 11, lineHeight: 18, textAlign: 'center' },
});
