import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-code.js';
import { QuizRepository } from './quiz.repository.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ANSWER_LABELS = ['A', 'B', 'C', 'D'] as const;

function toAnswerLabel(value: string): (typeof ANSWER_LABELS)[number] {
  const answer = ANSWER_LABELS.find((label) => label === value);
  if (!answer)
    throw new Error('Quiz question contains an invalid answer label');
  return answer;
}

@Injectable()
export class QuizService {
  constructor(private readonly repository: QuizRepository) {}

  async listAccessibleCustomQuizzes(userId: string) {
    const items = await this.repository.findAccessibleCustomQuizzes(userId);
    return { items: items.map(({ createdAt: _createdAt, ...quiz }) => quiz) };
  }

  async getAccessibleCustomQuizQuestions(quizId: string, userId: string) {
    if (!UUID_PATTERN.test(quizId)) {
      throw new BadRequestException('Invalid quiz ID', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    }
    const [quiz] = await this.repository.findAccessibleCustomQuiz(
      quizId,
      userId,
    );
    if (!quiz) {
      throw new NotFoundException('Custom quiz not found', {
        errorCode: ErrorCode.NOT_FOUND,
      });
    }

    const rows = await this.repository.findCustomQuizQuestions(quizId, userId);
    return {
      quizId,
      items: rows.map((question) => ({
        id: question.id,
        prompt: question.prompt,
        options: [
          { id: 'A' as const, text: question.optionA },
          { id: 'B' as const, text: question.optionB },
          { id: 'C' as const, text: question.optionC },
          { id: 'D' as const, text: question.optionD },
        ],
        correctAnswer: toAnswerLabel(question.correctAnswer),
        explanation: question.explanation,
      })),
    };
  }
}
