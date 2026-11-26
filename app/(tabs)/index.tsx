import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PageHeader } from '../../src/components/PageHeader';
import { QuestionFormModal } from '../../src/components/QuestionFormModal';
import { Screen } from '../../src/components/Screen';
import { StudyTaskCard } from '../../src/components/StudyTaskCard';
import { TaskEditorModal } from '../../src/components/TaskEditorModal';
import { colors } from '../../src/constants/theme';
import { useStudyStore } from '../../src/store/useStudyStore';
import { Task } from '../../src/types';
import { fullDateLabel, toDateKey } from '../../src/utils/date';

export default function TodayScreen() {
  const { tasks, toggleTask } = useStudyStore();
  const [message, setMessage] = useState('');
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [mistakeTask, setMistakeTask] = useState<Task | null>(null);
  const today = toDateKey(new Date());
  const todayTasks = useMemo(
    () =>
      tasks
        .filter((task) => task.date === today)
        .sort((a, b) => Number(a.completed) - Number(b.completed)),
    [tasks, today],
  );
  const completed = todayTasks.filter((task) => task.completed).length;
  const remainingMinutes = todayTasks
    .filter((task) => !task.completed)
    .reduce((total, task) => total + task.estimatedMinutes, 0);
  const progress = todayTasks.length ? completed / todayTasks.length : 0;
  const pendingMistakes = useStudyStore((state) => state.questions).filter(
    (question) => !question.mastered,
  ).length;

  const openEditor = (task?: Task) => {
    setEditingTask(task ?? null);
    setEditorVisible(true);
  };

  return (
    <Screen>
      <PageHeader
        eyebrow={fullDateLabel(today)}
        title="今日学习安排"
        subtitle="家长或老师统一规划，清晰追踪每一项进度。"
        action={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="添加今日任务"
            onPress={() => openEditor()}
            style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
          >
            <Ionicons name="add" size={27} color={colors.white} />
          </Pressable>
        }
      />

      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <View>
            <Text style={styles.heroLabel}>今日完成进度</Text>
            <Text style={styles.heroCount}>
              {completed}
              <Text style={styles.heroTotal}> / {todayTasks.length} 项</Text>
            </Text>
          </View>
          <View style={styles.progressBadge}>
            <Text style={styles.progressPercent}>{Math.round(progress * 100)}%</Text>
            <Text style={styles.progressLabel}>完成</Text>
          </View>
        </View>
        <View
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
          style={styles.progressTrack}
        >
          <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
        </View>
        <View style={styles.heroStats}>
          <View style={styles.heroStat}>
            <Ionicons name="time-outline" size={17} color="#D8E6DC" />
            <Text style={styles.heroStatText}>剩余约 {remainingMinutes} 分钟</Text>
          </View>
          <View style={styles.heroStat}>
            <Ionicons name="bookmark-outline" size={17} color="#D8E6DC" />
            <Text style={styles.heroStatText}>{pendingMistakes} 道待复习错题</Text>
          </View>
        </View>
      </View>

      {message ? (
        <View style={styles.message}>
          <Ionicons name="checkmark-circle" size={19} color={colors.primary} />
          <Text style={styles.messageText}>{message}</Text>
          <Pressable accessibilityLabel="关闭提示" onPress={() => setMessage('')} hitSlop={8}>
            <Ionicons name="close" size={18} color={colors.primary} />
          </Pressable>
        </View>
      ) : null}

      <View style={styles.sectionHeading}>
        <View>
          <Text style={styles.sectionTitle}>今日计划</Text>
          <Text style={styles.sectionHint}>完成任务，或在对应任务下拍照记错</Text>
        </View>
        <Pressable onPress={() => openEditor()} style={styles.textButton}>
          <Ionicons name="add-circle-outline" size={17} color={colors.primary} />
          <Text style={styles.textButtonLabel}>添加</Text>
        </Pressable>
      </View>

      <View style={styles.taskList}>
        {todayTasks.map((task) => (
          <StudyTaskCard
            key={task.id}
            task={task}
            onToggle={async () => {
              try {
                await toggleTask(task.id);
                setMessage(task.completed ? '任务已恢复为待完成。' : `已完成「${task.title}」。`);
              } catch (error) {
                setMessage(error instanceof Error ? error.message : '任务状态同步失败。');
              }
            }}
            onEdit={() => openEditor(task)}
            onRecordMistake={() => setMistakeTask(task)}
          />
        ))}
        {!todayTasks.length ? (
          <View style={styles.emptyState}>
            <Ionicons name="calendar-outline" size={34} color={colors.primary} />
            <Text style={styles.emptyTitle}>今天还没有学习计划</Text>
            <Text style={styles.emptyText}>手动添加任务，或到规划页让 Agent 安排整月计划。</Text>
            <Pressable onPress={() => openEditor()} style={styles.emptyButton}>
              <Text style={styles.emptyButtonText}>安排第一项任务</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      <View style={styles.tipCard}>
        <View style={styles.tipIcon}>
          <Ionicons name="camera-outline" size={21} color="#805D20" />
        </View>
        <View style={styles.tipCopy}>
          <Text style={styles.tipTitle}>错题会进入下一次规划</Text>
          <Text style={styles.tipText}>在任务下点击“记错题”保存照片，Agent 会结合错题安排后续回顾。</Text>
        </View>
      </View>

      {editorVisible ? (
        <TaskEditorModal
          visible
          date={today}
          task={editingTask}
          onClose={() => setEditorVisible(false)}
          onSaved={setMessage}
        />
      ) : null}
      {mistakeTask ? (
        <QuestionFormModal
          visible
          task={mistakeTask}
          onClose={() => setMistakeTask(null)}
          onSaved={setMessage}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  addButton: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  pressed: { opacity: 0.7 },
  hero: { borderRadius: 24, padding: 22, backgroundColor: colors.primaryDark, gap: 17 },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  heroLabel: { color: '#D8E6DC', fontSize: 13, fontWeight: '600' },
  heroCount: { marginTop: 5, color: colors.white, fontSize: 36, lineHeight: 44, fontWeight: '800' },
  heroTotal: { color: '#B9CCBF', fontSize: 16, fontWeight: '500' },
  progressBadge: { minWidth: 68, alignItems: 'flex-end', paddingHorizontal: 12, paddingVertical: 9, borderRadius: 16, backgroundColor: '#3A5C47' },
  progressPercent: { color: '#F3C668', fontSize: 21, lineHeight: 25, fontWeight: '800' },
  progressLabel: { marginTop: 1, color: '#D8E6DC', fontSize: 10 },
  progressTrack: { height: 8, overflow: 'hidden', borderRadius: 6, backgroundColor: '#456552' },
  progressFill: { height: '100%', borderRadius: 6, backgroundColor: '#F3C668' },
  heroStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  heroStat: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroStatText: { color: '#D8E6DC', fontSize: 11 },
  message: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 13, borderRadius: 14, backgroundColor: colors.primaryLight },
  messageText: { flex: 1, color: colors.primaryDark, fontSize: 12, lineHeight: 18 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: -7 },
  sectionTitle: { color: colors.text, fontSize: 20, fontWeight: '800' },
  sectionHint: { marginTop: 4, color: colors.muted, fontSize: 11 },
  textButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10 },
  textButtonLabel: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  taskList: { gap: 12 },
  emptyState: { alignItems: 'center', padding: 30, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, gap: 9 },
  emptyTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  emptyText: { maxWidth: 300, color: colors.muted, fontSize: 12, lineHeight: 19, textAlign: 'center' },
  emptyButton: { minHeight: 44, justifyContent: 'center', marginTop: 5, paddingHorizontal: 18, borderRadius: 12, backgroundColor: colors.primary },
  emptyButtonText: { color: colors.white, fontSize: 12, fontWeight: '700' },
  tipCard: { flexDirection: 'row', gap: 12, padding: 16, borderRadius: 18, backgroundColor: colors.accentLight },
  tipIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FBE5B5' },
  tipCopy: { flex: 1, gap: 3 },
  tipTitle: { color: '#76571F', fontSize: 13, fontWeight: '800' },
  tipText: { color: '#8D7040', fontSize: 12, lineHeight: 18 },
});
