import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard.js';
import {
  CustomQuizListDto,
  CustomQuizQuestionsDto,
} from './dto/custom-quiz.dto.js';
import { QuizService } from './quiz.service.js';

const errorResponseSchema = {
  type: 'object',
  required: ['code', 'message', 'details', 'requestId'],
  properties: {
    code: { type: 'string' },
    message: { type: 'string' },
    details: { type: 'array', items: { type: 'string' } },
    requestId: { type: 'string' },
  },
};

@ApiTags('Quiz')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard)
@Controller('quizzes')
export class QuizController {
  constructor(private readonly quiz: QuizService) {}

  @Get()
  @ApiOperation({
    summary: 'List published custom quizzes',
    description: 'Returns published A–D quizzes with their question counts.',
  })
  @ApiOkResponse({ type: CustomQuizListDto })
  @ApiUnauthorizedResponse({
    description: 'The access token is missing, invalid, expired, or revoked.',
    schema: errorResponseSchema,
  })
  listPublishedCustomQuizzes() {
    return this.quiz.listPublishedCustomQuizzes();
  }

  @Get(':quizId/questions')
  @ApiOperation({
    summary: 'Get all questions for a published custom quiz',
    description:
      'Returns every question in display order, including the correct answer for frontend grading.',
  })
  @ApiParam({
    name: 'quizId',
    format: 'uuid',
    description: 'Published custom quiz ID.',
  })
  @ApiOkResponse({ type: CustomQuizQuestionsDto })
  @ApiBadRequestResponse({
    description: 'The quiz ID is invalid.',
    schema: errorResponseSchema,
  })
  @ApiUnauthorizedResponse({
    description: 'The access token is missing, invalid, expired, or revoked.',
    schema: errorResponseSchema,
  })
  @ApiNotFoundResponse({
    description: 'The published custom quiz was not found.',
    schema: errorResponseSchema,
  })
  getPublishedCustomQuizQuestions(@Param('quizId') quizId: string) {
    return this.quiz.getPublishedCustomQuizQuestions(quizId);
  }
}
