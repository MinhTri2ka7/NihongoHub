import axios from 'axios';
import { z } from 'zod';

export const QUIZ_CSV_SAMPLE = 'word,reading,meaning,example,level\n猫,ねこ,Con mèo,猫が好きです。,N5\n犬,いぬ,Con chó,,\n';
export const MAX_QUIZ_CSV_BYTES = 1024 * 1024;
export const createQuizInputSchema = z.object({ title: z.string().trim().min(1).max(200) }).strict();
export const createdQuizSchema = z.object({ id: z.string().uuid(), title: z.string(), status: z.literal('draft'), visibility: z.literal('private') });
export const quizImportResultSchema = z.object({ quizId: z.string().uuid(), importedCount: z.number().int().min(1).max(500) });
export type QuizImportResult = z.infer<typeof quizImportResultSchema>;

export function validateQuizUpload(title: string, file: { name: string; size: number } | null): string | null {
  if (!createQuizInputSchema.safeParse({ title }).success) return 'Nhập tên quiz từ 1 đến 200 ký tự.';
  if (!file) return 'Chọn một file CSV để tải lên.';
  if (!/\.csv$/i.test(file.name)) return 'Chỉ nhận file .csv. Trong Excel, hãy lưu dạng CSV UTF-8 trước khi chọn.';
  if (file.size === 0) return 'File đang trống. Tải file mẫu và thêm từ vựng trước khi upload.';
  if (file.size > MAX_QUIZ_CSV_BYTES) return 'File vượt quá 1 MB. Hãy chia thành file nhỏ hơn, tối đa 500 từ mỗi file.';
  return null;
}

const csvReasons: Record<string, string> = {
  'UTF-8 is required': 'File phải được lưu dưới dạng CSV UTF-8.',
  'expected header word,reading,meaning,example,level': 'Giữ đúng dòng tiêu đề: word,reading,meaning,example,level.',
  'at least one word is required': 'Thêm ít nhất một từ bên dưới dòng tiêu đề.',
  'expected 5 fields': 'Mỗi bản ghi phải có đủ 5 cột, kể cả cột để trống.',
  'word, reading and meaning are required': 'Điền đủ từ, cách đọc và nghĩa.',
  'field exceeds maximum length': 'Nội dung một ô vượt giới hạn: từ/cách đọc 200, nghĩa 2000, ví dụ 4000 ký tự.',
  'NUL is not allowed': 'Một ô có ký tự không hợp lệ. Hãy lưu lại file CSV UTF-8.',
  'level must be N1-N5 or empty': 'Level chỉ nhận N1, N2, N3, N4, N5 hoặc để trống.',
  'duplicate word, reading and meaning': 'Từ, cách đọc và nghĩa bị trùng trong cùng file.',
  'invalid quoting': 'Dấu ngoặc kép chưa đúng định dạng CSV. Thử lưu lại file từ Excel.',
  'unterminated quote': 'Một ô có dấu ngoặc kép chưa đóng.',
  'maximum 500 words per file': 'Mỗi file chỉ được tối đa 500 từ.',
};

export function quizUploadErrorMessage(error: unknown, phase: 'creating' | 'uploading'): string {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    if (status === 413) return 'File quá lớn. Chỉ nhận CSV tối đa 1 MB.';
    if (status === 404) return 'Không tìm thấy quiz hoặc bạn không có quyền thêm từ vào quiz này.';
    if (status === 400) {
      const message: unknown = error.response?.data?.message;
      const match = typeof message === 'string' ? /^CSV record (\d{1,4}): (.+)$/.exec(message) : null;
      if (match && csvReasons[match[2]]) return `Bản ghi CSV ${Number(match[1])}: ${csvReasons[match[2]]}`;
      if (message === 'Maximum 5000 words per quiz') return 'Quiz đã đạt giới hạn 5000 từ. Hãy tạo một quiz mới.';
      return 'Thông tin hoặc file chưa hợp lệ. Kiểm tra tên quiz và mẫu CSV rồi thử lại.';
    }
  }
  return phase === 'uploading'
    ? 'Chưa xác nhận được kết quả upload. Mở quiz để kiểm tra trước khi thử lại, tránh thêm trùng từ.'
    : 'Chưa tạo được quiz. Kiểm tra kết nối và thử lại; quiz đã tạo có thể xuất hiện khi tải lại danh sách.';
}
