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
  Req,
  StreamableFile,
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
  ApiProduces,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthGuard } from '../../auth/auth.guard.js';
import { OAuthScope } from '../../auth/oauth-scope.decorator.js';
import { RolesGuard } from '../../auth/roles.guard.js';
import { Roles } from '../../auth/roles.decorator.js';
import { AdminMarketService } from './admin-market.service.js';
import {
  AdminOrdersQueryDto,
  AdminPageQueryDto,
  AdminProductsQueryDto,
  RequestMarketImageUploadDto,
  SaveAdminProductDto,
} from './dto/admin-market.dto.js';
import {
  AdminAuditPageDto,
  AdminImageReadyDto,
  AdminImageUploadDto,
  AdminOrderDetailDto,
  AdminOrdersDto,
  AdminOverviewDto,
  AdminProductDto,
  AdminProductsDto,
} from './dto/admin-market-response.dto.js';

type AdminRequest = { authUser: { userId: string; role: 'admin' } };

@ApiTags('Admin Market')
@ApiBearerAuth('access-token')
@ApiUnauthorizedResponse({ description: 'A valid access JWT is required.' })
@ApiForbiddenResponse({ description: 'JWT must carry role admin.' })
@ApiBadRequestResponse({ description: 'Invalid input or image.' })
@ApiNotFoundResponse({ description: 'Resource was not found.' })
@ApiConflictResponse({
  description:
    'Concurrent update, duplicate slug or upload is not yet available.',
})
@ApiServiceUnavailableResponse({ description: 'Storage is unavailable.' })
@UseGuards(AuthGuard, RolesGuard)
@Roles('admin')
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }),
)
@Controller('admin/market')
export class AdminMarketController {
  constructor(private readonly service: AdminMarketService) {}

  @OAuthScope('market:read')
  @Get('overview')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Read market admin totals' })
  @ApiOkResponse({ type: AdminOverviewDto })
  overview() {
    return this.service.overview();
  }

  @OAuthScope('market:read')
  @Get('products')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'List products using an ID page subquery' })
  @ApiOkResponse({ type: AdminProductsDto })
  listProducts(@Query() query: AdminProductsQueryDto) {
    return this.service.listProducts(query);
  }

  @OAuthScope('market:read')
  @Get('products/:id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Read any product, including draft and archived' })
  @ApiOkResponse({ type: AdminProductDto })
  getProduct(@Param('id') id: string) {
    return this.service.getProduct(id);
  }

  @Post('products')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Create product and audit entry atomically' })
  @ApiCreatedResponse({ type: AdminProductDto })
  createProduct(@Req() req: AdminRequest, @Body() input: SaveAdminProductDto) {
    return this.service.saveProduct(req.authUser.userId, undefined, input);
  }

  @Put('products/:id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Update product using expectedUpdatedAt and a READY cover',
  })
  @ApiOkResponse({ type: AdminProductDto })
  updateProduct(
    @Req() req: AdminRequest,
    @Param('id') id: string,
    @Body() input: SaveAdminProductDto,
  ) {
    return this.service.saveProduct(req.authUser.userId, id, input);
  }

  @Post('images/upload-url')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Create PENDING image before issuing a presigned PUT URL',
  })
  @ApiCreatedResponse({ type: AdminImageUploadDto })
  requestUpload(
    @Req() req: AdminRequest,
    @Body() input: RequestMarketImageUploadDto,
  ) {
    return this.service.requestImageUpload(req.authUser.userId, input);
  }

  @Post('images/:imageId/confirm')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Verify object in R2 and transition owned image to READY',
  })
  @ApiCreatedResponse({ type: AdminImageReadyDto })
  @ApiGoneResponse({ description: 'Upload expired.' })
  confirmUpload(
    @Req() req: AdminRequest,
    @Param('imageId', new ParseUUIDPipe()) id: string,
  ) {
    return this.service.confirmImage(req.authUser.userId, id);
  }

  @Get('images/:imageId')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiOperation({ summary: 'Preview an owned READY image' })
  @ApiProduces('image/png', 'image/jpeg', 'image/webp')
  @ApiOkResponse({ description: 'Private image stream.' })
  async image(
    @Req() req: AdminRequest,
    @Param('imageId', new ParseUUIDPipe()) id: string,
  ) {
    const image = await this.service.getUploadImage(req.authUser.userId, id);
    return new StreamableFile(image.body, {
      type: image.contentType,
      length: image.contentLength,
      disposition: 'inline',
    });
  }

  @Get('products/:id/cover')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiOperation({ summary: 'Read a draft or published product cover' })
  @ApiOkResponse({ description: 'Private cover image stream.' })
  async cover(@Param('id') id: string) {
    const image = await this.service.getProductCover(id);
    return new StreamableFile(image.body, {
      type: image.contentType,
      length: image.contentLength,
      disposition: 'inline',
    });
  }

  @OAuthScope('market:read')
  @Get('orders')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Read paginated orders before joining details' })
  @ApiOkResponse({ type: AdminOrdersDto })
  orders(@Query() query: AdminOrdersQueryDto) {
    return this.service.listOrders(query);
  }

  @OAuthScope('market:read')
  @Get('orders/:id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Read an order and its saved item snapshots' })
  @ApiOkResponse({ type: AdminOrderDetailDto })
  order(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.getOrder(id);
  }

  @OAuthScope('market:read')
  @Get('audit-logs')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Read market admin mutation audit entries' })
  @ApiOkResponse({ type: AdminAuditPageDto })
  audit(@Query() query: AdminPageQueryDto) {
    return this.service.listAudit(query);
  }
}
