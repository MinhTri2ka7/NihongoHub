import { Injectable } from '@nestjs/common';
import { Tool } from '@nestjs/mcp';
import { z } from 'zod';
import { AdminContentQueryDto } from '../../common/dto/admin-content.dto.js';
import { AdminQuizService } from '../quiz/admin/admin-quiz.service.js';
import { SaveAdminQuizDto } from '../quiz/admin/dto/admin-quiz.dto.js';
import { contentQuery, id, updatedAt } from './content.schemas.js';
import { quiz } from './quiz.schemas.js';
import { validateMcpInput } from './validate-mcp-input.js';

const listQuizInput = contentQuery;
const getQuizInput = z.object({ id });
const createQuizInput = z.object({ data: quiz });
const updateQuizInput = z.object({
  id,
  data: quiz.extend({ expectedUpdatedAt: updatedAt }),
});

@Injectable()
export class QuizMcpTools {
  constructor(private readonly service: AdminQuizService) {}

  @Tool({
    name: 'list_quiz',
    description: 'Liệt kê quiz qua dịch vụ quản trị.',
    inputSchema: listQuizInput,
    scopes: ['content:read'],
    annotations: { readOnlyHint: true },
  })
  async listQuiz(input: z.infer<typeof listQuizInput>) {
    return this.service.list(
      await validateMcpInput(AdminContentQueryDto, contentQuery.parse(input)),
    );
  }

  @Tool({
    name: 'get_quiz',
    description: 'Đọc quiz qua dịch vụ quản trị.',
    inputSchema: getQuizInput,
    scopes: ['content:read'],
    annotations: { readOnlyHint: true },
  })
  getQuiz(input: z.infer<typeof getQuizInput>) {
    return this.service.get(input.id);
  }

  @Tool({
    name: 'create_quiz',
    description: 'Tạo quiz qua dịch vụ quản trị.',
    inputSchema: createQuizInput,
    scopes: ['content:write'],
    annotations: { readOnlyHint: false },
  })
  async createQuiz(input: z.infer<typeof createQuizInput>) {
    return this.service.save(
      undefined,
      await validateMcpInput(SaveAdminQuizDto, input.data),
    );
  }

  @Tool({
    name: 'update_quiz',
    description: 'Cập nhật quiz qua dịch vụ quản trị.',
    inputSchema: updateQuizInput,
    scopes: ['content:write'],
    annotations: { readOnlyHint: false },
  })
  async updateQuiz(input: z.infer<typeof updateQuizInput>) {
    return this.service.save(
      input.id,
      await validateMcpInput(SaveAdminQuizDto, input.data),
    );
  }
}
