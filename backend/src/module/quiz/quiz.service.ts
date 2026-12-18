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
const QUIZ_PAGE_SIZE = 30;

type QuizCursor = { createdAt: string; id: string };

function isValidCursorTimestamp(value: unknown): value is string {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(value) ||
    value.startsWith('0000')
  ) {
    return false;
  }
  const parsed = new Date(value);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 19) === value.slice(0, 19)
  );
}

function encodeQuizCursor(cursor: QuizCursor, scope: string) {
  return Buffer.from(
    JSON.stringify({ version: 1, kind: 'quizzes', ...cursor, scope }),
  ).toString('base64url');
}

function decodeQuizCursor(
  value: string | undefined,
  scope: string,
): QuizCursor | null {
  if (value === undefined) return null;
  try {
    if (value.length > 512 || !/^[A-Za-z0-9_-]+$/.test(value))
      throw new Error();
    const parsed: unknown = JSON.parse(
      Buffer.from(value, 'base64url').toString(),
    );
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      !('version' in parsed) ||
      !('kind' in parsed) ||
      !('createdAt' in parsed) ||
      !('id' in parsed) ||
      !('scope' in parsed) ||
      parsed.version !== 1 ||
      parsed.kind !== 'quizzes' ||
      parsed.scope !== scope ||
      !isValidCursorTimestamp(parsed.createdAt) ||
      !UUID_PATTERN.test(String(parsed.id)) ||
      Object.keys(parsed).length !== 5
    )
      throw new Error();
    return { createdAt: parsed.createdAt, id: parsed.id as string };
  } catch {
    throw new BadRequestException('Invalid quiz pagination cursor', {
      errorCode: ErrorCode.BAD_REQUEST,
    });
  }
}

function toAnswerLabel(value: string): (typeof ANSWER_LABELS)[number] {
  const answer = ANSWER_LABELS.find((label) => label === value);
  if (!answer)
    throw new Error('Quiz question contains an invalid answer label');
  return answer;
}

@Injectable()
export class QuizService {
  constructor(private readonly repository: QuizRepository) {}

  async listAccessibleCustomQuizzes(
    userId: string,
    cursorValue?: string,
    searchValue?: string,
  ) {
    const search = searchValue?.trim() ?? '';
    if (search.length > 100) {
      throw new BadRequestException('Search text is too long', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    }
    const scope = JSON.stringify({ search });
    const cursor = decodeQuizCursor(cursorValue, scope);
    const rows = await this.repository.findAccessibleCustomQuizzes(
      userId,
      cursor,
      QUIZ_PAGE_SIZE + 1,
      search,
    );
    const hasMore = rows.length > QUIZ_PAGE_SIZE;
    const pageRows = rows.slice(0, QUIZ_PAGE_SIZE);
    const lastQuiz = pageRows.at(-1);
    return {
      items: pageRows.map(({ createdAt: _createdAt, ...quiz }) => quiz),
      limit: QUIZ_PAGE_SIZE,
      hasMore,
      nextCursor:
        hasMore && lastQuiz
          ? encodeQuizCursor(
              { createdAt: lastQuiz.createdAt, id: lastQuiz.id },
              scope,
            )
          : null,
    };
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
