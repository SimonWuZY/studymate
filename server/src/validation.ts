import type { Context } from 'hono';
import { failure } from './http.js';

export function validationFailed(result: { success: boolean; error?: { issues: unknown } }, c: Context) {
  if (!result.success) {
    return failure(c, 400, 'VALIDATION_ERROR', '请求参数不符合接口约定。', result.error?.issues);
  }
}
