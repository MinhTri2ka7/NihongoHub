import {
  Body,
  Controller,
  Get,
  Headers,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  StreamableFile,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiConflictResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { CreateMarketOrderDto } from './dto/create-market-order.dto.js';
import { MarketOrderDto } from './dto/market-order.dto.js';
import { MarketPurchasesDto } from './dto/market-purchase.dto.js';
import {
  MarketProductsDto,
  MarketProductDto,
} from './dto/market-product.dto.js';
import { MarketService } from './market.service.js';

const errorResponseSchema = {
  type: 'object',
  required: ['code', 'message', 'details', 'requestId'],
  properties: {
    code: { type: 'string' },
    message: { type: 'string' },
    details: { type: 'array', items: { type: 'string' } },
    requestId: { type: 'string' },
  },
};

@ApiTags('Market')
@Controller('market')
export class MarketController {
  constructor(private readonly market: MarketService) {}

  // Public catalog routes.
  @Get('products')
  @ApiOperation({ summary: 'List published NihongoHub market products' })
  @ApiOkResponse({ type: MarketProductsDto })
  listPublishedProducts() {
    return this.market.listPublishedProducts();
  }

  @Get('products/:slug')
  @ApiOperation({ summary: 'Get a published market product by slug' })
  @ApiParam({ name: 'slug' })
  @ApiOkResponse({ type: MarketProductDto })
  @ApiNotFoundResponse({
    description: 'The product is missing or not published.',
    schema: errorResponseSchema,
  })
  getPublishedProduct(@Param('slug') slug: string) {
    return this.market.getPublishedProduct(slug);
  }

  @Get('products/:slug/images/:imageId')
  @Header(
    'Cache-Control',
    'public, max-age=86400, stale-while-revalidate=604800',
  )
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiOperation({ summary: 'Stream a published market product image from R2' })
  @ApiParam({ name: 'slug' })
  @ApiParam({ name: 'imageId', format: 'uuid' })
  @ApiProduces('image/svg+xml', 'image/png', 'image/jpeg', 'image/webp')
  @ApiOkResponse({ description: 'Product image stream.' })
  @ApiNotFoundResponse({
    description: 'The product image was not found.',
    schema: errorResponseSchema,
  })
  @ApiServiceUnavailableResponse({
    description: 'R2 is unavailable or returned an unsupported image.',
    schema: errorResponseSchema,
  })
  async getPublishedProductImage(
    @Param('slug') slug: string,
    @Param('imageId') imageId: string,
  ) {
    const image = await this.market.getPublishedProductImage(slug, imageId);
    return new StreamableFile(image.body, {
      type: image.contentType,
      length: image.contentLength,
      disposition: 'inline',
    });
  }

  // Authenticated purchase and order history routes.
  @Post('orders')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Purchase market products using wallet balance' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'UUID identifying this checkout intent; reuse it for retries.',
  })
  @ApiCreatedResponse({ type: MarketOrderDto })
  @ApiBadRequestResponse({
    description: 'Invalid cart or unavailable products.',
  })
  @ApiUnauthorizedResponse({ description: 'A valid access JWT is required.' })
  @ApiConflictResponse({
    description:
      'Wallet funds or product stock are insufficient, or this key was recently submitted.',
  })
  async createOrder(
    @Req() request: Request & { authUser: { userId: string } },
    @Headers('idempotency-key') idempotencyKey: string,
    @Body(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    )
    input: CreateMarketOrderDto,
  ) {
    const validatedIdempotencyKey = await new ParseUUIDPipe().transform(
      idempotencyKey,
      {
        type: 'custom',
        metatype: String,
        data: 'idempotency-key',
      },
    );
    return this.market.createOrder(
      request.authUser.userId,
      input,
      validatedIdempotencyKey!,
    );
  }

  @Get('orders/:orderId')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Get a market order owned by the current user' })
  @ApiParam({ name: 'orderId', format: 'uuid' })
  @ApiOkResponse({ type: MarketOrderDto })
  @ApiBadRequestResponse({ description: 'The order ID is not a UUID.' })
  @ApiNotFoundResponse({
    description: 'The order is missing or belongs to another user.',
  })
  @ApiUnauthorizedResponse({ description: 'A valid access JWT is required.' })
  getOrder(
    @Req() request: Request & { authUser: { userId: string } },
    @Param('orderId', new ParseUUIDPipe()) orderId: string,
  ) {
    return this.market.getOrder(request.authUser.userId, orderId);
  }

  @Get('purchases')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('access-token')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'List purchased books owned by the current user' })
  @ApiOkResponse({ type: MarketPurchasesDto })
  @ApiUnauthorizedResponse({ description: 'A valid access JWT is required.' })
  getPurchases(@Req() request: Request & { authUser: { userId: string } }) {
    return this.market.getPurchases(request.authUser.userId);
  }
}
