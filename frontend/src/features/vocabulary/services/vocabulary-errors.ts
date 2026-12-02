import axios from 'axios';
import { ZodError } from 'zod';

export function vocabularyErrorMessage(error: unknown): string {
  if (error instanceof ZodError) {
    const invalidFields = [
      ...new Set(
        error.issues.map((issue) =>
          issue.path.length > 0 ? issue.path.map(String).join('.') : '(gốc phản hồi)',
        ),
      ),
    ].slice(0, 3);
    const fieldDetails = invalidFields.length
      ? ` Trường cần kiểm tra: ${invalidFields.join(', ')}.`
      : '';

    return `Máy chủ trả dữ liệu từ vựng chưa đúng định dạng.${fieldDetails} Vui lòng tải lại trang.`;
  }
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return 'Chưa kết nối được máy chủ. Vui lòng kiểm tra backend và thử lại.';
    }
    if (error.response.status === 401) {
      return 'Phiên đăng nhập không còn hợp lệ. Vui lòng đăng nhập lại.';
    }
    if (error.response.status >= 500) {
      return 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau.';
    }
  }
  return 'Chưa tải được dữ liệu từ vựng. Vui lòng thử lại.';
}

export function isVocabularyNotFound(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 404;
}
