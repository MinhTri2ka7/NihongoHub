import type { TokenProvider } from './backend-session.js';

export class DelegatedTokenProvider implements TokenProvider {
  private access?: { token: string; expiresAt: number };
  private pending?: Promise<string>;

  constructor(private readonly config: {
    issuer: string; clientId: string; clientSecret: string; subjectToken: string; timeoutMs: number;
  }) {}

  invalidate(token: string) {
    if (this.access?.token === token) this.access = undefined;
  }

  async getToken(): Promise<string> {
    if (this.access && this.access.expiresAt > Date.now() + 10_000) return this.access.token;
    if (!this.pending) this.pending = this.exchange().finally(() => { this.pending = undefined; });
    return this.pending;
  }

  private async exchange(): Promise<string> {
    const body = new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:token-exchange',
      subject_token: this.config.subjectToken,
      subject_token_type: 'urn:ietf:params:oauth:token-type:access_token',
      audience: `${this.config.issuer}/oauth/admin-api`,
    });
    const credentials = Buffer.from(`${this.config.clientId}:${this.config.clientSecret}`).toString('base64');
    let response: Response;
    try {
      response = await fetch(`${this.config.issuer}/oauth/token`, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(this.config.timeoutMs),
        headers: { Authorization: `Basic ${credentials}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
    } catch {
      throw new Error('Không kết nối được dịch vụ cấp quyền Nihongo.');
    }
    if (!response.ok) throw new Error('Nihongo từ chối quyền truy cập. Hãy đăng nhập lại.');
    const data = await response.json() as { access_token?: unknown; expires_in?: unknown; token_type?: unknown };
    if (typeof data.access_token !== 'string' || !data.access_token ||
      typeof data.expires_in !== 'number' || !Number.isFinite(data.expires_in) ||
      data.expires_in <= 0 || data.expires_in > 300 || data.token_type !== 'Bearer') {
      throw new Error('Phản hồi cấp quyền Nihongo không hợp lệ.');
    }
    this.access = { token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
    return this.access.token;
  }
}
