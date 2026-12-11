import {
  Controller,
  Body,
  BadRequestException,
  ParseUUIDPipe,
  UploadedFile,
  UseInterceptors,
  ValidationPipe,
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
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiPayloadTooLargeResponse,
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
import { FileInterceptor } from '@nestjs/platform-express';
import { ErrorCode } from '../../common/errors/error-code.js';
import {
  CreateVocabularyQuizDto,
  CreatedVocabularyQuizDto,
  VocabularyImportResultDto,
} from './dto/create-vocabulary-quiz.dto.js';
import { parseVocabularyCsv } from './vocabulary-csv.js';
import { AuthGuard } from '../auth/auth.guard.js';
import {
  VocabularyTopicDetailDto,
  VocabularyTopicEnrollmentDto,
  VocabularyTopicListResponseDto,
  VOCABULARY_LEVELS,
} from './dto/vocabulary-topic.dto.js';
import {
  VocabularyQuizListDto,
  VocabularyQuizWordsDto,
} from './dto/vocabulary-quiz.dto.js';
import { VocabularyStageWordsDto } from './dto/vocabulary-stage-words.dto.js';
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

  @Post('quizzes')
  @ApiOperation({ summary: 'Create a private draft vocabulary quiz' })
  @ApiCreatedResponse({ type: CreatedVocabularyQuizDto })
  @ApiBadRequestResponse({ schema: errorResponseSchema })
  @ApiUnauthorizedResponse({ schema: errorResponseSchema })
  createQuiz(
    @Req() request: AuthenticatedRequest,
    @Body(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    )
    input: CreateVocabularyQuizDto,
  ) {
    return this.vocabulary.createQuiz(request.authUser!.userId, input);
  }

  @Post('quizzes/:quizId/import')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 1024 * 1024, files: 1, fields: 0, parts: 1 },
    }),
  )
  @ApiOperation({
    summary: 'Append up to 500 CSV words to an owned vocabulary quiz',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiParam({ name: 'quizId', format: 'uuid' })
  @ApiOkResponse({ type: VocabularyImportResultDto })
  @ApiBadRequestResponse({ schema: errorResponseSchema })
  @ApiUnauthorizedResponse({ schema: errorResponseSchema })
  @ApiNotFoundResponse({ schema: errorResponseSchema })
  @ApiPayloadTooLargeResponse({ schema: errorResponseSchema })
  importWords(
    @Param('quizId', new ParseUUIDPipe()) quizId: string,
    @Req() request: AuthenticatedRequest,
    @UploadedFile() file: { buffer: Buffer } | undefined,
  ) {
    if (!file)
      throw new BadRequestException('CSV file is required', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    return this.vocabulary.importWords(
      quizId,
      request.authUser!.userId,
      parseVocabularyCsv(file.buffer),
    );
  }

  @Get('quizzes')
  @ApiOperation({
    summary: 'List public published or owned vocabulary quizzes',
    description:
      'Returns up to 30 accessible vocabulary quizzes per cursor page, filtered by search and level.',
  })
  @ApiQuery({ name: 'cursor', required: false })
  @ApiQuery({ name: 'search', required: false, maxLength: 100 })
  @ApiQuery({ name: 'level', required: false, enum: VOCABULARY_LEVELS })
  @ApiOkResponse({ type: VocabularyQuizListDto })
  @ApiUnauthorizedResponse({
    description: 'The access token is missing, invalid, expired, or revoked.',
    schema: errorResponseSchema,
  })
  listAccessibleVocabularyQuizzes(
    @Req() request: AuthenticatedRequest,
    @Query('cursor') cursor?: string,
    @Query('search') search?: string,
    @Query('level') level?: string,
  ) {
    return this.vocabulary.listAccessibleVocabularyQuizzes(
      request.authUser!.userId,
      cursor,
      search,
      level,
    );
  }

  @Get('quizzes/:quizId/words')
  @ApiOperation({
    summary: 'Get words for an accessible vocabulary quiz',
    description:
      'Returns the quiz word list in stable order. Learning progress is managed by the frontend.',
  })
  @ApiParam({
    name: 'quizId',
    format: 'uuid',
    description: 'Accessible vocabulary quiz ID.',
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
    description: 'The vocabulary quiz was not found or is not accessible.',
    schema: errorResponseSchema,
  })
  getAccessibleVocabularyQuizWords(
    @Param('quizId') quizId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.vocabulary.getAccessibleVocabularyQuizWords(
      quizId,
      request.authUser!.userId,
    );
  }

  @Get('topics')
  @ApiOperation({
    summary: 'List vocabulary topics',
    description:
      'Returns up to 30 filtered topics in display order. Pass nextCursor as cursor to get the next page.',
  })
  @ApiQuery({
    name: 'cursor',
    required: false,
    description: 'Cursor returned by the previous page.',
  })
  @ApiQuery({ name: 'search', required: false, maxLength: 100 })
  @ApiQuery({
    name: 'filter',
    required: false,
    enum: ['all', 'studying', ...VOCABULARY_LEVELS],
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
    @Query('search') search?: string,
    @Query('filter') filter?: string,
  ) {
    return this.vocabulary.listTopics(
      request.authUser!.userId,
      cursor,
      search,
      filter,
    );
  }

  @Get('topics/:slug/stages/:stageId/words')
  @ApiOperation({
    summary: 'Get all public vocabulary assigned to a stage',
    description:
      'Returns content only; games, scoring and session progress are handled by the frontend.',
  })
  @ApiParam({ name: 'slug', description: 'Parent vocabulary topic slug.' })
  @ApiParam({ name: 'stageId', format: 'uuid' })
  @ApiOkResponse({ type: VocabularyStageWordsDto })
  @ApiBadRequestResponse({ schema: errorResponseSchema })
  @ApiNotFoundResponse({ schema: errorResponseSchema })
  @ApiUnauthorizedResponse({ schema: errorResponseSchema })
  getStageWords(
    @Param('slug') slug: string,
    @Param('stageId', new ParseUUIDPipe()) stageId: string,
  ) {
    return this.vocabulary.getStageWords(slug, stageId);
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
