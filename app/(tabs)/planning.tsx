import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AutoPlanModal } from '../../src/components/AutoPlanModal';
import { PageHeader } from '../../src/components/PageHeader';
import { QuestionFormModal } from '../../src/components/QuestionFormModal';
import { Screen } from '../../src/components/Screen';
import { StudyTaskCard } from '../../src/components/StudyTaskCard';
import { TaskEditorModal } from '../../src/components/TaskEditorModal';
import { colors, shadow } from '../../src/constants/theme';
import { useStudyStore } from '../../src/store/useStudyStore';
import { Task } from '../../src/types';
import {
  calendarCells,
  fullDateLabel,
  monthLabel,
  shiftMonth,
  toDateKey,
  toMonthKey,
} from '../../src/utils/date';

const weekdays = ['日', '一', '二', '三', '四', '五', '六'];

export default function PlanningScreen() {
  const { tasks, toggleTask } = useStudyStore();
  const today = toDateKey(new Date());
  const [month, setMonth] = useState(toMonthKey(new Date()));
  const [selectedDate, setSelectedDate] = useState(today);
  const [agentVisible, setAgentVisible] = useState(false);
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [mistakeTask, setMistakeTask] = useState<Task | null>(null);
  const [message, setMessage] = useState('');
  const cells = useMemo(() => calendarCells(month), [month]);
  const monthTasks = useMemo(() => tasks.filter((task) => task.date.startsWith(month)), [tasks, month]);
  const selectedTasks = useMemo(
    () => tasks.filter((task) => task.date === selectedDate).sort((a, b) => Number(a.completed) - Number(b.completed)),
    [tasks, selectedDate],
  );
  const completed = monthTasks.filter((task) => task.completed).length;
  const reviewCount = monthTasks.filter((task) => task.source === 'review').length;
  const totalMinutes = monthTasks.reduce((total, task) => total + task.estimatedMinutes, 0);

  const openEditor = (task?: Task) => {
    setEditingTask(task ?? null);
    setEditorVisible(true);
  };

  const goToToday = () => {
    setMonth(toMonthKey(new Date()));
    setSelectedDate(today);
  };

  return (
    <Screen>
      <PageHeader
        eyebrow="MONTHLY LEARNING PLAN"
        title="月度学习规划"
        subtitle="在日历中安排每天任务，今日页面自动同步。"
        action={
          <Pressable accessibilityRole="button" accessibilityLabel="打开 Agent 智能规划" onPress={() => setAgentVisible(true)} style={({ pressed }) => [styles.agentButton, pressed && styles.pressed]}>
            <Ionicons name="sparkles" size={17} color={colors.white} />
            <Text style={styles.agentButtonText}>Agent</Text>
          </Pressable>
        }
      />

      <View style={styles.overview}>
        <View style={styles.overviewItem}>
          <Text style={styles.overviewNumber}>{completed}/{monthTasks.length}</Text>
          <Text style={styles.overviewLabel}>本月完成</Text>
        </View>
        <View style={styles.overviewItem}>
          <Text style={styles.overviewNumber}>{reviewCount}</Text>
          <Text style={styles.overviewLabel}>错题回顾</Text>
        </View>
        <View style={styles.overviewItem}>
          <Text style={styles.overviewNumber}>{Math.round(totalMinutes / 60)}h</Text>
          <Text style={styles.overviewLabel}>预计学习</Text>
        </View>
      </View>

      {message ? (
        <View style={styles.message}>
          <Ionicons name="checkmark-circle" size={19} color={colors.primary} />
          <Text style={styles.messageText}>{message}</Text>
          <Pressable accessibilityLabel="关闭提示" onPress={() => setMessage('')}><Ionicons name="close" size={18} color={colors.primary} /></Pressable>
        </View>
      ) : null}

      <View style={styles.calendarCard}>
        <View style={styles.monthHeader}>
          <Pressable accessibilityLabel="上个月" onPress={() => setMonth(shiftMonth(month, -1))} style={styles.monthButton}>
            <Ionicons name="chevron-back" size={20} color={colors.text} />
          </Pressable>
          <Pressable onPress={goToToday}>
            <Text style={styles.monthTitle}>{monthLabel(month)}</Text>
            <Text style={styles.monthHint}>点击回到今天</Text>
          </Pressable>
          <Pressable accessibilityLabel="下个月" onPress={() => setMonth(shiftMonth(month, 1))} style={styles.monthButton}>
            <Ionicons name="chevron-forward" size={20} color={colors.text} />
          </Pressable>
        </View>
        <View style={styles.weekRow}>
          {weekdays.map((day) => <Text key={day} style={styles.weekday}>{day}</Text>)}
        </View>
        <View style={styles.calendarGrid}>
          {cells.map((cell, index) => {
            if (!cell) return <View key={`blank-${index}`} style={styles.dayCell} />;
            const dayTasks = tasks.filter((task) => task.date === cell.key);
            const selected = selectedDate === cell.key;
            const isToday = today === cell.key;
            return (
              <Pressable
                key={cell.key}
                accessibilityRole="button"
                accessibilityLabel={`${fullDateLabel(cell.key)}，${dayTasks.length} 项任务`}
                onPress={() => setSelectedDate(cell.key)}
                style={[styles.dayCell, selected && styles.dayCellSelected]}
              >
                <Text style={[styles.dayNumber, isToday && styles.todayNumber, selected && styles.dayNumberSelected]}>{cell.day}</Text>
                <View style={styles.dayMeta}>
                  {dayTasks.length ? (
                    <Text style={[styles.dayTaskCount, selected && styles.dayTaskCountSelected]}>{dayTasks.length}项</Text>
                  ) : <View style={styles.noTaskDot} />}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.selectedHeader}>
        <View style={styles.selectedCopy}>
          <Text style={styles.selectedTitle}>{fullDateLabel(selectedDate)}</Text>
          <Text style={styles.selectedHint}>{selectedTasks.length ? `${selectedTasks.length} 项安排 · 与今日页面实时联动` : '这一天还没有安排'}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="添加所选日期任务" onPress={() => openEditor()} style={styles.addDayButton}>
          <Ionicons name="add" size={20} color={colors.primary} />
          <Text style={styles.addDayText}>安排</Text>
        </Pressable>
      </View>

      <View style={styles.taskList}>
        {selectedTasks.map((task) => (
          <StudyTaskCard
            key={task.id}
            task={task}
            onToggle={async () => {
              try {
                await toggleTask(task.id);
              } catch (error) {
                setMessage(error instanceof Error ? error.message : '任务状态同步失败。');
              }
            }}
            onEdit={() => openEditor(task)}
            onRecordMistake={() => setMistakeTask(task)}
          />
        ))}
        {!selectedTasks.length ? (
          <Pressable onPress={() => openEditor()} style={styles.emptyDay}>
            <Ionicons name="add-circle-outline" size={25} color={colors.primary} />
            <Text style={styles.emptyDayText}>为这一天添加学习任务</Text>
          </Pressable>
        ) : null}
      </View>

      <Pressable accessibilityRole="button" onPress={() => setAgentVisible(true)} style={styles.agentEntry}>
        <View style={styles.agentEntryIcon}><Ionicons name="sparkles" size={22} color={colors.primary} /></View>
        <View style={styles.agentEntryCopy}>
          <Text style={styles.agentEntryTitle}>让 Agent 一次规划整月</Text>
          <Text style={styles.agentEntryText}>输入目标、练习章节与题量，自动分配每日任务和错题复习。</Text>
        </View>
        <Ionicons name="arrow-forward" size={19} color={colors.primary} />
      </Pressable>

      {agentVisible ? (
        <AutoPlanModal
          visible
          month={month}
          onClose={() => setAgentVisible(false)}
          onApplied={(text, firstDate) => {
            setMessage(text);
            if (firstDate) setSelectedDate(firstDate);
          }}
        />
      ) : null}
      {editorVisible ? (
        <TaskEditorModal visible date={selectedDate} task={editingTask} onClose={() => setEditorVisible(false)} onSaved={setMessage} />
      ) : null}
      {mistakeTask ? (
        <QuestionFormModal visible task={mistakeTask} onClose={() => setMistakeTask(null)} onSaved={setMessage} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  agentButton: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44, paddingHorizontal: 13, borderRadius: 14, backgroundColor: colors.primary },
  agentButtonText: { color: colors.white, fontSize: 12, fontWeight: '800' },
  pressed: { opacity: 0.7 },
  overview: { flexDirection: 'row', paddingVertical: 15, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  overviewItem: { flex: 1, alignItems: 'center', gap: 3 },
  overviewNumber: { color: colors.text, fontSize: 21, fontWeight: '800' },
  overviewLabel: { color: colors.muted, fontSize: 10 },
  message: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 13, borderRadius: 14, backgroundColor: colors.primaryLight },
  messageText: { flex: 1, color: colors.primaryDark, fontSize: 12, lineHeight: 18 },
  calendarCard: { padding: 14, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, ...shadow },
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 13 },
  monthButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.background },
  monthTitle: { color: colors.text, fontSize: 17, fontWeight: '800', textAlign: 'center' },
  monthHint: { marginTop: 2, color: colors.muted, fontSize: 9, textAlign: 'center' },
  weekRow: { flexDirection: 'row', marginBottom: 5 },
  weekday: { width: '14.2857%', color: colors.muted, fontSize: 11, fontWeight: '600', textAlign: 'center' },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 4 },
  dayCell: { width: '14.2857%', minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, paddingVertical: 5 },
  dayCellSelected: { backgroundColor: colors.primaryDark },
  dayNumber: { color: colors.text, fontSize: 13, fontWeight: '600' },
  todayNumber: { color: colors.primary, fontWeight: '900', textDecorationLine: 'underline' },
  dayNumberSelected: { color: colors.white },
  dayMeta: { height: 15, justifyContent: 'center' },
  dayTaskCount: { color: colors.primary, fontSize: 9, fontWeight: '700' },
  dayTaskCountSelected: { color: '#F3C668' },
  noTaskDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: colors.border },
  selectedHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: -8 },
  selectedCopy: { flex: 1 },
  selectedTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
  selectedHint: { marginTop: 4, color: colors.muted, fontSize: 10 },
  addDayButton: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 11, paddingVertical: 9, borderRadius: 11, backgroundColor: colors.primaryLight },
  addDayText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  taskList: { gap: 12 },
  emptyDay: { minHeight: 90, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 17, borderWidth: 1, borderStyle: 'dashed', borderColor: '#A9BBAE', backgroundColor: colors.primaryLight },
  emptyDayText: { color: colors.primaryDark, fontSize: 12, fontWeight: '700' },
  agentEntry: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 18, backgroundColor: colors.primaryLight },
  agentEntryIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: colors.card },
  agentEntryCopy: { flex: 1, gap: 4 },
  agentEntryTitle: { color: colors.primaryDark, fontSize: 13, fontWeight: '800' },
  agentEntryText: { color: colors.primary, fontSize: 11, lineHeight: 17 },
});
