import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { CreateWalletTopupDto } from './dto/create-wallet-topup.dto.js';
import {
  WalletDto,
  WalletTopupDto,
  WalletTopupStatusDto,
} from './dto/wallet.dto.js';
import { WalletService } from './wallet.service.js';

type AuthenticatedRequest = Request & { authUser: { userId: string } };
type WalletWebhookRequest = RawBodyRequest<Request>;

@ApiTags('Wallet')
@Controller('wallet')
export class WalletController {
  constructor(private readonly wallet: WalletService) {}

  // Authenticated wallet and top-up routes.
  @Get()
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Get current user wallet and recent transactions' })
  @ApiOkResponse({ type: WalletDto })
  @ApiUnauthorizedResponse({ description: 'A valid access JWT is required.' })
  getWallet(@Req() request: AuthenticatedRequest) {
    return this.wallet.getWallet(request.authUser.userId);
  }

  @Post('top-ups')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Create a pending wallet top-up and VietQR' })
  @ApiCreatedResponse({ type: WalletTopupDto })
  @ApiBadRequestResponse({ description: 'The top-up amount is invalid.' })
  @ApiUnauthorizedResponse({ description: 'A valid access JWT is required.' })
  createTopup(
    @Req() request: AuthenticatedRequest,
    @Body(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    )
    input: CreateWalletTopupDto,
  ) {
    return this.wallet.createTopup(request.authUser.userId, input);
  }

  @Get('top-ups/:topupId')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Get a wallet top-up status owned by current user' })
  @ApiParam({ name: 'topupId', format: 'uuid' })
  @ApiOkResponse({ type: WalletTopupStatusDto })
  @ApiNotFoundResponse({ description: 'The top-up is missing or not owned.' })
  @ApiUnauthorizedResponse({ description: 'A valid access JWT is required.' })
  getTopup(
    @Req() request: AuthenticatedRequest,
    @Param('topupId', new ParseUUIDPipe()) topupId: string,
  ) {
    return this.wallet.getTopup(request.authUser.userId, topupId);
  }

  // Provider callback; the service verifies raw-body signature and timestamp.
  @Post('webhooks/sepay')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Receive an authenticated SePay transfer event' })
  receiveSePayWebhook(@Req() request: WalletWebhookRequest) {
    return this.wallet.receiveSePayWebhook({
      timestampHeader: this.getHeader(request, 'x-sepay-timestamp'),
      signatureHeader: this.getHeader(request, 'x-sepay-signature'),
      rawBody: request.rawBody,
      payload: request.body,
    });
  }

  private getHeader(request: Request, name: string) {
    const value = request.headers[name];
    return typeof value === 'string' ? value : undefined;
  }
}
