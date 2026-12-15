import {
  Controller,
  Get,
  Header,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthGuard } from '../../auth/auth.guard.js';
import { RolesGuard } from '../../auth/roles.guard.js';
import { Roles } from '../../auth/roles.decorator.js';
import { AdminWalletService } from './admin-wallet.service.js';
import {
  AdminTopupsDto,
  AdminTopupsQueryDto,
  AdminTransactionsDto,
  AdminTransactionsQueryDto,
  AdminWalletOverviewDto,
  AdminWalletQueryDto,
  AdminWalletsDto,
} from './admin-wallet.dto.js';

@ApiTags('Admin Wallet')
@ApiBearerAuth('access-token')
@ApiUnauthorizedResponse({ description: 'Valid JWT required.' })
@ApiForbiddenResponse({ description: 'JWT role admin required.' })
@ApiBadRequestResponse({ description: 'Invalid filters or page.' })
@UseGuards(AuthGuard, RolesGuard)
@Roles('admin')
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }),
)
@Controller('admin/wallet')
export class AdminWalletController {
  constructor(private readonly service: AdminWalletService) {}
  @Get('wallets')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Read wallet balances with ID subquery pagination' })
  @ApiOkResponse({ type: AdminWalletsDto })
  wallets(@Query() query: AdminWalletQueryDto) {
    return this.service.listWallets(query);
  }
  @Get('transactions')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Read wallet ledger without balance mutation' })
  @ApiOkResponse({ type: AdminTransactionsDto })
  transactions(@Query() query: AdminTransactionsQueryDto) {
    return this.service.listTransactions(query);
  }
  @Get('top-ups')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Read top-up status and review-required requests' })
  @ApiOkResponse({ type: AdminTopupsDto })
  topups(@Query() query: AdminTopupsQueryDto) {
    return this.service.listTopups(query);
  }
  @Get('overview')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Count top-ups requiring review' })
  @ApiOkResponse({ type: AdminWalletOverviewDto })
  overview() {
    return this.service.overview();
  }
}
