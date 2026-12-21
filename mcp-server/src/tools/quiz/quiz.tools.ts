import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod/v4';
import type { NihongoApi } from '../../services/nihongo-api.service.js';
import { id, registerContent, status, title, description } from '../content-tools.js';

const option = z.string().min(1).max(1000).regex(/\S/);
const question = z.object({
  id: id.optional(),
  questionText: z.string().min(1).max(4000).regex(/\S/),
  optionA: option, optionB: option, optionC: option, optionD: option,
  correctAnswer: z.enum(['A', 'B', 'C', 'D']),
  explanation: z.string().max(4000),
});

const quiz = z.object({
  title, description, category: z.string().max(100),
  quizType: z.enum(['custom', 'vocabulary']),
  status: status.default('draft'),
  questions: z.array(question).max(200),
  wordIds: z.array(id).max(1000),
});

export function registerQuizTools(server: McpServer, api: NihongoApi) {
  registerContent(server, api, 'quiz', '/admin/quizzes', quiz);
}
