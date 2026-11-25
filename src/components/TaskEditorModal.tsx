import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors } from '../constants/theme';
import { useStudyStore } from '../store/useStudyStore';
import { Subject, Task } from '../types';
import { fullDateLabel } from '../utils/date';

const subjects: Subject[] = ['语文', '数学', '英语', '其他'];

type TaskEditorModalProps = {
  visible: boolean;
  date: string;
  task?: Task | null;
  onClose: () => void;
  onSaved: (message: string) => void;
};

export function TaskEditorModal({ visible, date, task, onClose, onSaved }: TaskEditorModalProps) {
  const { addTask, updateTask, deleteTask } = useStudyStore();
  const [title, setTitle] = useState(task?.title ?? '');
  const [detail, setDetail] = useState(task?.detail ?? '');
  const [subject, setSubject] = useState<Subject>(task?.subject ?? '数学');
  const [minutes, setMinutes] = useState(String(task?.estimatedMinutes ?? 20));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    if (!title.trim() || saving) return;
    setSaving(true);
    setError('');
    const input = {
      title: title.trim(),
      detail: detail.trim(),
      subject,
      date: task?.date ?? date,
      estimatedMinutes: Math.max(1, Number(minutes) || 20),
      source: task?.source ?? ('manual' as const),
      relatedQuestionIds: task?.relatedQuestionIds,
    };
    try {
      if (task) await updateTask(task.id, input);
      else await addTask(input);
      onSaved(task ? '学习任务已更新。' : `已加入 ${fullDateLabel(input.date)} 的计划。`);
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : '保存失败，请稍后重试。');
    } finally {
      setSaving(false);
    }
  };

  const remove = () => {
    if (!task || saving) return;
    const confirmDelete = async () => {
      setSaving(true);
      setError('');
      try {
        await deleteTask(task.id);
        onSaved('学习任务已删除。');
        onClose();
      } catch (deleteError) {
        setError(deleteError instanceof Error ? deleteError.message : '删除失败，请稍后重试。');
      } finally {
        setSaving(false);
      }
    };
    if (Platform.OS === 'web') {
      if (window.confirm(`删除“${task.title}”？`)) void confirmDelete();
      return;
    }
    Alert.alert('删除学习任务？', task.title, [
      { text: '取消', style: 'cancel' },
      { text: '删除', style: 'destructive', onPress: () => void confirmDelete() },
    ]);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modal}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <View style={styles.header}>
              <View>
                <Text style={styles.eyebrow}>{fullDateLabel(task?.date ?? date)}</Text>
                <Text style={styles.title}>{task ? '编辑学习任务' : '安排学习任务'}</Text>
              </View>
              <Pressable accessibilityLabel="关闭任务编辑" disabled={saving} onPress={onClose} style={styles.close}>
                <Ionicons name="close" size={22} color={colors.text} />
              </Pressable>
            </View>

            <Text style={styles.label}>任务名称</Text>
            <TextInput accessibilityLabel="任务名称" value={title} onChangeText={setTitle} placeholder="例如：完成实验班数学第 4–6 页" placeholderTextColor="#98A29B" style={styles.input} />
            <Text style={styles.label}>具体要求</Text>
            <TextInput accessibilityLabel="具体要求" value={detail} onChangeText={setDetail} placeholder="补充完成范围、注意事项或检查标准" placeholderTextColor="#98A29B" multiline style={[styles.input, styles.textarea]} />
            <Text style={styles.label}>科目</Text>
            <View style={styles.subjectRow}>
              {subjects.map((item) => (
                <Pressable key={item} onPress={() => setSubject(item)} style={[styles.subject, subject === item && styles.subjectActive]}>
                  <Text style={[styles.subjectText, subject === item && styles.subjectTextActive]}>{item}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.label}>预计用时（分钟）</Text>
            <TextInput accessibilityLabel="预计用时" value={minutes} onChangeText={setMinutes} keyboardType="number-pad" style={styles.input} />
            {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
            <Pressable accessibilityRole="button" accessibilityLabel="保存学习任务" disabled={!title.trim() || saving} onPress={() => void save()} style={[styles.save, (!title.trim() || saving) && styles.disabled]}>
              <Ionicons name="checkmark" size={19} color={colors.white} />
              <Text style={styles.saveText}>{saving ? '正在保存…' : '保存到学习计划'}</Text>
            </Pressable>
            {task ? (
              <Pressable accessibilityRole="button" disabled={saving} onPress={remove} style={styles.delete}>
                <Ionicons name="trash-outline" size={17} color={colors.danger} />
                <Text style={styles.deleteText}>删除这个任务</Text>
              </Pressable>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(25, 38, 30, 0.45)' },
  modal: { width: '100%', maxWidth: 640, maxHeight: '92%', alignSelf: 'center', borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: colors.background },
  content: { padding: 22, paddingBottom: 30, gap: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  eyebrow: { color: colors.primary, fontSize: 11, fontWeight: '700' },
  title: { marginTop: 4, color: colors.text, fontSize: 24, fontWeight: '800' },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: colors.card },
  label: { color: colors.text, fontSize: 12, fontWeight: '700' },
  input: { minHeight: 46, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, color: colors.text, fontSize: 14 },
  textarea: { minHeight: 80, textAlignVertical: 'top' },
  subjectRow: { flexDirection: 'row', gap: 8 },
  subject: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 11, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  subjectActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  subjectText: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  subjectTextActive: { color: colors.primaryDark },
  error: { color: colors.danger, fontSize: 12, lineHeight: 18 },
  save: { minHeight: 48, marginTop: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 13, backgroundColor: colors.primary },
  saveText: { color: colors.white, fontSize: 14, fontWeight: '800' },
  disabled: { opacity: 0.4 },
  delete: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, padding: 9 },
  deleteText: { color: colors.danger, fontSize: 12, fontWeight: '600' },
});
