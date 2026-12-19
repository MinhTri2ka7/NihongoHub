export function adminAuthorization(token?: string): Record<string, string> {
  if (!token?.trim()) throw new Error('Thiếu NIHONGO_ACCESS_TOKEN. Hãy cấu hình access JWT của tài khoản admin.');
  return { Authorization: `Bearer ${token.trim()}` };
}
