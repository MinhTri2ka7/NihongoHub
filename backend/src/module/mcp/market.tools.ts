import { Injectable } from '@nestjs/common';
import { Tool } from '@nestjs/mcp';
import { z } from 'zod';
import { AdminMarketService } from '../market/admin/admin-market.service.js';
import {
  AdminOrdersQueryDto,
  AdminPageQueryDto,
  AdminProductsQueryDto,
} from '../market/admin/dto/admin-market.dto.js';
import { id, level } from './content.schemas.js';
import { validateMcpInput } from './validate-mcp-input.js';

const page = z.object({
  page: z.number().int().min(1).max(10000).optional(),
  pageSize: z.number().int().min(1).max(100).optional(),
  search: z.string().max(120).optional(),
});
const products = page.extend({
  status: z.enum(['draft', 'published', 'archived']).optional(),
  category: z.enum(['ebook', 'document', 'exam']).optional(),
  level: level.optional(),
});
const orders = page.extend({
  status: z
    .enum(['PENDING_PAYMENT', 'PAID', 'EXPIRED', 'CANCELLED'])
    .optional(),
});
const byId = z.object({ id });
const readOnly = { readOnlyHint: true };

@Injectable()
export class MarketMcpTools {
  constructor(private readonly service: AdminMarketService) {}

  @Tool({
    name: 'market_overview',
    description: 'Đọc thống kê tổng quan chợ.',
    inputSchema: z.object({}),
    scopes: ['market:read'],
    annotations: readOnly,
  })
  overview() {
    return this.service.overview();
  }

  @Tool({
    name: 'market_list_products',
    description: 'Liệt kê sản phẩm trong chợ.',
    inputSchema: products,
    scopes: ['market:read'],
    annotations: readOnly,
  })
  async listProducts(input: z.infer<typeof products>) {
    return this.service.listProducts(
      await validateMcpInput(AdminProductsQueryDto, input),
    );
  }

  @Tool({
    name: 'market_get_product',
    description: 'Đọc chi tiết sản phẩm.',
    inputSchema: byId,
    scopes: ['market:read'],
    annotations: readOnly,
  })
  getProduct(input: z.infer<typeof byId>) {
    return this.service.getProduct(input.id);
  }

  @Tool({
    name: 'market_list_orders',
    description: 'Liệt kê đơn hàng trong chợ.',
    inputSchema: orders,
    scopes: ['market:read'],
    annotations: readOnly,
  })
  async listOrders(input: z.infer<typeof orders>) {
    return this.service.listOrders(
      await validateMcpInput(AdminOrdersQueryDto, input),
    );
  }

  @Tool({
    name: 'market_get_order',
    description: 'Đọc chi tiết đơn hàng.',
    inputSchema: byId,
    scopes: ['market:read'],
    annotations: readOnly,
  })
  getOrder(input: z.infer<typeof byId>) {
    return this.service.getOrder(input.id);
  }

  @Tool({
    name: 'market_audit_logs',
    description: 'Đọc nhật ký quản trị chợ.',
    inputSchema: page,
    scopes: ['market:read'],
    annotations: readOnly,
  })
  async auditLogs(input: z.infer<typeof page>) {
    return this.service.listAudit(
      await validateMcpInput(AdminPageQueryDto, input),
    );
  }
}
