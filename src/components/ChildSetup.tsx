import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../constants/theme';
import { useAuthStore } from '../store/useAuthStore';
import type { MemberRole } from '../types';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function ChildSetup({ onDone }: { onDone?: () => void }) {
  const { busy, error, createChild, bindChild } = useAuthStore();
  const [mode, setMode] = useState<'bind' | 'create'>('bind');
  const [childId, setChildId] = useState('');
  const [role, setRole] = useState<MemberRole>('parent');
  const [name, setName] = useState('');
  const [grade, setGrade] = useState('');
  const [localError, setLocalError] = useState('');

  const submit = async () => {
    setLocalError('');
    try {
      if (mode === 'bind') {
        if (!uuidPattern.test(childId.trim())) return setLocalError('请输入完整、有效的孩子 UUID。');
        await bindChild(childId.trim(), role);
      } else {
        if (!name.trim()) return setLocalError('请输入孩子称呼。');
        await createChild(name.trim(), grade.trim() || undefined);
      }
      onDone?.();
    } catch {
      // 认证状态中会显示服务端错误。
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.heading}>
        <View style={styles.icon}><Ionicons name="people" size={27} color={colors.primaryDark} /></View>
        <Text style={styles.title}>连接孩子的学习空间</Text>
        <Text style={styles.subtitle}>同一个孩子 UUID 可绑定姐姐、父母或老师；绑定后，大家看到相同的今日、规划和错题数据。</Text>
      </View>

      <View style={styles.tabs}>
        {(['bind', 'create'] as const).map((item) => (
          <Pressable key={item} onPress={() => { setMode(item); setLocalError(''); }} style={[styles.tab, mode === item && styles.tabActive]}>
            <Text style={[styles.tabText, mode === item && styles.tabTextActive]}>{item === 'bind' ? '通过 UUID 绑定' : '首次创建孩子'}</Text>
          </Pressable>
        ))}
      </View>

      {mode === 'bind' ? (
        <>
          <Text style={styles.label}>孩子 UUID</Text>
          <TextInput accessibilityLabel="孩子 UUID" value={childId} onChangeText={setChildId} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" placeholderTextColor="#98A29B" autoCapitalize="none" autoCorrect={false} style={styles.input} />
          <Text style={styles.label}>我的身份</Text>
          <View style={styles.roleRow}>
            {(['parent', 'teacher'] as const).map((item) => (
              <Pressable key={item} onPress={() => setRole(item)} style={[styles.role, role === item && styles.roleActive]}>
                <Ionicons name={item === 'parent' ? 'home-outline' : 'school-outline'} size={18} color={role === item ? colors.primaryDark : colors.muted} />
                <Text style={[styles.roleText, role === item && styles.roleTextActive]}>{item === 'parent' ? '家长' : '老师'}</Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : (
        <>
          <Text style={styles.label}>孩子称呼</Text>
          <TextInput accessibilityLabel="孩子称呼" value={name} onChangeText={setName} placeholder="例如：妹妹" placeholderTextColor="#98A29B" style={styles.input} />
          <Text style={styles.label}>年级（可选）</Text>
          <TextInput accessibilityLabel="孩子年级" value={grade} onChangeText={setGrade} placeholder="例如：四年级" placeholderTextColor="#98A29B" style={styles.input} />
        </>
      )}

      {localError || error ? <Text accessibilityRole="alert" style={styles.error}>{localError || error}</Text> : null}
      <Pressable accessibilityRole="button" accessibilityLabel={mode === 'bind' ? '绑定孩子' : '创建孩子'} disabled={busy} onPress={submit} style={[styles.primary, busy && styles.disabled]}>
        {busy ? <ActivityIndicator color={colors.white} /> : <Ionicons name="link" size={19} color={colors.white} />}
        <Text style={styles.primaryText}>{busy ? '正在连接…' : mode === 'bind' ? '绑定并进入学习空间' : '创建并进入学习空间'}</Text>
      </Pressable>

      <View style={styles.note}>
        <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
        <Text style={styles.noteText}>孩子 UUID 用于发起绑定，不代表后续访问权限。每一次数据请求仍会检查当前账号的绑定关系。</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, gap: 13 },
  heading: { alignItems: 'center', gap: 8, marginBottom: 4 },
  icon: { width: 54, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryLight },
  title: { color: colors.text, fontSize: 23, fontWeight: '800', textAlign: 'center' },
  subtitle: { maxWidth: 440, color: colors.muted, fontSize: 12, lineHeight: 19, textAlign: 'center' },
  tabs: { flexDirection: 'row', padding: 4, borderRadius: 13, backgroundColor: colors.background },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  tabActive: { backgroundColor: colors.primaryLight },
  tabText: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  tabTextActive: { color: colors.primaryDark },
  label: { color: colors.text, fontSize: 12, fontWeight: '700' },
  input: { minHeight: 48, paddingHorizontal: 13, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, color: colors.text, fontSize: 14 },
  roleRow: { flexDirection: 'row', gap: 10 },
  role: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
  roleActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  roleText: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  roleTextActive: { color: colors.primaryDark },
  error: { color: colors.danger, fontSize: 12, lineHeight: 18 },
  primary: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 13, backgroundColor: colors.primary },
  primaryText: { color: colors.white, fontSize: 14, fontWeight: '800' },
  disabled: { opacity: 0.55 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 12, borderRadius: 12, backgroundColor: colors.primaryLight },
  noteText: { flex: 1, color: colors.primaryDark, fontSize: 11, lineHeight: 18 },
});
