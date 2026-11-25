import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import {
  Alert,
  Image,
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

const subjects: Subject[] = ['语文', '数学', '英语', '其他'];

type QuestionFormModalProps = {
  visible: boolean;
  task?: Task | null;
  onClose: () => void;
  onSaved: (message: string) => void;
};

export function QuestionFormModal({ visible, task, onClose, onSaved }: QuestionFormModalProps) {
  const addQuestion = useStudyStore((state) => state.addQuestion);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<Subject>(task?.subject ?? '数学');
  const [tag, setTag] = useState(task?.source === 'review' ? task.title.replace('错题回顾 · ', '') : '');
  const [note, setNote] = useState('');
  const [imageUri, setImageUri] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const pickImage = async (useCamera: boolean) => {
    if (useCamera && Platform.OS === 'web') {
      Alert.alert('请在手机上拍照', 'Web 预览可以从相册选择题目图片，真机支持直接拍照。');
      return;
    }
    if (useCamera) {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('需要相机权限', '请在系统设置中允许使用相机后再试。');
        return;
      }
    }
    const result = useCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!result.canceled) setImageUri(result.assets[0].uri);
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      await addQuestion({
        title: title.trim(),
        subject,
        tag: tag.trim(),
        note: note.trim(),
        imageUri,
        sourceTaskId: task?.id,
      });
      onSaved('错题已保存，后续 Agent 规划会自动安排回顾。');
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : '错题保存失败，请稍后重试。');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modal}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <View style={styles.header}>
              <View style={styles.headerCopy}>
                <Text style={styles.eyebrow}>RECORD A MISTAKE</Text>
                <Text style={styles.title}>拍照记录错题</Text>
                {task ? <Text style={styles.sourceTask}>来自：{task.title}</Text> : null}
              </View>
              <Pressable accessibilityLabel="关闭错题记录" disabled={saving} onPress={onClose} style={styles.close}>
                <Ionicons name="close" size={22} color={colors.text} />
              </Pressable>
            </View>

            <Pressable accessibilityRole="button" onPress={() => pickImage(false)} style={styles.imagePicker}>
              {imageUri ? <Image source={{ uri: imageUri }} style={styles.pickedImage} resizeMode="cover" /> : (
                <>
                  <Ionicons name="image-outline" size={30} color={colors.primary} />
                  <Text style={styles.imageTitle}>选择题目照片</Text>
                  <Text style={styles.imageHint}>保留原题，方便复习时回看</Text>
                </>
              )}
            </Pressable>
            <Pressable onPress={() => pickImage(true)} style={styles.cameraLink}>
              <Ionicons name="camera-outline" size={18} color={colors.primary} />
              <Text style={styles.cameraText}>使用相机拍照</Text>
            </Pressable>

            <Text style={styles.label}>题目内容（可选）</Text>
            <TextInput accessibilityLabel="题目内容" value={title} onChangeText={setTitle} placeholder="例如：解方程 2x + 3 = 11" placeholderTextColor="#98A29B" multiline style={[styles.input, styles.textarea]} />
            <Text style={styles.label}>知识点</Text>
            <TextInput accessibilityLabel="知识点" value={tag} onChangeText={setTag} placeholder="例如：一元一次方程" placeholderTextColor="#98A29B" style={styles.input} />
            <Text style={styles.label}>错因备注</Text>
            <TextInput accessibilityLabel="错因备注" value={note} onChangeText={setNote} placeholder="记录错误原因，便于针对性复习" placeholderTextColor="#98A29B" style={styles.input} />
            <Text style={styles.label}>科目</Text>
            <View style={styles.subjectRow}>
              {subjects.map((item) => (
                <Pressable key={item} onPress={() => setSubject(item)} style={[styles.subject, subject === item && styles.subjectActive]}>
                  <Text style={[styles.subjectText, subject === item && styles.subjectTextActive]}>{item}</Text>
                </Pressable>
              ))}
            </View>
            {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
            <Pressable accessibilityRole="button" accessibilityLabel="保存错题" disabled={(!title.trim() && !imageUri) || saving} onPress={() => void save()} style={[styles.save, ((!title.trim() && !imageUri) || saving) && styles.disabled]}>
              <Ionicons name="bookmark-outline" size={18} color={colors.white} />
              <Text style={styles.saveText}>{saving ? '正在保存与上传…' : '保存到错题本'}</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(25, 38, 30, 0.45)' },
  modal: { width: '100%', maxWidth: 640, maxHeight: '94%', alignSelf: 'center', borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: colors.background },
  content: { padding: 22, paddingBottom: 30, gap: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 3 },
  headerCopy: { flex: 1, gap: 3 },
  eyebrow: { color: colors.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  title: { color: colors.text, fontSize: 24, fontWeight: '800' },
  sourceTask: { maxWidth: 430, color: colors.muted, fontSize: 11, lineHeight: 17 },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: colors.card },
  imagePicker: { height: 135, overflow: 'hidden', borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#A9BBAE', backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center', gap: 4 },
  pickedImage: { width: '100%', height: '100%' },
  imageTitle: { color: colors.primaryDark, fontSize: 13, fontWeight: '700' },
  imageHint: { color: colors.muted, fontSize: 11 },
  cameraLink: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 5, padding: 3 },
  cameraText: { color: colors.primary, fontSize: 12, fontWeight: '600' },
  label: { color: colors.text, fontSize: 12, fontWeight: '700' },
  input: { minHeight: 45, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, color: colors.text, fontSize: 14 },
  textarea: { minHeight: 68, textAlignVertical: 'top' },
  subjectRow: { flexDirection: 'row', gap: 8 },
  subject: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 11, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  subjectActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  subjectText: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  subjectTextActive: { color: colors.primaryDark },
  error: { color: colors.danger, fontSize: 12, lineHeight: 18 },
  save: { minHeight: 48, marginTop: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 13, backgroundColor: colors.primary },
  saveText: { color: colors.white, fontSize: 14, fontWeight: '800' },
  disabled: { opacity: 0.4 },
});
