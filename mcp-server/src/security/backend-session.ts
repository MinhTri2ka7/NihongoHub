import { adminAuthorization } from './auth.js';

export interface TokenProvider {
  getToken(): Promise<string>;
  invalidate(token: string): void;
}

export class StaticTokenProvider implements TokenProvider {
  constructor(private readonly token?: string) {}
  async getToken() {
    adminAuthorization(this.token);
    return this.token!.trim();
  }
  invalidate() {}
}

// One refresh at a time because Nihongo rotates the refresh cookie on every use.
export class ServiceAccountProvider implements TokenProvider {
  private access?: { token: string; expiresAt: number };
  private refreshCookie?: string;
  private pending?: Promise<string>;

  constructor(private readonly config: {
    apiUrl: string; email: string; password: string; origin: string; timeoutMs: number;
  }) {}

  invalidate(token: string) {
    if (this.access?.token === token) this.access = undefined;
  }

  async getToken(): Promise<string> {
    if (this.access && this.access.expiresAt > Date.now() + 30_000) return this.access.token;
    if (!this.pending) this.pending = this.renew().finally(() => { this.pending = undefined; });
    return this.pending;
  }

  private async renew(): Promise<string> {
    if (this.refreshCookie) {
      const cookie = this.refreshCookie;
      this.refreshCookie = undefined;
      const response = await this.post('/auth/refresh', undefined, cookie);
      if (response.status !== 401) return this.accept(response);
      this.refreshCookie = undefined;
    }
    const response = await this.post('/auth/login', { email: this.config.email, password: this.config.password });
    return this.accept(response);
  }

  private async post(path: string, body?: unknown, cookie?: string) {
    try {
      return await fetch(new URL(path, this.config.apiUrl), {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(this.config.timeoutMs),
        headers: { 'Content-Type': 'application/json', Origin: this.config.origin, ...(cookie ? { Cookie: cookie } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch { throw new Error('Không kết nối được dịch vụ đăng nhập Nihongo.'); }
  }

  private async accept(response: Response): Promise<string> {
    if (!response.ok) throw new Error(`Đăng nhập dịch vụ Nihongo thất bại (${response.status}). Kiểm tra tài khoản và Origin được phép.`);
    const cookie = response.headers.getSetCookie().find(value => value.startsWith('refreshToken='))?.split(';', 1)[0];
    const data = await response.json() as { accessToken?: unknown; expiresIn?: unknown };
    if (!cookie || typeof data.accessToken !== 'string' || typeof data.expiresIn !== 'number' || data.expiresIn <= 0) {
      this.refreshCookie = undefined;
      throw new Error('Phản hồi đăng nhập Nihongo không hợp lệ.');
    }
    this.refreshCookie = cookie;
    this.access = { token: data.accessToken, expiresAt: Date.now() + data.expiresIn * 1000 };
    return this.access.token;
  }
}
