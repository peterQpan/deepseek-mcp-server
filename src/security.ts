export const DEEPSEEK_ORIGIN = 'https://chat.deepseek.com';
export const DEEPSEEK_URL = DEEPSEEK_ORIGIN + '/';
export const DEFAULT_CDP_ENDPOINT = 'http://127.0.0.1:9222';

export function validateCdpEndpoint(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('CDP endpoint must be a local HTTP URL with an explicit port.');
  }

  if (url.protocol !== 'http:' ||
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      !url.port || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash) {
    throw new Error('CDP endpoint must be a local HTTP URL with an explicit port.');
  }

  // Resolve localhost to a literal loopback address, not through DNS.
  if (url.hostname === 'localhost') url.hostname = '127.0.0.1';
  return url.origin;
}

export function isDeepSeekPage(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.origin === DEEPSEEK_ORIGIN &&
      !url.username && !url.password;
  } catch {
    return false;
  }
}

export function assertDeepSeekPage(value: string): void {
  if (!isDeepSeekPage(value)) {
    throw new Error('Browser page is outside the permitted DeepSeek origin.');
  }
}
