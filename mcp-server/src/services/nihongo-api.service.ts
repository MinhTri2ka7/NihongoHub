import { readConfig } from '../config/env.config.js';
import { adminAuthorization } from '../security/auth.js';
import { StaticTokenProvider, type TokenProvider } from '../security/backend-session.js';

export interface ToolPermissions { contentRead: boolean; contentWrite: boolean; marketRead: boolean }
const allPermissions: ToolPermissions = { contentRead: true, contentWrite: true, marketRead: true };

export class NihongoApi {
  constructor(private readonly config = readConfig(),
    private readonly tokens: TokenProvider = new StaticTokenProvider(config.NIHONGO_ACCESS_TOKEN),
    readonly permissions: ToolPermissions = allPermissions) {}

  withPermissions(permissions: ToolPermissions) {
    return new NihongoApi(this.config, this.tokens, permissions);
  }

  async request(method: 'GET' | 'POST' | 'PUT', path: string, body?: unknown, query?: Record<string, unknown>) {
    const url = new URL(path, this.config.NIHONGO_API_URL);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    let response: Response;
    const token = await this.tokens.getToken();
    const send = (access: string) => fetch(url, {
      method,
      headers: { ...adminAuthorization(access), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(this.config.NIHONGO_TIMEOUT_MS), redirect: 'error',
    });
    try {
      response = await send(token);
      if (response.status === 401) {
        this.tokens.invalidate(token);
        const next = await this.tokens.getToken();
        if (next !== token) response = await send(next);
      }
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('Thiếu NIHONGO_ACCESS_TOKEN')) throw error;
      throw new Error(method === 'GET' ? 'Không kết nối được API Nihongo.' : 'Mất phản hồi khi ghi. Hãy đọc lại dữ liệu trước khi thử lại.');
    }
    if (!response.ok) {
      const messages: Record<number, string> = {
        400: 'Dữ liệu không hợp lệ', 401: 'JWT hết hạn hoặc không hợp lệ',
        403: 'Tài khoản không có quyền admin', 404: 'Không tìm thấy nội dung',
        409: 'Dữ liệu đã thay đổi hoặc bị trùng. Hãy đọc lại trước khi cập nhật',
      };
      throw new Error(`API ${response.status}: ${messages[response.status] ?? 'Yêu cầu thất bại'}`);
    }
    try { return await response.json(); }
    catch { throw new Error(method === 'GET' ? 'Phản hồi API không hợp lệ.' : 'Không đọc được phản hồi ghi. Hãy kiểm tra dữ liệu trước khi thử lại.'); }
  }
}
