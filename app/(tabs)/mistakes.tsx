import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Alert, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PageHeader } from '../../src/components/PageHeader';
import { QuestionFormModal } from '../../src/components/QuestionFormModal';
import { Screen } from '../../src/components/Screen';
import { SubjectBadge } from '../../src/components/SubjectBadge';
import { colors, shadow } from '../../src/constants/theme';
import { generateSimilarQuestions } from '../../src/services/similarQuestions';
import { useStudyStore } from '../../src/store/useStudyStore';
import { Question, SimilarQuestion, Subject } from '../../src/types';
import { shortDateLabel, toDateKey } from '../../src/utils/date';

const subjects: ('全部' | Subject)[] = ['全部', '语文', '数学', '英语', '其他'];
type StatusFilter = '待复习' | '已掌握' | '全部';

export default function MistakesScreen() {
  const { questions, tasks, toggleQuestion } = useStudyStore();
  const [subject, setSubject] = useState<'全部' | Subject>('全部');
  const [status, setStatus] = useState<StatusFilter>('待复习');
  const [modalVisible, setModalVisible] = useState(false);
  const [message, setMessage] = useState('');
  const [loadingId, setLoadingId] = useState<string>();
  const [similarResults, setSimilarResults] = useState<Record<string, SimilarQuestion[]>>({});
  const today = toDateKey(new Date());
  const pending = questions.filter((question) => !question.mastered);
  const dueToday = pending.filter((question) => question.nextReviewDate && question.nextReviewDate <= today).length;
  const visibleQuestions = useMemo(
    () =>
      questions.filter(
        (question) =>
          (subject === '全部' || question.subject === subject) &&
          (status === '全部' || (status === '已掌握') === question.mastered),
      ),
    [questions, subject, status],
  );

  const findSimilar = async (question: Question) => {
    setLoadingId(question.id);
    setMessage('');
    try {
      const results = await generateSimilarQuestions(question);
      setSimilarResults((current) => ({ ...current, [question.id]: results }));
      setMessage(results.length ? `已为「${question.tag}」找到 ${results.length} 道相似题。` : '服务暂未返回相似题。');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '相似题服务暂时不可用。');
    } finally {
      setLoadingId(undefined);
    }
  };

  const removeQuestion = (question: Question) => {
    const confirmDelete = async () => {
      try {
        await useStudyStore.getState().deleteQuestion(question.id);
        setMessage('错题已删除，关联回顾任务也已解除。');
      } catch (error) {
        setMessage(error instanceof Error ? error.message : '错题删除失败。');
      }
    };
    if (Platform.OS === 'web') {
      if (window.confirm(`删除“${question.title}”？`)) void confirmDelete();
      return;
    }
    Alert.alert('删除这道错题？', question.title, [
      { text: '取消', style: 'cancel' },
      { text: '删除', style: 'destructive', onPress: () => void confirmDelete() },
    ]);
  };

  return (
    <Screen>
      <PageHeader
        eyebrow="MISTAKE REVIEW LOOP"
        title="错题与复习"
        subtitle="收集原题、追踪掌握状态，并联动后续学习规划。"
        action={
          <Pressable accessibilityRole="button" accessibilityLabel="拍照新增错题" onPress={() => setModalVisible(true)} style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}>
            <Ionicons name="camera" size={22} color={colors.white} />
          </Pressable>
        }
      />

      <View style={styles.summaryCard}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryNumber}>{pending.length}</Text>
          <Text style={styles.summaryLabel}>待掌握</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryNumber}>{dueToday}</Text>
          <Text style={styles.summaryLabel}>今日应复习</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryNumber}>{questions.length - pending.length}</Text>
          <Text style={styles.summaryLabel}>已掌握</Text>
        </View>
      </View>

      <View style={styles.agentNote}>
        <Ionicons name="calendar-outline" size={21} color={colors.primary} />
        <View style={styles.agentNoteCopy}>
          <Text style={styles.agentNoteTitle}>错题已接入 Agent 排期</Text>
          <Text style={styles.agentNoteText}>生成月度规划时，待掌握错题会按第 1、3、7 天节奏加入回顾任务。</Text>
        </View>
      </View>

      {message ? (
        <View style={styles.message}>
          <Ionicons name="information-circle-outline" size={19} color={colors.primary} />
          <Text style={styles.messageText}>{message}</Text>
          <Pressable accessibilityLabel="关闭提示" onPress={() => setMessage('')}><Ionicons name="close" size={18} color={colors.primary} /></Pressable>
        </View>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filters}
      >
        {subjects.map((item) => (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: subject === item }}
            onPress={() => setSubject(item)}
            style={({ pressed }) => [
              styles.filterChip,
              subject === item && styles.filterChipActive,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.filterText, subject === item && styles.filterTextActive]}>{item}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={styles.statusTabs}>
        {(['待复习', '已掌握', '全部'] as StatusFilter[]).map((item) => (
          <Pressable key={item} onPress={() => setStatus(item)} style={[styles.statusTab, status === item && styles.statusTabActive]}>
            <Text style={[styles.statusText, status === item && styles.statusTextActive]}>{item}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.questionList}>
        {visibleQuestions.map((question) => {
          const sourceTask = tasks.find((task) => task.id === question.sourceTaskId);
          return (
            <View key={question.id} style={[styles.questionCard, question.mastered && styles.masteredCard]}>
              {question.imageUri ? (
                <Image source={{ uri: question.imageUri }} style={styles.questionImage} resizeMode="cover" />
              ) : (
                <View style={styles.questionPlaceholder}>
                  <Ionicons name="document-text-outline" size={28} color={colors.primary} />
                  <Text style={styles.placeholderText}>文字错题</Text>
                </View>
              )}
              <View style={styles.questionBody}>
                <View style={styles.questionMeta}>
                  <SubjectBadge subject={question.subject} />
                  <Text style={styles.questionTag}>#{question.tag}</Text>
                  <Text style={styles.reviewCount}>复习 {question.reviewCount} 次</Text>
                </View>
                <Text style={styles.questionTitle}>{question.title}</Text>
                {question.note ? <Text style={styles.questionNote}>错因：{question.note}</Text> : null}
                {sourceTask ? <Text style={styles.sourceTask}>来源任务：{sourceTask.title}</Text> : null}
                {!question.mastered && question.nextReviewDate ? (
                  <View style={styles.reviewDateRow}>
                    <Ionicons name="time-outline" size={14} color={colors.primary} />
                    <Text style={styles.reviewDate}>建议 {shortDateLabel(question.nextReviewDate)} 回顾</Text>
                  </View>
                ) : null}
                <View style={styles.cardActions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={question.mastered ? `重新复习：${question.title}` : `标记已掌握：${question.title}`}
                    onPress={async () => {
                      try {
                        await toggleQuestion(question.id);
                        setMessage(question.mastered ? '已放回待复习，并更新建议复习日期。' : '已标记掌握，后续 Agent 不再为此题新增回顾。');
                      } catch (error) {
                        setMessage(error instanceof Error ? error.message : '错题状态同步失败。');
                      }
                    }}
                    style={({ pressed }) => [
                      styles.masterButton,
                      question.mastered && styles.reopenButton,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons name={question.mastered ? 'refresh-outline' : 'checkmark-circle-outline'} size={17} color={question.mastered ? colors.muted : colors.primary} />
                    <Text style={[styles.masterButtonText, question.mastered && styles.reopenText]}>{question.mastered ? '重新复习' : '标记掌握'}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={`生成${question.tag}相似题`} disabled={loadingId === question.id} onPress={() => findSimilar(question)} style={({ pressed }) => [styles.similarButton, pressed && styles.pressed]}>
                    <Ionicons name="git-branch-outline" size={16} color={colors.primaryDark} />
                    <Text style={styles.similarText}>{loadingId === question.id ? '生成中…' : '相似好题'}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={`删除错题：${question.title}`} onPress={() => removeQuestion(question)} style={({ pressed }) => [styles.deleteButton, pressed && styles.pressed]}>
                    <Ionicons name="trash-outline" size={18} color={colors.danger} />
                  </Pressable>
                </View>
                {similarResults[question.id]?.length ? (
                  <View style={styles.similarResults}>
                    <Text style={styles.similarResultsTitle}>相似题结果</Text>
                    {similarResults[question.id].map((item, index) => (
                      <Text key={`${question.id}-${index}`} style={styles.similarResult}>{index + 1}. {item.title}</Text>
                    ))}
                  </View>
                ) : null}
              </View>
            </View>
          );
        })}
        {!visibleQuestions.length ? (
          <View style={styles.emptyState}>
            <Ionicons name="bookmark-outline" size={34} color={colors.primary} />
            <Text style={styles.emptyTitle}>这个分类还没有错题</Text>
            <Text style={styles.emptyText}>可在这里拍照新增，也可以从今日任务中直接记录。</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.apiCard}>
        <Ionicons name="cloud-outline" size={22} color="#805D20" />
        <View style={styles.apiCopy}>
          <Text style={styles.apiTitle}>联网相似题接口已预留</Text>
          <Text style={styles.apiText}>配置服务端地址后，“相似好题”会返回联网检索或生成结果；当前不会伪造题目。</Text>
        </View>
      </View>

      {modalVisible ? (
        <QuestionFormModal visible onClose={() => setModalVisible(false)} onSaved={(text) => { setMessage(text); setStatus('待复习'); setSubject('全部'); }} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  addButton: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  pressed: { opacity: 0.7 },
  summaryCard: { flexDirection: 'row', alignItems: 'center', padding: 18, borderRadius: 20, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  summaryItem: { flex: 1, alignItems: 'center', gap: 3 },
  summaryNumber: { color: colors.text, fontSize: 25, fontWeight: '800' },
  summaryLabel: { color: colors.muted, fontSize: 11 },
  summaryDivider: { width: 1, height: 34, backgroundColor: colors.border },
  agentNote: { flexDirection: 'row', gap: 11, padding: 15, borderRadius: 17, backgroundColor: colors.primaryLight },
  agentNoteCopy: { flex: 1, gap: 4 },
  agentNoteTitle: { color: colors.primaryDark, fontSize: 13, fontWeight: '800' },
  agentNoteText: { color: colors.primary, fontSize: 11, lineHeight: 17 },
  message: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 13, borderRadius: 14, backgroundColor: colors.accentLight },
  messageText: { flex: 1, color: '#76571F', fontSize: 12, lineHeight: 18 },
  filterScroll: { marginHorizontal: -20, marginBottom: -10 },
  filters: { flexDirection: 'row', gap: 8, paddingHorizontal: 20 },
  filterChip: { minWidth: 58, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 15, borderRadius: 13, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  filterChipActive: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  filterText: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  filterTextActive: { color: colors.white },
  statusTabs: { flexDirection: 'row', padding: 4, borderRadius: 14, backgroundColor: '#E9EDE6', marginBottom: -8 },
  statusTab: { flex: 1, minHeight: 44, justifyContent: 'center', borderRadius: 11, alignItems: 'center' },
  statusTabActive: { backgroundColor: colors.card, ...shadow },
  statusText: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  statusTextActive: { color: colors.text, fontWeight: '800' },
  questionList: { gap: 13 },
  questionCard: { overflow: 'hidden', borderRadius: 20, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, ...shadow },
  masteredCard: { shadowOpacity: 0, elevation: 0 },
  questionImage: { width: '100%', height: 180, backgroundColor: colors.primaryLight },
  questionPlaceholder: { height: 80, alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: colors.primaryLight },
  placeholderText: { color: colors.primary, fontSize: 10 },
  questionBody: { padding: 16, gap: 10 },
  questionMeta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 7 },
  questionTag: { flex: 1, color: colors.muted, fontSize: 11 },
  reviewCount: { color: colors.muted, fontSize: 10 },
  questionTitle: { color: colors.text, fontSize: 15, lineHeight: 22, fontWeight: '700' },
  questionNote: { color: '#8D7040', fontSize: 11, lineHeight: 17 },
  sourceTask: { color: colors.muted, fontSize: 10, lineHeight: 16 },
  reviewDateRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  reviewDate: { color: colors.primary, fontSize: 11, fontWeight: '600' },
  cardActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingTop: 11, borderTopWidth: 1, borderTopColor: colors.border },
  masterButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 13, borderRadius: 12, backgroundColor: colors.primaryLight },
  reopenButton: { backgroundColor: colors.background },
  masterButtonText: { color: colors.primary, fontSize: 11, fontWeight: '700' },
  reopenText: { color: colors.muted },
  similarButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 13, borderRadius: 12, backgroundColor: colors.accentLight },
  similarText: { color: colors.primaryDark, fontSize: 11, fontWeight: '700' },
  deleteButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  similarResults: { gap: 6, padding: 11, borderRadius: 11, backgroundColor: colors.background },
  similarResultsTitle: { color: colors.text, fontSize: 11, fontWeight: '800' },
  similarResult: { color: colors.text, fontSize: 11, lineHeight: 18 },
  emptyState: { alignItems: 'center', paddingVertical: 34, gap: 8 },
  emptyTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  emptyText: { color: colors.muted, fontSize: 12, textAlign: 'center' },
  apiCard: { flexDirection: 'row', gap: 11, padding: 15, borderRadius: 17, backgroundColor: colors.accentLight },
  apiCopy: { flex: 1, gap: 4 },
  apiTitle: { color: '#76571F', fontSize: 12, fontWeight: '800' },
  apiText: { color: '#8D7040', fontSize: 10, lineHeight: 16 },
});
