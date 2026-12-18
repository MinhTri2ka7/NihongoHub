import { Controller, Get, Param, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard.js';
import {
  CustomQuizListDto,
  CustomQuizQuestionsDto,
} from './dto/custom-quiz.dto.js';
import type { Request } from 'express';

import { QuizService } from './quiz.service.js';

type AuthenticatedRequest = Request & { authUser: { userId: string } };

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
    summary: 'List public published or owned custom quizzes',
    description:
      'Returns up to 30 public published or owned A–D quizzes per cursor page, filtered by title, description, or category.',
  })
  @ApiQuery({ name: 'cursor', required: false })
  @ApiQuery({ name: 'search', required: false, maxLength: 100 })
  @ApiOkResponse({ type: CustomQuizListDto })
  @ApiUnauthorizedResponse({
    description: 'The access token is missing, invalid, expired, or revoked.',
    schema: errorResponseSchema,
  })
  listAccessibleCustomQuizzes(
    @Req() request: AuthenticatedRequest,
    @Query('cursor') cursor?: string,
    @Query('search') search?: string,
  ) {
    return this.quiz.listAccessibleCustomQuizzes(
      request.authUser.userId,
      cursor,
      search,
    );
  }

  @Get(':quizId/questions')
  @ApiOperation({
    summary: 'Get all questions for an accessible custom quiz',
    description:
      'Returns every question in display order, including the correct answer for frontend grading.',
  })
  @ApiParam({
    name: 'quizId',
    format: 'uuid',
    description: 'Accessible custom quiz ID.',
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
    description: 'The custom quiz was not found or is not accessible.',
    schema: errorResponseSchema,
  })
  getAccessibleCustomQuizQuestions(
    @Param('quizId') quizId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.quiz.getAccessibleCustomQuizQuestions(
      quizId,
      request.authUser.userId,
    );
  }
}
