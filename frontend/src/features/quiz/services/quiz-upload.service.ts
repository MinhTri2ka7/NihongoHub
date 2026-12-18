import type { AxiosInstance } from 'axios';
import { createQuizInputSchema, createdQuizSchema, quizImportResultSchema } from '../schemas/quiz-upload.schema.ts';

export function createQuizUploadService(client: Pick<AxiosInstance, 'post'>) {
  return {
    async createQuiz(title: string, signal?: AbortSignal) {
      const input = createQuizInputSchema.parse({ title });
      const response = await client.post('/vocabulary/quizzes', input, { signal });
      return createdQuizSchema.parse(response.data);
    },
    async importWords(quizId: string, file: File, signal?: AbortSignal) {
      const form = new FormData();
      form.append('file', file);
      const response = await client.post(`/vocabulary/quizzes/${encodeURIComponent(quizId)}/import`, form, { signal });
      const result = quizImportResultSchema.parse(response.data);
      if (result.quizId !== quizId) throw new Error('Unexpected import result');
      return result;
    },
  };
}
