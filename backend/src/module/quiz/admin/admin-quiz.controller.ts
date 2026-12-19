import {
  ApiOkResponse as ContentOk,
  ApiCreatedResponse as ContentCreated,
} from '@nestjs/swagger';
import {
  AdminQuizDto,
  AdminQuizzesPageDto,
} from './dto/admin-quiz-response.dto.js';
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
import { SaveAdminQuizDto } from './dto/admin-quiz.dto.js';
import { AdminQuizService } from './admin-quiz.service.js';

@ApiTags('Admin Quiz')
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
@ApiForbiddenResponse({ description: 'Admin JWT required' })
@ApiBadRequestResponse({ description: 'Invalid quiz' })
@ApiConflictResponse({ description: 'Stale version' })
@ApiNotFoundResponse({ description: 'System quiz missing' })
@Controller('admin/quizzes')
export class AdminQuizController {
  constructor(private readonly service: AdminQuizService) {}
  @OAuthScope('content:read')
  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'List system quizzes, ID subquery before child counts',
  })
  @ContentOk({ type: AdminQuizzesPageDto })
  list(@Query() query: AdminContentQueryDto) {
    return this.service.list(query);
  }
  @OAuthScope('content:read')
  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Read system quiz with questions or selected words',
  })
  @ContentOk({ type: AdminQuizDto })
  get(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.get(id);
  }
  @OAuthScope('content:write')
  @Post()
  @ApiOperation({ summary: 'Create a system quiz' })
  @ContentCreated({ type: AdminQuizDto })
  create(@Body() input: SaveAdminQuizDto) {
    return this.service.save(undefined, input);
  }
  @OAuthScope('content:write')
  @Put(':id')
  @ApiOperation({
    summary: 'Save quiz and content atomically, preserving question IDs',
  })
  @ContentOk({ type: AdminQuizDto })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: SaveAdminQuizDto,
  ) {
    return this.service.save(id, input);
  }
}
