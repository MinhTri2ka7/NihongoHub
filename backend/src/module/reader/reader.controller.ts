import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import {
  ExplainReaderDto,
  ReaderExplanationDto,
} from './dto/explain-reader.dto.js';
import { ReaderService } from './reader.service.js';

type AuthenticatedRequest = Request & {
  authUser: { userId: string };
  request_id?: string;
};

@ApiTags('Reader')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard)
@Controller('reader')
export class ReaderController {
  constructor(private readonly reader: ReaderService) {}

  @Post('explain')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Translate and explain selected Japanese text' })
  @ApiOkResponse({ type: ReaderExplanationDto })
  @ApiBadRequestResponse({ description: 'Invalid text.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
  @ApiResponse({
    status: 503,
    description: 'AI service unavailable.',
  })
  async explain(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
    @Body(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    )
    input: ExplainReaderDto,
  ) {
    const controller = new AbortController();
    const onClose = () => {
      if (!response.writableFinished) controller.abort();
    };
    response.once('close', onClose);
    if (response.destroyed || request.aborted) controller.abort();
    try {
      return await this.reader.explain(
        input.text,
        controller.signal,
        request.request_id,
      );
    } finally {
      response.off('close', onClose);
    }
  }
}
