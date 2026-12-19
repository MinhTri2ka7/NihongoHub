export function getOAuthRequestId(value: unknown): string | undefined {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value)
    ? value
    : undefined;
}

export function getOAuthCallbackUrl(value: string): string {
  const destination = new URL(value);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(destination.hostname);
  if (destination.username || destination.password || destination.hash ||
      !(destination.protocol === 'https:' || (destination.protocol === 'http:' && loopback))) {
    throw new Error('INVALID_OAUTH_CALLBACK');
  }
  return destination.toString();
}
