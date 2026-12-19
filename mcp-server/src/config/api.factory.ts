import { readConfig } from './env.config.js';
import { ServiceAccountProvider, StaticTokenProvider } from '../security/backend-session.js';
import { NihongoApi, type ToolPermissions } from '../services/nihongo-api.service.js';

export function createApi(permissions: ToolPermissions, requireServiceAccount = false) {
  const config = readConfig();
  const email = process.env.NIHONGO_SERVICE_EMAIL?.trim();
  const password = process.env.NIHONGO_SERVICE_PASSWORD;
  const origin = process.env.NIHONGO_AUTH_ORIGIN?.trim();
  if (email && password && origin) {
    const url = new URL(origin);
    if (url.origin !== origin || !['http:', 'https:'].includes(url.protocol)) {
      throw new Error('NIHONGO_AUTH_ORIGIN phải là origin hợp lệ, không có đường dẫn.');
    }
    return new NihongoApi(config, new ServiceAccountProvider({
      apiUrl: config.NIHONGO_API_URL, email, password, origin, timeoutMs: config.NIHONGO_TIMEOUT_MS
    }), permissions);
  }
  if (requireServiceAccount || email || password || origin) {
    throw new Error('Cần NIHONGO_SERVICE_EMAIL, NIHONGO_SERVICE_PASSWORD và NIHONGO_AUTH_ORIGIN.');
  }
  return new NihongoApi(config, new StaticTokenProvider(config.NIHONGO_ACCESS_TOKEN), permissions);
}
