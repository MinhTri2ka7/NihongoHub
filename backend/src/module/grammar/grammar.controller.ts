import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiNotFoundResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard.js';
import { GrammarService } from './grammar.service.js';
import { GrammarPointLessonDto } from './dto/grammar-point-lesson.dto.js';
import { GrammarTopicPageDto } from './dto/grammar-topic.dto.js';

@ApiTags('Grammar')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard)
@Controller('grammar')
export class GrammarController {
  constructor(private readonly grammar: GrammarService) {}

  // Danh sách chủ đề và tổng quan chặng.
  @Get('topics')
  @ApiOperation({ summary: 'List published grammar topics' })
  @ApiQuery({ name: 'cursor', required: false })
  @ApiQuery({ name: 'category', required: false, maxLength: 80 })
  @ApiQuery({ name: 'search', required: false, maxLength: 100 })
  @ApiQuery({
    name: 'level',
    required: false,
    enum: ['N1', 'N2', 'N3', 'N4', 'N5'],
  })
  @ApiOkResponse({ type: GrammarTopicPageDto })
  @ApiBadRequestResponse({ description: 'Invalid cursor or category value.' })
  @ApiUnauthorizedResponse({
    description: 'Access token is missing, invalid, expired or revoked.',
  })
  listTopics(
    @Query('cursor') cursor?: string,
    @Query('category') category?: string,
    @Query('search') search?: string,
    @Query('level') level?: string,
  ) {
    return this.grammar.listTopics(cursor, category, search, level);
  }

  @Get('topics/:slug')
  @ApiOperation({ summary: 'Get a grammar topic and its stages' })
  @ApiParam({ name: 'slug' })
  @ApiOkResponse({
    description:
      'Topic metadata and ordered stages with published question counts per type.',
  })
  getTopic(@Param('slug') slug: string) {
    return this.grammar.getTopic(slug);
  }

  // Nội dung lý thuyết của một mẫu ngữ pháp.
  @Get('topics/:slug/stages/:stageId/points/:pointId')
  @ApiOperation({
    summary: 'Get a grammar point lesson and its ordered sections',
  })
  @ApiParam({ name: 'slug' })
  @ApiParam({ name: 'stageId', format: 'uuid' })
  @ApiParam({ name: 'pointId', format: 'uuid' })
  @ApiOkResponse({ type: GrammarPointLessonDto })
  @ApiNotFoundResponse({
    description: 'Topic, stage, or grammar point not found.',
  })
  getPointLesson(
    @Param('slug') slug: string,
    @Param('stageId', new ParseUUIDPipe()) stageId: string,
    @Param('pointId', new ParseUUIDPipe()) pointId: string,
  ) {
    return this.grammar.getPointLesson(slug, stageId, pointId);
  }

  // Bộ câu hỏi luyện tập của một chặng.
  @Get('topics/:slug/stages/:stageId/questions')
  @ApiOperation({ summary: 'Get all published exercises for a grammar stage' })
  @ApiParam({ name: 'slug' })
  @ApiParam({ name: 'stageId', format: 'uuid' })
  @ApiOkResponse({
    description: 'Questions and type-specific answer data in stable order.',
  })
  getStageQuestions(
    @Param('slug') slug: string,
    @Param('stageId', new ParseUUIDPipe()) stageId: string,
  ) {
    return this.grammar.getStageQuestions(slug, stageId);
  }
}
