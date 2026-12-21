import {
  ApiOkResponse as ContentOk,
  ApiCreatedResponse as ContentCreated,
} from '@nestjs/swagger';
import {
  AdminGrammarPointDto,
  AdminGrammarPointsPageDto,
  AdminGrammarQuestionDto,
  AdminGrammarQuestionsPageDto,
  AdminGrammarSectionDto,
  AdminGrammarSectionsPageDto,
  AdminGrammarStageDto,
  AdminGrammarStagesPageDto,
  AdminGrammarTopicDto,
  AdminGrammarTopicsPageDto,
} from './dto/admin-grammar-response.dto.js';
import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthGuard } from '../../auth/auth.guard.js';
import { OAuthScope } from '../../auth/oauth-scope.decorator.js';
import { RolesGuard } from '../../auth/roles.guard.js';
import { Roles } from '../../auth/roles.decorator.js';
import { AdminContentQueryDto } from '../../../common/dto/admin-content.dto.js';
import {
  SaveGrammarTopicDto,
  SaveGrammarStageDto,
  SaveGrammarPointDto,
  SaveGrammarSectionDto,
  SaveGrammarQuestionDto,
} from './dto/admin-grammar.dto.js';
import { AdminGrammarService } from './admin-grammar.service.js';

@ApiTags('Admin Grammar')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard, RolesGuard)
@Roles('admin')
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }),
)
@ApiUnauthorizedResponse({ description: 'JWT required' })
@ApiForbiddenResponse({ description: 'Admin JWT role required' })
@ApiBadRequestResponse({ description: 'Invalid grammar content or relation' })
@ApiConflictResponse({ description: 'Duplicate order or stale version' })
@ApiNotFoundResponse({ description: 'Content or parent missing' })
@Controller('admin/grammar')
export class AdminGrammarController {
  constructor(private readonly service: AdminGrammarService) {}
  @OAuthScope('content:read')
  @Get('topics')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'List grammar topics with ID-first pagination' })
  @ContentOk({ type: AdminGrammarTopicsPageDto })
  topics(@Query() q: AdminContentQueryDto) {
    return this.service.listTopics(q);
  }
  @OAuthScope('content:read')
  @Get('topics/:id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Read grammar topic' })
  @ContentOk({ type: AdminGrammarTopicDto })
  topic(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.getTopic(id);
  }
  @OAuthScope('content:write')
  @Post('topics')
  @ApiOperation({ summary: 'Create grammar topic draft' })
  @ContentCreated({ type: AdminGrammarTopicDto })
  createTopic(@Body() input: SaveGrammarTopicDto) {
    return this.service.saveTopic(undefined, input);
  }
  @OAuthScope('content:write')
  @Put('topics/:id')
  @ApiOperation({ summary: 'Update or publish grammar topic' })
  @ContentOk({ type: AdminGrammarTopicDto })
  updateTopic(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: SaveGrammarTopicDto,
  ) {
    return this.service.saveTopic(id, input);
  }
  @OAuthScope('content:read')
  @Get('topics/:parentId/stages')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'List grammar stages' })
  @ContentOk({ type: AdminGrammarStagesPageDto })
  stages(
    @Param('parentId', new ParseUUIDPipe()) parentId: string,
    @Query() q: AdminContentQueryDto,
  ) {
    return this.service.listStages(parentId, q);
  }
  @OAuthScope('content:read')
  @Get('topics/:parentId/stages/:id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Read stage in the specified topic' })
  @ContentOk({ type: AdminGrammarStageDto })
  stage(
    @Param('parentId', new ParseUUIDPipe()) parentId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.service.getStage(parentId, id);
  }
  @OAuthScope('content:write')
  @Post('topics/:parentId/stages')
  @ApiOperation({ summary: 'Create grammar stage' })
  @ContentCreated({ type: AdminGrammarStageDto })
  createStage(
    @Param('parentId', new ParseUUIDPipe()) parentId: string,
    @Body() input: SaveGrammarStageDto,
  ) {
    return this.service.saveStage(parentId, undefined, input);
  }
  @OAuthScope('content:write')
  @Put('topics/:parentId/stages/:id')
  @ApiOperation({ summary: 'Update grammar stage' })
  @ContentOk({ type: AdminGrammarStageDto })
  updateStage(
    @Param('parentId', new ParseUUIDPipe()) parentId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: SaveGrammarStageDto,
  ) {
    return this.service.saveStage(parentId, id, input);
  }
  @OAuthScope('content:read')
  @Get('stages/:parentId/points')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'List grammar points' })
  @ContentOk({ type: AdminGrammarPointsPageDto })
  points(
    @Param('parentId', new ParseUUIDPipe()) parentId: string,
    @Query() q: AdminContentQueryDto,
  ) {
    return this.service.listPoints(parentId, q);
  }
  @OAuthScope('content:read')
  @Get('stages/:parentId/points/:id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Read point within a stage' })
  @ContentOk({ type: AdminGrammarPointDto })
  point(
    @Param('parentId', new ParseUUIDPipe()) parentId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.service.getPoint(parentId, id);
  }
  @OAuthScope('content:write')
  @Post('stages/:parentId/points')
  @ApiOperation({ summary: 'Create grammar point' })
  @ContentCreated({ type: AdminGrammarPointDto })
  createPoint(
    @Param('parentId', new ParseUUIDPipe()) parentId: string,
    @Body() input: SaveGrammarPointDto,
  ) {
    return this.service.savePoint(parentId, undefined, input);
  }
  @OAuthScope('content:write')
  @Put('stages/:parentId/points/:id')
  @ApiOperation({ summary: 'Update grammar point' })
  @ContentOk({ type: AdminGrammarPointDto })
  updatePoint(
    @Param('parentId', new ParseUUIDPipe()) parentId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: SaveGrammarPointDto,
  ) {
    return this.service.savePoint(parentId, id, input);
  }
  @OAuthScope('content:read')
  @Get('points/:parentId/sections')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'List lesson sections' })
  @ContentOk({ type: AdminGrammarSectionsPageDto })
  sections(
    @Param('parentId', new ParseUUIDPipe()) parentId: string,
    @Query() q: AdminContentQueryDto,
  ) {
    return this.service.listSections(parentId, q);
  }
  @OAuthScope('content:read')
  @Get('points/:parentId/sections/:id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Read lesson section' })
  @ContentOk({ type: AdminGrammarSectionDto })
  section(
    @Param('parentId', new ParseUUIDPipe()) parentId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.service.getSection(parentId, id);
  }
  @OAuthScope('content:write')
  @Post('points/:parentId/sections')
  @ApiOperation({ summary: 'Create structured lesson section' })
  @ContentCreated({ type: AdminGrammarSectionDto })
  createSection(
    @Param('parentId', new ParseUUIDPipe()) parentId: string,
    @Body() input: SaveGrammarSectionDto,
  ) {
    return this.service.saveSection(parentId, undefined, input);
  }
  @OAuthScope('content:write')
  @Put('points/:parentId/sections/:id')
  @ApiOperation({ summary: 'Update structured lesson section' })
  @ContentOk({ type: AdminGrammarSectionDto })
  updateSection(
    @Param('parentId', new ParseUUIDPipe()) parentId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: SaveGrammarSectionDto,
  ) {
    return this.service.saveSection(parentId, id, input);
  }
  @OAuthScope('content:read')
  @Get('stages/:parentId/questions')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'List stage questions' })
  @ContentOk({ type: AdminGrammarQuestionsPageDto })
  questions(
    @Param('parentId', new ParseUUIDPipe()) parentId: string,
    @Query() q: AdminContentQueryDto,
  ) {
    return this.service.listQuestions(parentId, q);
  }
  @OAuthScope('content:read')
  @Get('stages/:parentId/questions/:id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Read grammar question with subtype payload' })
  @ContentOk({ type: AdminGrammarQuestionDto })
  question(
    @Param('parentId', new ParseUUIDPipe()) parentId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.service.getQuestion(parentId, id);
  }
  @OAuthScope('content:write')
  @Post('stages/:parentId/questions')
  @ApiOperation({ summary: 'Create grammar question and subtype atomically' })
  @ContentCreated({ type: AdminGrammarQuestionDto })
  createQuestion(
    @Param('parentId', new ParseUUIDPipe()) parentId: string,
    @Body() input: SaveGrammarQuestionDto,
  ) {
    return this.service.saveQuestion(parentId, undefined, input);
  }
  @OAuthScope('content:write')
  @Put('stages/:parentId/questions/:id')
  @ApiOperation({ summary: 'Update grammar question and subtype atomically' })
  @ContentOk({ type: AdminGrammarQuestionDto })
  updateQuestion(
    @Param('parentId', new ParseUUIDPipe()) parentId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: SaveGrammarQuestionDto,
  ) {
    return this.service.saveQuestion(parentId, id, input);
  }
}
