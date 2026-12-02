import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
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
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import {
  VocabularyTopicDetailDto,
  VocabularyTopicEnrollmentDto,
  VocabularyTopicListResponseDto,
} from './dto/vocabulary-topic.dto.js';
import {
  VocabularyQuizListDto,
  VocabularyQuizWordsDto,
} from './dto/vocabulary-quiz.dto.js';
import { VocabularyService } from './vocabulary.service.js';

type AuthenticatedRequest = Request & {
  authUser?: { userId: string; sessionId: string };
};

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

@ApiTags('Vocabulary')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard)
@Controller('vocabulary')
export class VocabularyController {
  constructor(private readonly vocabulary: VocabularyService) {}

  @Get('quizzes')
  @ApiOperation({
    summary: 'List published vocabulary quizzes',
    description:
      'Returns published vocabulary quiz metadata and word counts, without learner progress.',
  })
  @ApiOkResponse({ type: VocabularyQuizListDto })
  @ApiUnauthorizedResponse({
    description: 'The access token is missing, invalid, expired, or revoked.',
    schema: errorResponseSchema,
  })
  listPublishedVocabularyQuizzes() {
    return this.vocabulary.listPublishedVocabularyQuizzes();
  }

  @Get('quizzes/:quizId/words')
  @ApiOperation({
    summary: 'Get words for a published vocabulary quiz',
    description:
      'Returns the quiz word list in stable order. Learning progress is managed by the frontend.',
  })
  @ApiParam({
    name: 'quizId',
    format: 'uuid',
    description: 'Published vocabulary quiz ID.',
  })
  @ApiOkResponse({ type: VocabularyQuizWordsDto })
  @ApiBadRequestResponse({
    description: 'The quiz ID is invalid.',
    schema: errorResponseSchema,
  })
  @ApiUnauthorizedResponse({
    description: 'The access token is missing, invalid, expired, or revoked.',
    schema: errorResponseSchema,
  })
  @ApiNotFoundResponse({
    description: 'The published vocabulary quiz was not found.',
    schema: errorResponseSchema,
  })
  getPublishedVocabularyQuizWords(@Param('quizId') quizId: string) {
    return this.vocabulary.getPublishedVocabularyQuizWords(quizId);
  }

  @Get('topics')
  @ApiOperation({
    summary: 'List vocabulary topics',
    description:
      'Returns up to 20 topics in display order. Pass nextCursor as cursor to get the next page.',
  })
  @ApiQuery({
    name: 'cursor',
    required: false,
    description: 'Cursor returned by the previous page.',
  })
  @ApiOkResponse({ type: VocabularyTopicListResponseDto })
  @ApiBadRequestResponse({
    description: 'The pagination cursor is invalid.',
    schema: errorResponseSchema,
  })
  @ApiUnauthorizedResponse({
    description: 'The access token is missing, invalid, expired, or revoked.',
    schema: errorResponseSchema,
  })
  listTopics(
    @Req() request: AuthenticatedRequest,
    @Query('cursor') cursor?: string,
  ) {
    return this.vocabulary.listTopics(request.authUser!.userId, cursor);
  }

  @Get('topics/:slug')
  @ApiOperation({
    summary: 'Get a vocabulary topic and its practice stages',
    description:
      'Returns topic details and up to 20 stages. Pass nextCursor as cursor to get the next stage page.',
  })
  @ApiParam({
    name: 'slug',
    description: 'The topic slug.',
    example: 'greetings',
  })
  @ApiQuery({
    name: 'cursor',
    required: false,
    description: 'Stage cursor returned by the previous page.',
  })
  @ApiOkResponse({ type: VocabularyTopicDetailDto })
  @ApiBadRequestResponse({
    description: 'The pagination cursor is invalid.',
    schema: errorResponseSchema,
  })
  @ApiUnauthorizedResponse({
    description: 'The access token is missing, invalid, expired, or revoked.',
    schema: errorResponseSchema,
  })
  @ApiNotFoundResponse({
    description: 'The requested vocabulary topic was not found.',
    schema: errorResponseSchema,
  })
  getTopic(
    @Param('slug') slug: string,
    @Req() request: AuthenticatedRequest,
    @Query('cursor') cursor?: string,
  ) {
    return this.vocabulary.getTopicBySlug(
      slug,
      request.authUser!.userId,
      cursor,
    );
  }

  @Post('topics/:slug/enrollment')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Enroll the authenticated learner in a vocabulary topic',
    description:
      'Idempotently enrolls the learner and starts the first stage when one exists.',
  })
  @ApiParam({
    name: 'slug',
    description: 'The topic slug.',
    example: 'greetings',
  })
  @ApiOkResponse({ type: VocabularyTopicEnrollmentDto })
  @ApiUnauthorizedResponse({
    description: 'The access token is missing, invalid, expired, or revoked.',
    schema: errorResponseSchema,
  })
  @ApiNotFoundResponse({
    description: 'The requested vocabulary topic was not found.',
    schema: errorResponseSchema,
  })
  enrollInTopic(
    @Param('slug') slug: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.vocabulary.enrollInTopic(slug, request.authUser!.userId);
  }
}
