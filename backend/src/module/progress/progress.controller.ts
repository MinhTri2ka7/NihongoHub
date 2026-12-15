import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { ProgressOverviewDto } from './dto/progress-overview.dto.js';
import {
  ProgressSessionResultDto,
  RecordProgressSessionDto,
} from './dto/record-progress-session.dto.js';
import { ProgressService } from './progress.service.js';

type AuthenticatedRequest = Request & { authUser: { userId: string } };

@ApiTags('Progress')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard)
@Controller('progress')
export class ProgressController {
  constructor(private readonly progress: ProgressService) {}

  @Post('sessions')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Record an aggregate summary for a completed learning session',
    description:
      'Stores client-reported statistics only; does not save answers or mastery. Repeated clientSessionId values are idempotent per user.',
  })
  @ApiOkResponse({ type: ProgressSessionResultDto })
  @ApiBadRequestResponse({ description: 'Invalid session statistics.' })
  @ApiUnauthorizedResponse({
    description: 'Access token is missing or invalid.',
  })
  recordSession(
    @Req() request: AuthenticatedRequest,
    @Body(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    )
    input: RecordProgressSessionDto,
  ) {
    return this.progress.recordSession(request.authUser.userId, input);
  }

  @Get('overview')
  @ApiOperation({
    summary:
      'Get the authenticated learner activity overview for the current week',
  })
  @ApiQuery({
    name: 'timeZone',
    required: false,
    example: 'Asia/Ho_Chi_Minh',
    description: 'IANA time zone used to group local calendar days.',
  })
  @ApiOkResponse({ type: ProgressOverviewDto })
  @ApiBadRequestResponse({ description: 'Invalid time zone.' })
  @ApiUnauthorizedResponse({
    description: 'Access token is missing or invalid.',
  })
  getOverview(
    @Req() request: AuthenticatedRequest,
    @Query('timeZone') timeZone?: string,
  ) {
    return this.progress.getOverview(request.authUser.userId, timeZone);
  }
}
