import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors } from '../constants/theme';
import { generateAutoPlan } from '../services/planner';
import { useStudyStore } from '../store/useStudyStore';
import { GeneratedPlan, Subject } from '../types';
import { monthLabel, shortDateLabel } from '../utils/date';

const subjects: Subject[] = ['语文', '数学', '英语', '其他'];

type AutoPlanModalProps = {
  visible: boolean;
  month: string;
  onClose: () => void;
  onApplied: (message: string, firstDate?: string) => void;
};

export function AutoPlanModal({ visible, month, onClose, onApplied }: AutoPlanModalProps) {
  const { questions, addGeneratedTasks } = useStudyStore();
  const [goal, setGoal] = useState('本月完成练习并及时巩固错题');
  const [materialName, setMaterialName] = useState('实验班数学');
  const [subject, setSubject] = useState<Subject>('数学');
  const [totalUnits, setTotalUnits] = useState('30');
  const [unitLabel, setUnitLabel] = useState('页');
  const [chaptersText, setChaptersText] = useState('A 章节：10页\nB 章节：10页\nC 章节：10页');
  const [dailyLimit, setDailyLimit] = useState('3');
  const [includeWeekends, setIncludeWeekends] = useState(true);
  const [preview, setPreview] = useState<GeneratedPlan | null>(null);
  const [error, setError] = useState('');
  const [applying, setApplying] = useState(false);

  const groupedPreview = useMemo(() => {
    if (!preview) return [];
    const groups = new Map<string, GeneratedPlan['tasks']>();
    preview.tasks.forEach((task) => groups.set(task.date, [...(groups.get(task.date) ?? []), task]));
    return Array.from(groups.entries());
  }, [preview]);

  const generate = () => {
    try {
      setError('');
      setPreview(
        generateAutoPlan(
          {
            month,
            goal,
            materialName,
            subject,
            totalUnits: Number(totalUnits),
            unitLabel,
            chaptersText,
            dailyLimit: Number(dailyLimit),
            includeWeekends,
          },
          questions,
        ),
      );
    } catch (generationError) {
      setPreview(null);
      setError(generationError instanceof Error ? generationError.message : '暂时无法生成规划。');
    }
  };

  const apply = async () => {
    if (!preview || applying) return;
    setApplying(true);
    setError('');
    try {
      const added = await addGeneratedTasks(preview.tasks);
      const firstDate = preview.tasks[0]?.date;
      const warning = preview.unscheduledUnits
        ? `另有 ${preview.unscheduledUnits} ${unitLabel || '页'}未能排入，请调整每日上限后重新生成。`
        : '';
      onApplied(
        added
          ? `已新增 ${added} 项计划，其中 ${preview.reviewTaskCount} 项为错题回顾。${warning}`
          : '没有新增任务，相同内容的规划已经存在。',
        firstDate,
      );
      onClose();
    } catch (applyError) {
      setError(applyError instanceof Error ? applyError.message : '规划保存失败，请稍后重试。');
    } finally {
      setApplying(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modal}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <View style={styles.header}>
              <View style={styles.headerCopy}>
                <Text style={styles.eyebrow}>LOCAL PLANNING AGENT</Text>
                <Text style={styles.title}>{preview ? '确认智能规划' : `${monthLabel(month)}智能规划`}</Text>
                <Text style={styles.subtitle}>
                  {preview ? '检查每日任务与错题回顾，确认后加入月历。' : '本地规则 Agent 自动分配任务，无需联网。'}
                </Text>
              </View>
              <Pressable accessibilityLabel="关闭智能规划" onPress={onClose} style={styles.close}>
                <Ionicons name="close" size={22} color={colors.text} />
              </Pressable>
            </View>

            {!preview ? (
              <>
                <View style={styles.agentNote}>
                  <Ionicons name="sparkles" size={20} color={colors.primary} />
                  <Text style={styles.agentNoteText}>会按章节顺序和每日上限分配练习，并为所有待掌握错题安排第 1、3、7 天回顾。</Text>
                </View>
                <Text style={styles.label}>本月目标</Text>
                <TextInput accessibilityLabel="本月目标" value={goal} onChangeText={setGoal} multiline style={[styles.input, styles.textarea]} />
                <Text style={styles.label}>练习资料</Text>
                <TextInput accessibilityLabel="练习资料" value={materialName} onChangeText={setMaterialName} placeholder="例如：实验班数学" style={styles.input} />
                <Text style={styles.label}>科目</Text>
                <View style={styles.subjectRow}>
                  {subjects.map((item) => (
                    <Pressable key={item} onPress={() => setSubject(item)} style={[styles.subject, subject === item && styles.subjectActive]}>
                      <Text style={[styles.subjectText, subject === item && styles.subjectTextActive]}>{item}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={styles.numberRow}>
                  <View style={styles.numberField}>
                    <Text style={styles.label}>总任务量</Text>
                    <TextInput accessibilityLabel="总任务量" value={totalUnits} onChangeText={setTotalUnits} keyboardType="number-pad" style={styles.input} />
                  </View>
                  <View style={styles.unitField}>
                    <Text style={styles.label}>单位</Text>
                    <TextInput accessibilityLabel="任务单位" value={unitLabel} onChangeText={setUnitLabel} style={styles.input} />
                  </View>
                  <View style={styles.numberField}>
                    <Text style={styles.label}>每日上限</Text>
                    <TextInput accessibilityLabel="每日任务上限" value={dailyLimit} onChangeText={setDailyLimit} keyboardType="number-pad" style={styles.input} />
                  </View>
                </View>
                <Text style={styles.label}>章节与实际题量</Text>
                <TextInput
                  accessibilityLabel="章节与实际题量"
                  value={chaptersText}
                  onChangeText={setChaptersText}
                  multiline
                  style={[styles.input, styles.chapterInput]}
                />
                <Text style={styles.hint}>每行一章，写成“章节名：10页”。只写章节名时，会自动均分总任务量。</Text>
                <Pressable onPress={() => setIncludeWeekends((value) => !value)} style={styles.toggleRow}>
                  <View>
                    <Text style={styles.toggleTitle}>周末也安排学习</Text>
                    <Text style={styles.hint}>关闭后仅在工作日分配练习</Text>
                  </View>
                  <View style={[styles.toggle, includeWeekends && styles.toggleActive]}>
                    <View style={[styles.toggleDot, includeWeekends && styles.toggleDotActive]} />
                  </View>
                </Pressable>
                {error ? <Text style={styles.error}>{error}</Text> : null}
                <Pressable accessibilityRole="button" accessibilityLabel="生成规划预览" onPress={generate} style={styles.primaryButton}>
                  <Ionicons name="sparkles" size={18} color={colors.white} />
                  <Text style={styles.primaryText}>生成规划预览</Text>
                </Pressable>
              </>
            ) : (
              <>
                <View style={styles.previewSummary}>
                  <View style={styles.summaryItem}>
                    <Text style={styles.summaryNumber}>{preview.tasks.length - preview.reviewTaskCount}</Text>
                    <Text style={styles.summaryLabel}>练习任务</Text>
                  </View>
                  <View style={styles.summaryItem}>
                    <Text style={styles.summaryNumber}>{preview.reviewTaskCount}</Text>
                    <Text style={styles.summaryLabel}>错题回顾</Text>
                  </View>
                  <View style={styles.summaryItem}>
                    <Text style={[styles.summaryNumber, preview.unscheduledUnits > 0 && styles.warningNumber]}>{preview.unscheduledUnits}</Text>
                    <Text style={styles.summaryLabel}>未排入{unitLabel || '页'}</Text>
                  </View>
                </View>
                {preview.unscheduledUnits ? (
                  <View style={styles.warning}>
                    <Ionicons name="warning-outline" size={19} color="#9A681C" />
                    <Text style={styles.warningText}>当前可学习日期不足。可提高每日上限、包含周末，或选择未来月份。</Text>
                  </View>
                ) : null}
                <View style={styles.previewList}>
                  {groupedPreview.map(([date, tasks]) => (
                    <View key={date} style={styles.previewDay}>
                      <Text style={styles.previewDate}>{shortDateLabel(date)} · {tasks.length} 项</Text>
                      {tasks.map((task) => (
                        <View key={task.id} style={styles.previewTask}>
                          <Ionicons name={task.source === 'review' ? 'refresh-outline' : 'book-outline'} size={15} color={task.source === 'review' ? '#9A681C' : colors.primary} />
                          <View style={styles.previewTaskCopy}>
                            <Text style={styles.previewTaskTitle}>{task.title}</Text>
                            <Text style={styles.previewTaskDetail}>{task.detail}</Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  ))}
                </View>
                {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
                <Pressable accessibilityRole="button" accessibilityLabel="确认加入月度规划" disabled={applying} onPress={() => void apply()} style={[styles.primaryButton, applying && styles.disabled]}>
                  <Ionicons name="calendar" size={18} color={colors.white} />
                  <Text style={styles.primaryText}>{applying ? '正在写入月度规划…' : '确认加入月度规划'}</Text>
                </Pressable>
                <Pressable disabled={applying} onPress={() => setPreview(null)} style={styles.backButton}>
                  <Text style={styles.backText}>返回修改任务量</Text>
                </Pressable>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(25, 38, 30, 0.45)' },
  modal: { width: '100%', maxWidth: 640, maxHeight: '95%', alignSelf: 'center', borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: colors.background },
  content: { padding: 22, paddingBottom: 30, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  headerCopy: { flex: 1, gap: 4 },
  eyebrow: { color: colors.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1.1 },
  title: { color: colors.text, fontSize: 24, fontWeight: '800' },
  subtitle: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: colors.card },
  agentNote: { flexDirection: 'row', gap: 10, padding: 13, borderRadius: 14, backgroundColor: colors.primaryLight },
  agentNoteText: { flex: 1, color: colors.primaryDark, fontSize: 12, lineHeight: 18 },
  label: { color: colors.text, fontSize: 12, fontWeight: '700' },
  input: { minHeight: 45, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, color: colors.text, fontSize: 14 },
  textarea: { minHeight: 65, textAlignVertical: 'top' },
  chapterInput: { minHeight: 100, textAlignVertical: 'top', lineHeight: 23 },
  subjectRow: { flexDirection: 'row', gap: 8 },
  subject: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 11, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  subjectActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  subjectText: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  subjectTextActive: { color: colors.primaryDark },
  numberRow: { flexDirection: 'row', gap: 9 },
  numberField: { flex: 1, gap: 8 },
  unitField: { width: 62, gap: 8 },
  hint: { color: colors.muted, fontSize: 10, lineHeight: 16 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  toggleTitle: { color: colors.text, fontSize: 12, fontWeight: '700', marginBottom: 3 },
  toggle: { width: 45, height: 26, padding: 3, borderRadius: 15, backgroundColor: '#D8DED8' },
  toggleActive: { backgroundColor: colors.primary },
  toggleDot: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.white },
  toggleDotActive: { transform: [{ translateX: 19 }] },
  error: { color: colors.danger, fontSize: 12, lineHeight: 18 },
  primaryButton: { minHeight: 48, marginTop: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 13, backgroundColor: colors.primary },
  primaryText: { color: colors.white, fontSize: 14, fontWeight: '800' },
  disabled: { opacity: 0.55 },
  previewSummary: { flexDirection: 'row', paddingVertical: 15, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  summaryItem: { flex: 1, alignItems: 'center', gap: 3 },
  summaryNumber: { color: colors.text, fontSize: 23, fontWeight: '800' },
  summaryLabel: { color: colors.muted, fontSize: 10 },
  warningNumber: { color: colors.danger },
  warning: { flexDirection: 'row', gap: 9, padding: 12, borderRadius: 13, backgroundColor: colors.accentLight },
  warningText: { flex: 1, color: '#805D20', fontSize: 11, lineHeight: 17 },
  previewList: { gap: 10 },
  previewDay: { padding: 13, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, gap: 10 },
  previewDate: { color: colors.text, fontSize: 13, fontWeight: '800' },
  previewTask: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  previewTaskCopy: { flex: 1, gap: 2 },
  previewTaskTitle: { color: colors.text, fontSize: 12, fontWeight: '700' },
  previewTaskDetail: { color: colors.muted, fontSize: 10, lineHeight: 16 },
  backButton: { alignSelf: 'center', padding: 9 },
  backText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
});
