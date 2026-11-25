import { Question, SimilarQuestion } from '../types';
import { useStudyStore } from '../store/useStudyStore';
import { isCloudEnabled, studyApi } from './api';

/**
 * 云端模式走受孩子绑定保护的 API；本机模式仍支持独立的相似题服务地址。
 * 图片通过私有签名上传处理，不能在客户端暴露服务密钥。
 */
export async function generateSimilarQuestions(question: Question): Promise<SimilarQuestion[]> {
  const childId = useStudyStore.getState().activeChildId;
  if (isCloudEnabled && childId) return studyApi.similarQuestions(childId, question);

  const endpoint = process.env.EXPO_PUBLIC_SIMILAR_QUESTION_API_URL;
  if (!endpoint) {
    throw new Error('相似题服务尚未配置。请设置 EXPO_PUBLIC_SIMILAR_QUESTION_API_URL。');
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: question.title,
      subject: question.subject,
      tag: question.tag,
      note: question.note,
      imageUri: question.imageUri,
    }),
  });
  if (!response.ok) throw new Error(`相似题服务请求失败（${response.status}）。`);

  const data = (await response.json()) as { questions?: SimilarQuestion[] };
  if (!Array.isArray(data.questions)) throw new Error('相似题服务返回格式不正确。');
  return data.questions;
}
