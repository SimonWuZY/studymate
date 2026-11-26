import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, shadow } from '../constants/theme';
import { Task } from '../types';
import { SubjectBadge } from './SubjectBadge';

const sourceLabels = {
  manual: '手动安排',
  agent: 'Agent 规划',
  review: '错题回顾',
};

type StudyTaskCardProps = {
  task: Task;
  onToggle: () => void;
  onEdit: () => void;
  onRecordMistake?: () => void;
};

export function StudyTaskCard({ task, onToggle, onEdit, onRecordMistake }: StudyTaskCardProps) {
  return (
    <View style={[styles.card, task.completed && styles.completedCard]}>
      <View style={styles.metaRow}>
        <SubjectBadge subject={task.subject} />
        <Text style={styles.source}>{sourceLabels[task.source]}</Text>
        <Text style={styles.minutes}>{task.estimatedMinutes} 分钟</Text>
      </View>
      <Text style={[styles.title, task.completed && styles.completedText]}>{task.title}</Text>
      {task.detail ? <Text style={styles.detail}>{task.detail}</Text> : null}
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={task.completed ? `恢复任务：${task.title}` : `完成任务：${task.title}`}
          onPress={onToggle}
          style={({ pressed }) => [
            styles.completeButton,
            task.completed && styles.reopenButton,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons
            name={task.completed ? 'refresh-outline' : 'checkmark'}
            size={17}
            color={task.completed ? colors.muted : colors.white}
          />
          <Text style={[styles.completeText, task.completed && styles.reopenText]}>
            {task.completed ? '已完成' : '标记完成'}
          </Text>
        </Pressable>
        <View style={styles.secondaryActions}>
          {onRecordMistake ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`为${task.title}拍照记录错题`}
              onPress={onRecordMistake}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            >
              <Ionicons name="camera-outline" size={19} color={colors.primary} />
              <Text style={styles.iconButtonText}>记错题</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`编辑任务：${task.title}`}
            onPress={onEdit}
            style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}
          >
            <Ionicons name="create-outline" size={19} color={colors.muted} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    ...shadow,
  },
  completedCard: {
    backgroundColor: '#F8FAF7',
    shadowOpacity: 0,
    elevation: 0,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  source: {
    flex: 1,
    color: colors.muted,
    fontSize: 11,
  },
  minutes: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  title: {
    marginTop: 11,
    color: colors.text,
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '800',
  },
  completedText: {
    color: colors.muted,
    textDecorationLine: 'line-through',
  },
  detail: {
    marginTop: 5,
    color: colors.muted,
    fontSize: 12,
    lineHeight: 19,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  completeButton: {
    minHeight: 44,
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colors.primary,
  },
  reopenButton: {
    backgroundColor: colors.background,
  },
  completeText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  reopenText: {
    color: colors.muted,
  },
  secondaryActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: colors.primaryLight,
  },
  iconButtonText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  editButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: colors.background,
  },
  pressed: {
    opacity: 0.65,
  },
});
