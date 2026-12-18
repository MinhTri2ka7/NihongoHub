export const BOOK_MAX_BYTES = 10 * 1024 ** 3;
export const BOOK_PART_SIZE = 32 * 1024 ** 2;
export const BOOK_SESSION_MS = 24 * 60 * 60 * 1000;
export const BOOK_PART_URL_SECONDS = 15 * 60;
export const BOOK_LEASE_MS = 180_000;
export const BOOK_TYPES: Readonly<Record<string, string>> = {
  pdf: 'application/pdf',
  epub: 'application/epub+zip',
  zip: 'application/zip',
};
