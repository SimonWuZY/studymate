import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../constants/theme';
import { useAuthStore } from '../store/useAuthStore';
import { Screen } from './Screen';

type Mode = 'login' | 'register';

export function AuthScreen() {
  const { busy, error, login, register, clearError } = useAuthStore();
  const [mode, setMode] = useState<Mode>('login');
  const [account, setAccount] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [localError, setLocalError] = useState('');

  const changeMode = (next: Mode) => {
    setMode(next);
    setLocalError('');
    clearError();
  };

  const submit = async () => {
    setLocalError('');
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_]{2,31}$/.test(account.trim())) {
      return setLocalError('账号需为 3–32 位字母、数字或下划线，且以字母或数字开头。');
    }
    if (password.length < 8) return setLocalError('密码至少需要 8 位。');
    if (mode === 'register' && password !== confirmPassword) {
      return setLocalError('两次输入的密码不一致。');
    }
    try {
      if (mode === 'login') await login(account.trim(), password);
      else await register(account.trim(), password, confirmPassword, displayName.trim() || undefined);
    } catch {
      // 错误信息由认证状态统一展示，表单保留用户输入。
    }
  };

  return (
    <Screen>
      <View style={styles.brand}>
        <View style={styles.brandIcon}><Ionicons name="leaf" size={30} color={colors.white} /></View>
        <Text style={styles.brandName}>小芽学习</Text>
        <Text style={styles.brandCopy}>为家长与老师连接每一个孩子的今日、规划和错题。</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.tabs}>
          {(['login', 'register'] as const).map((item) => (
            <Pressable key={item} accessibilityRole="button" onPress={() => changeMode(item)} style={[styles.tab, mode === item && styles.tabActive]}>
              <Text style={[styles.tabText, mode === item && styles.tabTextActive]}>{item === 'login' ? '账号登录' : '注册账号'}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.heading}>
          <Text style={styles.title}>{mode === 'login' ? '欢迎回来' : '创建家长／老师账号'}</Text>
          <Text style={styles.subtitle}>账号使用 3–32 位字母、数字或下划线，注册后无需手机或邮箱验证。</Text>
        </View>

        {mode === 'register' ? (
          <>
            <Text style={styles.label}>称呼（可选）</Text>
            <TextInput accessibilityLabel="称呼" value={displayName} onChangeText={setDisplayName} placeholder="例如：姐姐 / 数学老师" placeholderTextColor="#98A29B" style={styles.input} />
          </>
        ) : null}

        <Text style={styles.label}>账号</Text>
        <TextInput accessibilityLabel="账号" value={account} onChangeText={setAccount} placeholder="例如：sister_math" placeholderTextColor="#98A29B" autoCapitalize="none" autoCorrect={false} style={styles.input} />
        <Text style={styles.label}>密码</Text>
        <TextInput accessibilityLabel="密码" value={password} onChangeText={setPassword} placeholder="至少 8 位" placeholderTextColor="#98A29B" secureTextEntry style={styles.input} />
        {mode === 'register' ? (
          <>
            <Text style={styles.label}>确认密码</Text>
            <TextInput accessibilityLabel="确认密码" value={confirmPassword} onChangeText={setConfirmPassword} placeholder="再次输入密码" placeholderTextColor="#98A29B" secureTextEntry style={styles.input} />
          </>
        ) : null}

        {localError || error ? <Text accessibilityRole="alert" style={styles.error}>{localError || error}</Text> : null}

        <Pressable accessibilityRole="button" accessibilityLabel={mode === 'login' ? '登录' : '注册'} disabled={busy} onPress={submit} style={[styles.primary, busy && styles.disabled]}>
          {busy ? <ActivityIndicator color={colors.white} /> : <Ionicons name={mode === 'login' ? 'arrow-forward' : 'person-add'} size={19} color={colors.white} />}
          <Text style={styles.primaryText}>{busy ? '请稍候…' : mode === 'login' ? '登录并进入小芽' : '注册并进入小芽'}</Text>
        </Pressable>
      </View>

      <View style={styles.security}>
        <Ionicons name="shield-checkmark-outline" size={19} color={colors.primary} />
        <Text style={styles.securityText}>密码由 Supabase Auth 托管。登录后还需要通过孩子 UUID 绑定，才能读取对应学习数据。</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { alignItems: 'center', paddingTop: 26, gap: 10 },
  brandIcon: { width: 62, height: 62, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryDark },
  brandName: { color: colors.text, fontSize: 30, fontWeight: '900' },
  brandCopy: { maxWidth: 360, color: colors.muted, fontSize: 14, lineHeight: 22, textAlign: 'center' },
  card: { padding: 20, borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, gap: 12 },
  tabs: { flexDirection: 'row', padding: 4, borderRadius: 13, backgroundColor: colors.background },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  tabActive: { backgroundColor: colors.primaryLight },
  tabText: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  tabTextActive: { color: colors.primaryDark },
  heading: { gap: 5, marginVertical: 5 },
  title: { color: colors.text, fontSize: 23, fontWeight: '800' },
  subtitle: { color: colors.muted, fontSize: 12, lineHeight: 19 },
  label: { color: colors.text, fontSize: 12, fontWeight: '700' },
  input: { minHeight: 48, paddingHorizontal: 13, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, color: colors.text, fontSize: 15 },
  error: { color: colors.danger, fontSize: 12, lineHeight: 18 },
  primary: { minHeight: 50, marginTop: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 13, backgroundColor: colors.primary },
  primaryText: { color: colors.white, fontSize: 14, fontWeight: '800' },
  disabled: { opacity: 0.55 },
  security: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, paddingHorizontal: 8 },
  securityText: { flex: 1, color: colors.muted, fontSize: 11, lineHeight: 18 },
});
