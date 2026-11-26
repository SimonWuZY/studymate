import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { PageHeader } from '../../src/components/PageHeader';
import { Screen } from '../../src/components/Screen';
import { colors, shadow } from '../../src/constants/theme';
import { isCloudEnabled, monitorApi } from '../../src/services/api';
import { useAuthStore } from '../../src/store/useAuthStore';
import type { MonitorChild, MonitorOverview } from '../../src/types';
import { fullDateLabel, shortDateLabel } from '../../src/utils/date';

function minutesLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} 分钟`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} 小时 ${rest} 分钟` : `${hours} 小时`;
}

function Metric({ icon, value, label, tone = 'green' }: {
  icon: keyof typeof Ionicons.glyphMap;
  value: string;
  label: string;
  tone?: 'green' | 'amber' | 'blue' | 'red';
}) {
  const tones = {
    green: { background: colors.primaryLight, foreground: colors.primaryDark },
    amber: { background: colors.accentLight, foreground: '#8A5B12' },
    blue: { background: '#E6EEF8', foreground: '#4B6F9C' },
    red: { background: '#F9E9E4', foreground: colors.danger },
  } as const;
  const toneColors = tones[tone];
  return (
    <View style={styles.metric}>
      <View style={[styles.metricIcon, { backgroundColor: toneColors.background }]}>
        <Ionicons name={icon} size={19} color={toneColors.foreground} />
      </View>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function ChildDashboard({ summary, today }: { summary: MonitorChild; today: string }) {
  return (
    <>
      <View style={styles.todayCard}>
        <View style={styles.todayHeader}>
          <View style={styles.todayCopy}>
            <Text style={styles.todayEyebrow}>{fullDateLabel(today)}</Text>
            <Text style={styles.todayTitle}>{summary.child.name}的今日学习</Text>
          </View>
          <Text style={styles.todayRate}>{summary.today.completionRate}%</Text>
        </View>
        <View style={styles.todayTrack}>
          <View style={[styles.todayProgress, { width: `${summary.today.completionRate}%` }]} />
        </View>
        <View style={styles.todayMeta}>
          <Text style={styles.todayMetaText}>
            完成 {summary.today.completedTasks}/{summary.today.totalTasks} 项
          </Text>
          <Text style={styles.todayMetaText}>计划 {minutesLabel(summary.today.plannedMinutes)}</Text>
        </View>
        {!summary.today.totalTasks ? <Text style={styles.todayEmpty}>今天还没有安排学习任务。</Text> : null}
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>每日学习情况</Text>
            <Text style={styles.sectionSubtitle}>完成率与预计学习时长</Text>
          </View>
          <View style={styles.rangeBadge}>
            <Text style={styles.rangeBadgeText}>{summary.daily.length} 天</Text>
          </View>
        </View>
        <View style={styles.dailyCard}>
          {summary.daily.map((day, index) => {
            const future = day.date > today;
            return (
              <View key={day.date} style={[styles.dayRow, index > 0 && styles.dayRowBorder]}>
                <View style={styles.dayDateBlock}>
                  <Text style={[styles.dayDate, day.date === today && styles.dayDateToday]}>
                    {shortDateLabel(day.date)}
                  </Text>
                  <Text style={styles.dayStatus}>
                    {!day.totalTasks ? '无安排' : future ? `${day.totalTasks} 项计划` : `${day.completedTasks}/${day.totalTasks} 项`}
                  </Text>
                </View>
                <View style={styles.dayChart}>
                  <View style={styles.dayTrack}>
                    <View style={[styles.dayProgress, { width: `${day.completionRate}%` }]} />
                  </View>
                  <Text style={styles.dayMinutes}>
                    {day.totalTasks ? `${day.completedMinutes}/${day.plannedMinutes} 分钟` : '—'}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.reviewCard}>
        <View style={styles.reviewIcon}>
          <Ionicons name="book-outline" size={23} color={colors.primaryDark} />
        </View>
        <View style={styles.reviewCopy}>
          <Text style={styles.reviewTitle}>错题掌握与回顾</Text>
          <Text style={styles.reviewText}>
            共 {summary.questions.total} 道 · 已掌握 {summary.questions.mastered} 道 · 待掌握 {summary.questions.pending} 道
          </Text>
        </View>
        <View style={styles.reviewCount}>
          <Text style={styles.reviewCountValue}>{summary.questions.dueForReview}</Text>
          <Text style={styles.reviewCountLabel}>待回顾</Text>
        </View>
      </View>
    </>
  );
}

export default function MonitorScreen() {
  const activeChildId = useAuthStore((state) => state.activeChildId);
  const [overview, setOverview] = useState<MonitorOverview | null>(null);
  const [selectedChildId, setSelectedChildId] = useState(activeChildId);
  const [loading, setLoading] = useState(isCloudEnabled);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!isCloudEnabled) return;
    setLoading(true);
    setError('');
    try {
      const result = await monitorApi.overview();
      setOverview(result);
      setSelectedChildId((current) =>
        result.children.some((summary) => summary.child.id === current)
          ? current
          : result.children[0]?.child.id,
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '监控数据加载失败，请稍后重试。');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const selected = overview?.children.find((summary) => summary.child.id === selectedChildId) ?? overview?.children[0];

  return (
    <Screen>
      <PageHeader
        eyebrow="LEARNING OVERVIEW"
        title="学习监控"
        subtitle="集中查看已绑定孩子的今日执行、每日规划与错题回顾。"
        action={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="刷新学习监控"
            disabled={loading || !isCloudEnabled}
            onPress={() => void load()}
            style={styles.refreshButton}
          >
            {loading ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons name="refresh" size={20} color={colors.primary} />
            )}
          </Pressable>
        }
      />

      {!isCloudEnabled ? (
        <View style={styles.centerCard}>
          <Ionicons name="cloud-offline-outline" size={35} color={colors.primary} />
          <Text style={styles.centerTitle}>云端模式可使用学习监控</Text>
          <Text style={styles.centerText}>配置后端服务并绑定孩子后，即可跨设备查看统一的学习看板。</Text>
        </View>
      ) : null}

      {isCloudEnabled && loading && !overview ? (
        <View style={styles.centerCard}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.centerText}>正在汇总孩子的学习数据…</Text>
        </View>
      ) : null}

      {error ? (
        <View style={styles.errorCard}>
          <Ionicons name="warning-outline" size={23} color={colors.danger} />
          <Text style={styles.errorText}>{error}</Text>
          <Pressable accessibilityRole="button" onPress={() => void load()} style={styles.retryButton}>
            <Text style={styles.retryText}>重新加载</Text>
          </Pressable>
        </View>
      ) : null}

      {overview ? (
        <>
          <View style={styles.metricGrid}>
            <Metric icon="checkmark-done" value={`${overview.summary.today.completionRate}%`} label="今日完成率" />
            <Metric icon="calendar-outline" value={`${overview.summary.period.completedTasks}/${overview.summary.period.totalTasks}`} label="近 14 天任务" tone="blue" />
            <Metric icon="time-outline" value={minutesLabel(overview.summary.today.completedMinutes)} label="今日完成时长（预计）" tone="amber" />
            <Metric icon="book-outline" value={`${overview.summary.dueForReview}`} label="到期错题回顾" tone="red" />
          </View>

          {overview.children.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.childTabs}>
              {overview.children.map((summary) => {
                const active = summary.child.id === selected?.child.id;
                return (
                  <Pressable
                    key={summary.child.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => setSelectedChildId(summary.child.id)}
                    style={[styles.childTab, active && styles.childTabActive]}
                  >
                    <Text style={[styles.childTabText, active && styles.childTabTextActive]}>{summary.child.name}</Text>
                    <Text style={[styles.childTabMeta, active && styles.childTabMetaActive]}>
                      {summary.today.completedTasks}/{summary.today.totalTasks} 项
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {selected ? <ChildDashboard summary={selected} today={overview.today} /> : (
            <View style={styles.centerCard}>
              <Text style={styles.centerTitle}>还没有绑定孩子</Text>
              <Text style={styles.centerText}>先在“我的”页面创建或绑定孩子。</Text>
            </View>
          )}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  refreshButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  metric: { width: '48.5%', minHeight: 126, padding: 15, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, gap: 5 },
  metricIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 11, marginBottom: 3 },
  metricValue: { color: colors.text, fontSize: 20, lineHeight: 27, fontWeight: '800' },
  metricLabel: { color: colors.muted, fontSize: 11, lineHeight: 16 },
  childTabs: { gap: 9, paddingRight: 20 },
  childTab: { minWidth: 108, minHeight: 58, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 9, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, gap: 3 },
  childTabActive: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  childTabText: { color: colors.text, fontSize: 14, fontWeight: '800' },
  childTabTextActive: { color: colors.white },
  childTabMeta: { color: colors.muted, fontSize: 10 },
  childTabMetaActive: { color: '#D8E6DC' },
  todayCard: { padding: 20, borderRadius: 22, backgroundColor: colors.primaryDark, gap: 16, ...shadow },
  todayHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  todayCopy: { flex: 1, gap: 5 },
  todayEyebrow: { color: '#B9CCBF', fontSize: 11 },
  todayTitle: { color: colors.white, fontSize: 20, lineHeight: 28, fontWeight: '800' },
  todayRate: { color: '#F3C668', fontSize: 31, fontWeight: '800' },
  todayTrack: { height: 8, overflow: 'hidden', borderRadius: 5, backgroundColor: '#496453' },
  todayProgress: { height: 8, borderRadius: 5, backgroundColor: '#F3C668' },
  todayMeta: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  todayMetaText: { color: '#D8E6DC', fontSize: 11 },
  todayEmpty: { color: '#D8E6DC', fontSize: 12 },
  section: { gap: 12 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
  sectionSubtitle: { marginTop: 4, color: colors.muted, fontSize: 11 },
  rangeBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: colors.primaryLight },
  rangeBadgeText: { color: colors.primary, fontSize: 11, fontWeight: '700' },
  dailyCard: { paddingHorizontal: 16, borderRadius: 19, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  dayRow: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  dayRowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  dayDateBlock: { width: 77, gap: 4 },
  dayDate: { color: colors.text, fontSize: 12, fontWeight: '700' },
  dayDateToday: { color: colors.primary, fontWeight: '900' },
  dayStatus: { color: colors.muted, fontSize: 10 },
  dayChart: { flex: 1, gap: 7 },
  dayTrack: { height: 7, overflow: 'hidden', borderRadius: 4, backgroundColor: colors.background },
  dayProgress: { height: 7, borderRadius: 4, backgroundColor: colors.primary },
  dayMinutes: { color: colors.muted, fontSize: 10, textAlign: 'right' },
  reviewCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 18, backgroundColor: colors.primaryLight },
  reviewIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: colors.card },
  reviewCopy: { flex: 1, gap: 4 },
  reviewTitle: { color: colors.primaryDark, fontSize: 13, fontWeight: '800' },
  reviewText: { color: colors.primary, fontSize: 10, lineHeight: 16 },
  reviewCount: { alignItems: 'center', minWidth: 42 },
  reviewCountValue: { color: colors.primaryDark, fontSize: 23, fontWeight: '800' },
  reviewCountLabel: { color: colors.primary, fontSize: 9 },
  centerCard: { minHeight: 210, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 26, borderRadius: 20, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  centerTitle: { color: colors.text, fontSize: 17, fontWeight: '800', textAlign: 'center' },
  centerText: { maxWidth: 350, color: colors.muted, fontSize: 12, lineHeight: 19, textAlign: 'center' },
  errorCard: { alignItems: 'center', gap: 10, padding: 18, borderRadius: 17, backgroundColor: '#F9E9E4' },
  errorText: { color: colors.danger, fontSize: 12, lineHeight: 19, textAlign: 'center' },
  retryButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 18 },
  retryText: { color: colors.danger, fontSize: 13, fontWeight: '800' },
});
