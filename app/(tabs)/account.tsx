import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { PageHeader } from '../../src/components/PageHeader';
import { Screen } from '../../src/components/Screen';
import { colors } from '../../src/constants/theme';
import { isCloudEnabled } from '../../src/services/api';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useStudyStore } from '../../src/store/useStudyStore';

export default function AccountScreen() {
  const router = useRouter();
  const { user, children, activeChildId, selectChild, logout } = useAuthStore();
  const { syncing, loadChild } = useStudyStore();
  const [message, setMessage] = useState('');
  const activeChild = children.find((child) => child.id === activeChildId);

  const confirmLogout = () => {
    const run = async () => {
      await logout();
      router.replace('/');
    };
    if (Platform.OS === 'web') {
      if (window.confirm('退出当前账号？本机保存的登录令牌将被清除。')) void run();
      return;
    }
    Alert.alert('退出当前账号？', '本机保存的登录令牌将被清除。', [
      { text: '取消', style: 'cancel' },
      { text: '退出', style: 'destructive', onPress: () => void run() },
    ]);
  };

  return (
    <Screen>
      <PageHeader eyebrow="ACCOUNT & CHILD" title="我的与孩子" subtitle="管理登录账号、孩子 UUID 绑定和当前学习空间。" />

      {!isCloudEnabled ? (
        <View style={styles.notice}>
          <Ionicons name="phone-portrait-outline" size={25} color={colors.primary} />
          <Text style={styles.noticeTitle}>当前为本机模式</Text>
          <Text style={styles.noticeText}>任务和错题只保存在这台设备。配置 EXPO_PUBLIC_API_URL 并重启 Expo 后，会启用账号密码登录、孩子绑定和云端同步。</Text>
        </View>
      ) : (
        <>
          <View style={styles.profile}>
            <View style={styles.avatar}><Ionicons name="person" size={25} color={colors.primaryDark} /></View>
            <View style={styles.profileCopy}>
              <Text style={styles.profileName}>{user?.displayName || '家长／老师'}</Text>
              <Text style={styles.profilePhone}>{user?.account}</Text>
            </View>
            <View style={styles.secure}><Ionicons name="shield-checkmark" size={18} color={colors.primary} /></View>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>当前孩子</Text>
              <Pressable accessibilityRole="button" onPress={() => router.push('/child-setup')} style={styles.addButton}>
                <Ionicons name="add" size={17} color={colors.primary} />
                <Text style={styles.addText}>创建／绑定</Text>
              </Pressable>
            </View>
            {activeChild ? (
              <View style={styles.activeCard}>
                <Text style={styles.childName}>{activeChild.name}</Text>
                <Text style={styles.childMeta}>{activeChild.grade || '未填写年级'} · {activeChild.role === 'parent' ? '家长' : '老师'}身份</Text>
                <Text style={styles.uuidLabel}>孩子 UUID（长按可选择复制）</Text>
                <Text selectable style={styles.uuid}>{activeChild.id}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>已绑定孩子</Text>
            {children.map((child) => {
              const active = child.id === activeChildId;
              return (
                <Pressable key={child.id} accessibilityRole="button" disabled={active} onPress={() => void selectChild(child.id)} style={[styles.childRow, active && styles.childRowActive]}>
                  <View style={styles.childRowCopy}>
                    <Text style={styles.childRowName}>{child.name}</Text>
                    <Text style={styles.childRowMeta}>{active ? '当前使用' : `切换为${child.role === 'parent' ? '家长' : '老师'}视角`}</Text>
                  </View>
                  <Ionicons name={active ? 'checkmark-circle' : 'radio-button-off'} size={22} color={active ? colors.primary : colors.muted} />
                </Pressable>
              );
            })}
          </View>

          <Pressable accessibilityRole="button" disabled={syncing || !activeChildId} onPress={() => { if (activeChildId) { void loadChild(activeChildId); setMessage('正在从 Supabase 重新加载…'); } }} style={styles.actionRow}>
            <Ionicons name={syncing ? 'cloud-upload-outline' : 'refresh-outline'} size={21} color={colors.primary} />
            <Text style={styles.actionText}>{syncing ? '正在同步…' : '重新同步当前孩子'}</Text>
          </Pressable>
          {message ? <Text style={styles.message} onPress={() => setMessage('')}>{message}</Text> : null}

          <Pressable accessibilityRole="button" onPress={confirmLogout} style={styles.logout}>
            <Ionicons name="log-out-outline" size={20} color={colors.danger} />
            <Text style={styles.logoutText}>退出登录</Text>
          </Pressable>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  notice: { alignItems: 'center', padding: 24, borderRadius: 20, backgroundColor: colors.primaryLight, gap: 9 },
  noticeTitle: { color: colors.primaryDark, fontSize: 18, fontWeight: '800' },
  noticeText: { maxWidth: 430, color: colors.primary, fontSize: 12, lineHeight: 20, textAlign: 'center' },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 17, borderRadius: 19, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  avatar: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryLight },
  profileCopy: { flex: 1, gap: 3 },
  profileName: { color: colors.text, fontSize: 17, fontWeight: '800' },
  profilePhone: { color: colors.muted, fontSize: 12 },
  secure: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  section: { gap: 11 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { color: colors.text, fontSize: 17, fontWeight: '800' },
  addButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8 },
  addText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  activeCard: { padding: 18, borderRadius: 19, backgroundColor: colors.primaryDark, gap: 5 },
  childName: { color: colors.white, fontSize: 22, fontWeight: '800' },
  childMeta: { color: '#D8E6DC', fontSize: 12 },
  uuidLabel: { marginTop: 10, color: '#B9CCBF', fontSize: 10 },
  uuid: { color: colors.white, fontSize: 12, lineHeight: 19 },
  childRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 15, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  childRowActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  childRowCopy: { flex: 1, gap: 3 },
  childRowName: { color: colors.text, fontSize: 14, fontWeight: '700' },
  childRowMeta: { color: colors.muted, fontSize: 11 },
  actionRow: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, backgroundColor: colors.primaryLight },
  actionText: { color: colors.primaryDark, fontSize: 13, fontWeight: '700' },
  message: { color: colors.muted, fontSize: 11, textAlign: 'center' },
  logout: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, borderWidth: 1, borderColor: '#E8CFCA', backgroundColor: colors.card },
  logoutText: { color: colors.danger, fontSize: 13, fontWeight: '700' },
});
