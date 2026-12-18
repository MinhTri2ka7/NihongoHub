import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ErrorCode } from './errors/error-code.js';

export const contentSearch = (value?: string) =>
  value?.trim().replace(/[\\%_]/g, '\\$&');
export type ContentResult<T> =
  | { value: T; error?: never }
  | { error: 'missing' | 'conflict' | 'invalid'; value?: never };
export async function contentWrite<T>(
  operation: () => Promise<ContentResult<T>>,
): Promise<T> {
  try {
    const result = await operation();
    if (result.error === 'missing') throw contentNotFound();
    if (result.error === 'conflict')
      throw new ConflictException(
        'Nội dung đã thay đổi. Hãy tải lại trước khi lưu.',
        { errorCode: ErrorCode.CONFLICT },
      );
    if (result.error === 'invalid')
      throw new BadRequestException(
        'Nội dung hoặc liên kết không hợp lệ. Kiểm tra lại dữ liệu.',
        { errorCode: ErrorCode.BAD_REQUEST },
      );
    return result.value!;
  } catch (error) {
    const failure = error as { code?: string; cause?: { code?: string } };
    const code = failure?.cause?.code ?? failure?.code;
    if (code === '23505')
      throw new ConflictException('Slug hoặc thứ tự đã được sử dụng.', {
        errorCode: ErrorCode.CONFLICT,
      });
    if (code === '23503' || code === '23514')
      throw new BadRequestException('Liên kết hoặc dữ liệu không hợp lệ.', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    throw error;
  }
}
export const contentNotFound = () =>
  new NotFoundException('Không tìm thấy nội dung.', {
    errorCode: ErrorCode.NOT_FOUND,
  });
export function requireContentVersion(
  id: string | undefined,
  expected?: string,
) {
  if (id && !expected)
    throw new BadRequestException(
      'Cần phiên bản nội dung để cập nhật. Hãy tải lại.',
      { errorCode: ErrorCode.BAD_REQUEST },
    );
}
export const nextContentTime = (previous?: Date) =>
  new Date(Math.max(Date.now(), (previous?.getTime() ?? 0) + 1));
