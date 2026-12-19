import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod/v4';
import type { NihongoApi } from '../services/nihongo-api.service.js';

export const id = z.string().uuid();
export const level = z.enum(['N1', 'N2', 'N3', 'N4', 'N5']);
export const status = z.enum(['draft', 'published']);
export const title = z.string().min(1).max(200).regex(/\S/);
export const description = z.string().max(2000);
export const order = z.number().int().min(0).max(1000000);
export const position = order.min(1);
const version = z.iso.datetime({ offset: true });
const query = {
  page: z.number().int().min(1).max(10000).optional(),
  pageSize: z.number().int().min(1).max(100).optional(),
  search: z.string().max(100).optional(),
  status: status.optional(), level: level.optional(),
};

type Shape = z.ZodRawShape;

function register<S extends Shape>(server: McpServer, name: string, description: string, schema: z.ZodObject<S>, readOnly: boolean, run: (args: z.infer<z.ZodObject<S>>) => Promise<unknown>) {
  server.registerTool(name, { description, inputSchema: schema, annotations: { readOnlyHint: readOnly, destructiveHint: !readOnly } }, async (args) => {
    try {
      const result = await run(args as z.infer<z.ZodObject<S>>);
      return { content: [{ type: 'text' as const, text: JSON.stringify(result) }] };
    } catch (error) {
      return { isError: true, content: [{ type: 'text' as const, text: error instanceof Error ? error.message : 'Lỗi API.' }] };
    }
  });
}

function resolvePath(template: string, args: Record<string, unknown>) {
  return template.replace(/:([a-zA-Z]+)/g, (_, key: string) => {
    const value = args[key];
    if (typeof value !== 'string' || !id.safeParse(value).success) throw new Error('ID không hợp lệ.');
    return encodeURIComponent(value);
  });
}

function pathShape(path: string): Record<string, z.ZodString> {
  return Object.fromEntries([...path.matchAll(/:([a-zA-Z]+)/g)].map(match => [match[1], id]));
}

export function registerContent(server: McpServer, api: NihongoApi, name: string, collection: string, data: z.ZodObject<Shape>) {
  const params = pathShape(collection);
  const item = `${collection}/:id`;
  if (api.permissions.contentRead) {
  register(server, `list_${name}`, `Liệt kê ${name} trong admin.`, z.object({ ...params, ...query }), true, async args => {
    const filters = Object.fromEntries(Object.entries(args).filter(([key]) => !(key in params)));
    return api.request('GET', resolvePath(collection, args), undefined, filters);
  });
  register(server, `get_${name}`, `Đọc ${name}, lấy updatedAt trước khi sửa.`, z.object({ ...params, id }), true, async args => api.request('GET', resolvePath(item, args)));
  }
  if (api.permissions.contentWrite) {
  register(server, `create_${name}`, `Tạo ${name} qua API admin.`, z.object({ ...params, data }), false, async args => api.request('POST', resolvePath(collection, args), args.data));
  register(server, `update_${name}`, `Cập nhật ${name}. Gửi đầy đủ nội dung và expectedUpdatedAt từ lần đọc gần nhất.`, z.object({ ...params, id, data: data.extend({ expectedUpdatedAt: version }) }), false, async args => api.request('PUT', resolvePath(item, args), args.data));
  }
}

export function registerRead(server: McpServer, api: NihongoApi, name: string, path: string, filters: Shape = {}) {
  if (!api.permissions.marketRead) return;
  const params = pathShape(path);
  register(server, name, `Đọc ${name} từ Chợ.`, z.object({ ...params, ...filters }), true, async args => {
    const queryValues = Object.fromEntries(Object.entries(args).filter(([key]) => !(key in params)));
    return api.request('GET', resolvePath(path, args), undefined, queryValues);
  });
}

export const marketPage = {
  page: z.number().int().min(1).max(10000).optional(),
  pageSize: z.number().int().min(1).max(100).optional(),
  search: z.string().max(120).optional(),
};
