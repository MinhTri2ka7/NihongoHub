import {
  Controller,
  Get,
  Head,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { AuthGuard } from '../../auth/auth.guard.js';
import { envConfig } from '../../../config/env.config.js';
import {
  BookDownloadService,
  BookRangeException,
} from './book-download.service.js';
import { BookDownloadSessionDto } from './dto/book-upload.dto.js';

@ApiTags('Book Download')
@ApiUnauthorizedResponse({ description: 'JWT or download cookie expired' })
@ApiNotFoundResponse({ description: 'Paid owned file not found' })
@ApiServiceUnavailableResponse({ description: 'Storage unavailable' })
@Controller('market/books')
export class BookDownloadController {
  constructor(private readonly books: BookDownloadService) {}
  @Post(':fileId/download-session')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Authorize native browser download of an owned paid book',
    description:
      'Sets an HttpOnly path-scoped download cookie; open downloadPath with the browser, do not fetch the entire file as a Blob.',
  })
  @ApiCreatedResponse({ type: BookDownloadSessionDto })
  async session(
    @Req() req: Request & { authUser: { userId: string } },
    @Res({ passthrough: true }) res: Response,
    @Param('fileId', ParseUUIDPipe) fileId: string,
  ) {
    const { token, expiresAt, ...result } = await this.books.createSession(
      req.authUser.userId,
      fileId,
    );
    res.cookie('bookDownload', token, {
      httpOnly: true,
      secure: envConfig.auth.refreshCookieSecure,
      sameSite: 'lax',
      path: result.downloadPath,
      maxAge: Math.max(0, expiresAt.getTime() - Date.now()),
    });
    return result;
  }
  @Get(':fileId/download')
  @ApiCookieAuth('book-download')
  @ApiProduces('application/octet-stream')
  @ApiOperation({
    summary:
      'Stream book attachment at up to 2 MiB/s; supports resume via Range',
  })
  @ApiHeader({ name: 'Range', required: false })
  @ApiHeader({ name: 'If-Range', required: false })
  @ApiOkResponse({ description: 'Book attachment stream' })
  @ApiResponse({ status: 206, description: 'Requested byte range' })
  @ApiResponse({ status: 416, description: 'Invalid or unsatisfiable range' })
  get(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('fileId', ParseUUIDPipe) fileId: string,
  ) {
    return this.stream(req, res, fileId, req.method === 'HEAD');
  }
  @Head(':fileId/download')
  @ApiCookieAuth('book-download')
  @ApiOperation({
    summary: 'Read book download headers without streaming file',
  })
  @ApiOkResponse({ description: 'Attachment headers' })
  @ApiResponse({ status: 206, description: 'Range headers' })
  @ApiResponse({ status: 416, description: 'Invalid range' })
  head(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('fileId', ParseUUIDPipe) fileId: string,
  ) {
    return this.stream(req, res, fileId, true);
  }
  private async stream(
    req: Request,
    res: Response,
    fileId: string,
    headOnly: boolean,
  ) {
    const abort = new AbortController();
    const onClose = () => abort.abort();
    res.once('close', onClose);
    const cookie = req.headers.cookie;
    const entries =
      cookie && cookie.length <= 8192
        ? cookie
            .split(';')
            .map((v) => v.trim())
            .filter((v) => v.startsWith('bookDownload='))
        : [];
    const token =
      entries.length === 1
        ? entries[0].slice('bookDownload='.length)
        : undefined;
    try {
      const result = await this.books.open(
        fileId,
        token,
        req.headers.range,
        typeof req.headers['if-range'] === 'string'
          ? req.headers['if-range']
          : undefined,
        abort.signal,
        headOnly,
      );
      res.status(result.range ? 206 : 200);
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Accel-Buffering', 'no');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('ETag', result.etag);
      if (result.range)
        res.setHeader(
          'Content-Range',
          `bytes ${result.range.start}-${result.range.end}/${result.file.sizeBytes}`,
        );
      const disposition = `attachment; filename="book.${result.file.fileName.split('.').pop()}"; filename*=UTF-8''${encodeURIComponent(result.file.fileName).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())}`;
      res.setHeader('Content-Disposition', disposition);
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Length', result.length);
      if (headOnly) {
        res.removeListener('close', onClose);
        return;
      }
      return new StreamableFile(result.body!, {
        type: 'application/octet-stream',
        length: result.length,
        disposition,
      }).setErrorLogger(() => {});
    } catch (error) {
      res.removeListener('close', onClose);
      abort.abort();
      if (error instanceof BookRangeException)
        res.setHeader('Content-Range', `bytes */${error.size}`);
      throw error;
    }
  }
}
