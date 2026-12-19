import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod/v4';
import type { NihongoApi } from '../../services/nihongo-api.service.js';
import { level, marketPage, registerRead } from '../content-tools.js';

export function registerMarketTools(server: McpServer, api: NihongoApi) {
  registerRead(server, api, 'market_overview', '/admin/market/overview');
  registerRead(server, api, 'market_list_products', '/admin/market/products', {
    ...marketPage, status: z.enum(['draft', 'published', 'archived']).optional(),
    category: z.enum(['ebook', 'document', 'exam']).optional(), level: level.optional(),
  });
  registerRead(server, api, 'market_get_product', '/admin/market/products/:id');
  registerRead(server, api, 'market_list_orders', '/admin/market/orders', {
    ...marketPage, status: z.enum(['PENDING_PAYMENT', 'PAID', 'EXPIRED', 'CANCELLED']).optional(),
  });
  registerRead(server, api, 'market_get_order', '/admin/market/orders/:id');
  registerRead(server, api, 'market_audit_logs', '/admin/market/audit-logs', marketPage);
}
