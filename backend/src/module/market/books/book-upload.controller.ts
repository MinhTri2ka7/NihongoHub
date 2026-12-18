import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiGoneResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthGuard } from '../../auth/auth.guard.js';
import { RolesGuard } from '../../auth/roles.guard.js';
import { Roles } from '../../auth/roles.decorator.js';
import { BookUploadService } from './book-upload.service.js';
import {
  BookPartUrlDto,
  BookUploadDto,
  CreateBookUploadDto,
} from './dto/book-upload.dto.js';

@ApiTags('Admin Book Upload')
@ApiBearerAuth('access-token')
@ApiUnauthorizedResponse({ description: 'JWT required' })
@ApiForbiddenResponse({ description: 'JWT admin role required' })
@ApiBadRequestResponse({ description: 'Invalid metadata or part' })
@ApiNotFoundResponse({ description: 'Owned session not found' })
@ApiConflictResponse({
  description: 'Incomplete upload or concurrent operation',
})
@ApiGoneResponse({ description: 'Upload expired' })
@ApiServiceUnavailableResponse({ description: 'Storage unavailable' })
@UseGuards(AuthGuard, RolesGuard)
@Roles('admin')
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }),
)
@Controller('admin/market/books/uploads')
export class BookUploadController {
  constructor(private readonly books: BookUploadService) {}
  @Post()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Create PENDING book upload before initializing multipart',
  })
  @ApiCreatedResponse({ type: BookUploadDto })
  create(
    @Req() req: { authUser: { userId: string } },
    @Body() body: CreateBookUploadDto,
  ) {
    return this.books.create(req.authUser.userId, body);
  }
  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Read owned session and authoritative uploaded parts from R2',
  })
  @ApiOkResponse({ type: BookUploadDto })
  get(
    @Req() req: { authUser: { userId: string } },
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.books.get(req.authUser.userId, id);
  }
  @Post(':id/parts/:partNumber/url')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Issue or renew a presigned URL for a missing or failed part',
    description:
      'Call again for the same part after a failed PUT. A new URL does not require a new upload session.',
  })
  @ApiOkResponse({ type: BookPartUrlDto })
  partUrl(
    @Req() req: { authUser: { userId: string } },
    @Param('id', ParseUUIDPipe) id: string,
    @Param('partNumber', ParseIntPipe) partNumber: number,
  ) {
    return this.books.partUrl(req.authUser.userId, id, partNumber);
  }
  @Post(':id/complete')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Complete using server-verified R2 parts, validate file and mark READY',
  })
  @ApiOkResponse({ type: BookUploadDto })
  complete(
    @Req() req: { authUser: { userId: string } },
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.books.complete(req.authUser.userId, id);
  }
  @Post(':id/abort')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Abort an owned multipart upload; safe to retry' })
  @ApiOkResponse({ type: BookUploadDto })
  abort(
    @Req() req: { authUser: { userId: string } },
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.books.abort(req.authUser.userId, id);
  }
}
