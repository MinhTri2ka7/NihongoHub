import {
  ApiOkResponse as ContentOk,
  ApiCreatedResponse as ContentCreated,
} from '@nestjs/swagger';
import {
  AdminLibraryWordDto,
  AdminLibraryWordsPageDto,
  AdminVocabularyImportDto,
  AdminVocabularyStageDto,
  AdminVocabularyStagesPageDto,
  AdminVocabularyTopicDto,
  AdminVocabularyTopicsPageDto,
} from './dto/admin-vocabulary-response.dto.js';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiConflictResponse,
  ApiNotFoundResponse,
} from '@nestjs/swagger';
import { OAuthScope } from '../../auth/oauth-scope.decorator.js';
import { AuthGuard } from '../../auth/auth.guard.js';
import { RolesGuard } from '../../auth/roles.guard.js';
import { Roles } from '../../auth/roles.decorator.js';
import { AdminContentQueryDto } from '../../../common/dto/admin-content.dto.js';
import {
  SaveVocabularyStageDto,
  SaveVocabularyTopicDto,
  SaveVocabularyWordDto,
} from './dto/admin-vocabulary.dto.js';
import { AdminVocabularyService } from './admin-vocabulary.service.js';
import { ErrorCode } from '../../../common/errors/error-code.js';

@ApiTags('Admin Vocabulary')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard, RolesGuard)
@Roles('admin')
@ApiUnauthorizedResponse({ description: 'JWT required' })
@ApiForbiddenResponse({ description: 'Admin JWT role required' })
@ApiBadRequestResponse({ description: 'Invalid content' })
@ApiConflictResponse({ description: 'Duplicate or stale content' })
@ApiNotFoundResponse({ description: 'Content or parent missing' })
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }),
)
@Controller('admin/vocabulary')
export class AdminVocabularyController {
  constructor(private readonly service: AdminVocabularyService) {}
  @OAuthScope('content:read')
  @Get('words')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'List public library words using ID subquery pagination',
  })
  @ContentOk({ type: AdminLibraryWordsPageDto })
  words(@Query() q: AdminContentQueryDto) {
    return this.service.listWords(q);
  }
  @OAuthScope('content:read')
  @Get('words/:id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Read library word' })
  @ContentOk({ type: AdminLibraryWordDto })
  word(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.getWord(id);
  }
  @OAuthScope('content:write')
  @Post('words')
  @ApiOperation({ summary: 'Create a shared library word' })
  @ContentCreated({ type: AdminLibraryWordDto })
  createWord(@Body() input: SaveVocabularyWordDto) {
    return this.service.saveWord(undefined, input);
  }
  @OAuthScope('content:write')
  @Put('words/:id')
  @ApiOperation({
    summary: 'Update a shared library word with version checking',
  })
  @ContentOk({ type: AdminLibraryWordDto })
  updateWord(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: SaveVocabularyWordDto,
  ) {
    return this.service.saveWord(id, input);
  }
  @Post('words/import')
  @HttpCode(200)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 1024 * 1024, files: 1, fields: 0, parts: 1 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ summary: 'Import up to 500 shared CSV words atomically' })
  @ContentOk({ type: AdminVocabularyImportDto })
  import(@UploadedFile() file: { buffer: Buffer } | undefined) {
    if (!file)
      throw new BadRequestException('CSV file is required', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    return this.service.importWords(file.buffer);
  }
  @OAuthScope('content:read')
  @Get('topics')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'List vocabulary admin topics' })
  @ContentOk({ type: AdminVocabularyTopicsPageDto })
  topics(@Query() q: AdminContentQueryDto) {
    return this.service.listTopics(q);
  }
  @OAuthScope('content:read')
  @Get('topics/:id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Read vocabulary admin topic' })
  @ContentOk({ type: AdminVocabularyTopicDto })
  topic(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.getTopic(id);
  }
  @OAuthScope('content:write')
  @Post('topics')
  @ApiOperation({ summary: 'Create vocabulary topic draft' })
  @ContentCreated({ type: AdminVocabularyTopicDto })
  createTopic(@Body() input: SaveVocabularyTopicDto) {
    return this.service.saveTopic(undefined, input);
  }
  @OAuthScope('content:write')
  @Put('topics/:id')
  @ApiOperation({ summary: 'Update or publish vocabulary topic' })
  @ContentOk({ type: AdminVocabularyTopicDto })
  updateTopic(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: SaveVocabularyTopicDto,
  ) {
    return this.service.saveTopic(id, input);
  }
  @OAuthScope('content:read')
  @Get('topics/:topicId/stages')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'List stages in an admin topic' })
  @ContentOk({ type: AdminVocabularyStagesPageDto })
  stages(
    @Param('topicId', new ParseUUIDPipe()) topicId: string,
    @Query() q: AdminContentQueryDto,
  ) {
    return this.service.listStages(topicId, q);
  }
  @OAuthScope('content:read')
  @Get('topics/:topicId/stages/:id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Read stage and ordered library words' })
  @ContentOk({ type: AdminVocabularyStageDto })
  stage(
    @Param('topicId', new ParseUUIDPipe()) topicId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.service.getStage(topicId, id);
  }
  @OAuthScope('content:write')
  @Post('topics/:topicId/stages')
  @ApiOperation({ summary: 'Create stage with ordered library links' })
  @ContentCreated({ type: AdminVocabularyStageDto })
  createStage(
    @Param('topicId', new ParseUUIDPipe()) topicId: string,
    @Body() input: SaveVocabularyStageDto,
  ) {
    return this.service.saveStage(topicId, undefined, input);
  }
  @OAuthScope('content:write')
  @Put('topics/:topicId/stages/:id')
  @ApiOperation({ summary: 'Save stage and ordered library links atomically' })
  @ContentOk({ type: AdminVocabularyStageDto })
  updateStage(
    @Param('topicId', new ParseUUIDPipe()) topicId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: SaveVocabularyStageDto,
  ) {
    return this.service.saveStage(topicId, id, input);
  }
}
