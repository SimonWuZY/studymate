import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../constants/theme';
import { useAuthStore } from '../store/useAuthStore';
import { Screen } from './Screen';

type Mode = 'login' | 'register' | 'verify';

export function AuthScreen() {
  const { busy, error, login, register, verify, clearError } = useAuthStore();
  const [mode, setMode] = useState<Mode>('login');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [token, setToken] = useState('');
  const [localError, setLocalError] = useState('');

  const changeMode = (next: Mode) => {
    setMode(next);
    setLocalError('');
    clearError();
  };

  const submit = async () => {
    setLocalError('');
    if (!phone.trim()) return setLocalError('请输入手机号。');
    if (mode !== 'verify' && password.length < 8) return setLocalError('密码至少需要 8 位。');
    try {
      if (mode === 'login') await login(phone.trim(), password);
      else if (mode === 'register') {
        const result = await register(phone.trim(), password, displayName.trim() || undefined);
        if (result.requiresVerification) {
          setPhone(result.phone);
          changeMode('verify');
        }
      } else {
        if (!/^\d{6}$/.test(token)) return setLocalError('请输入 6 位短信验证码。');
        await verify(phone, token);
      }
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
        {mode !== 'verify' ? (
          <View style={styles.tabs}>
            {(['login', 'register'] as const).map((item) => (
              <Pressable key={item} accessibilityRole="button" onPress={() => changeMode(item)} style={[styles.tab, mode === item && styles.tabActive]}>
                <Text style={[styles.tabText, mode === item && styles.tabTextActive]}>{item === 'login' ? '手机号登录' : '注册账号'}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <View style={styles.heading}>
          <Text style={styles.title}>{mode === 'verify' ? '验证手机号' : mode === 'login' ? '欢迎回来' : '创建家长／老师账号'}</Text>
          <Text style={styles.subtitle}>{mode === 'verify' ? `验证码已发送至 ${phone}，完成验证后会自动登录。` : '中国大陆手机号可直接输入，也可以输入带国家区号的号码。'}</Text>
        </View>

        {mode === 'register' ? (
          <>
            <Text style={styles.label}>称呼（可选）</Text>
            <TextInput accessibilityLabel="称呼" value={displayName} onChangeText={setDisplayName} placeholder="例如：姐姐 / 数学老师" placeholderTextColor="#98A29B" style={styles.input} />
          </>
        ) : null}

        {mode !== 'verify' ? (
          <>
            <Text style={styles.label}>手机号</Text>
            <TextInput accessibilityLabel="手机号" value={phone} onChangeText={setPhone} placeholder="13800138000" placeholderTextColor="#98A29B" keyboardType="phone-pad" autoCapitalize="none" style={styles.input} />
            <Text style={styles.label}>密码</Text>
            <TextInput accessibilityLabel="密码" value={password} onChangeText={setPassword} placeholder="至少 8 位" placeholderTextColor="#98A29B" secureTextEntry style={styles.input} />
          </>
        ) : (
          <>
            <Text style={styles.label}>6 位短信验证码</Text>
            <TextInput accessibilityLabel="短信验证码" value={token} onChangeText={setToken} placeholder="123456" placeholderTextColor="#98A29B" keyboardType="number-pad" maxLength={6} style={[styles.input, styles.otpInput]} />
          </>
        )}

        {localError || error ? <Text accessibilityRole="alert" style={styles.error}>{localError || error}</Text> : null}

        <Pressable accessibilityRole="button" accessibilityLabel={mode === 'verify' ? '完成验证' : mode === 'login' ? '登录' : '发送注册验证码'} disabled={busy} onPress={submit} style={[styles.primary, busy && styles.disabled]}>
          {busy ? <ActivityIndicator color={colors.white} /> : <Ionicons name={mode === 'verify' ? 'checkmark' : 'arrow-forward'} size={19} color={colors.white} />}
          <Text style={styles.primaryText}>{busy ? '请稍候…' : mode === 'verify' ? '完成验证并登录' : mode === 'login' ? '登录并进入小芽' : '发送验证码'}</Text>
        </Pressable>

        {mode === 'verify' ? (
          <Pressable onPress={() => changeMode('register')} style={styles.secondary}><Text style={styles.secondaryText}>返回修改手机号</Text></Pressable>
        ) : null}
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
  otpInput: { letterSpacing: 8, textAlign: 'center', fontSize: 20, fontWeight: '700' },
  error: { color: colors.danger, fontSize: 12, lineHeight: 18 },
  primary: { minHeight: 50, marginTop: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 13, backgroundColor: colors.primary },
  primaryText: { color: colors.white, fontSize: 14, fontWeight: '800' },
  secondary: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  disabled: { opacity: 0.55 },
  security: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, paddingHorizontal: 8 },
  securityText: { flex: 1, color: colors.muted, fontSize: 11, lineHeight: 18 },
});
