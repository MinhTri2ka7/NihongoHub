import { BadRequestException, Injectable } from '@nestjs/common';
import {
  contentNotFound,
  contentWrite,
  requireContentVersion,
} from '../../../common/admin-content.js';
import { ErrorCode } from '../../../common/errors/error-code.js';
import type { AdminContentQueryDto } from '../../../common/dto/admin-content.dto.js';
import type { SaveAdminQuizDto } from './dto/admin-quiz.dto.js';
import { AdminQuizRepository } from './admin-quiz.repository.js';

@Injectable()
export class AdminQuizService {
  constructor(private readonly repository: AdminQuizRepository) {}
  list(q: AdminContentQueryDto) {
    return this.repository.list(q);
  }
  async get(id: string) {
    const row = await this.repository.find(id);
    if (!row) throw contentNotFound();
    return row;
  }
  save(id: string | undefined, input: SaveAdminQuizDto) {
    requireContentVersion(id, input.expectedUpdatedAt);
    if (
      (input.quizType === 'custom' && input.wordIds.length) ||
      (input.quizType === 'vocabulary' && input.questions.length)
    )
      throw new BadRequestException('Nội dung không đúng loại quiz.', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    if (
      input.status === 'published' &&
      !(input.quizType === 'custom'
        ? input.questions.length
        : input.wordIds.length)
    )
      throw new BadRequestException(
        'Thêm ít nhất một câu hỏi hoặc từ trước khi xuất bản.',
        { errorCode: ErrorCode.BAD_REQUEST },
      );
    for (const q of input.questions) {
      if (
        new Set(
          [q.optionA, q.optionB, q.optionC, q.optionD].map((v) =>
            v.trim().normalize('NFC'),
          ),
        ).size !== 4
      )
        throw new BadRequestException('Bốn lựa chọn phải khác nhau.', {
          errorCode: ErrorCode.BAD_REQUEST,
        });
    }
    return contentWrite(() => this.repository.save(id, input));
  }
}
