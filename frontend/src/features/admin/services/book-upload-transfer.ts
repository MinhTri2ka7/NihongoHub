import type { BookUpload } from "../schemas/book-upload.schema";

type Transfer = {
  partUrl: (partNumber: number, signal: AbortSignal) => Promise<string>;
  put: (
    url: string,
    part: Blob,
    signal: AbortSignal,
    progress: (loaded: number) => void,
  ) => Promise<void>;
  progress: (loaded: number) => void;
  signal: AbortSignal;
  retryDelay?: (attempt: number, signal: AbortSignal) => Promise<void>;
};
export async function uploadBookParts(
  session: BookUpload,
  file: File,
  transfer: Transfer,
) {
  const abort = new AbortController(),
    signal = AbortSignal.any([transfer.signal, abort.signal]);
  const completed = new Set(
    session.parts
      .filter(
        (p) =>
          p.sizeBytes ===
          Math.min(
            session.partSize,
            session.sizeBytes - (p.partNumber - 1) * session.partSize,
          ),
      )
      .map((p) => p.partNumber),
  );
  const pending = Array.from(
    { length: session.partCount },
    (_, i) => i + 1,
  ).filter((n) => !completed.has(n));
  let completedBytes = [...completed].reduce(
    (sum, n) =>
      sum +
      Math.min(
        session.partSize,
        session.sizeBytes - (n - 1) * session.partSize,
      ),
    0,
  );
  const active = new Map<number, number>();
  let cursor = 0;
  const report = () =>
    transfer.progress(
      Math.min(
        session.sizeBytes,
        completedBytes + [...active.values()].reduce((a, b) => a + b, 0),
      ),
    );
  report();
  async function worker() {
    while (cursor < pending.length) {
      signal.throwIfAborted();
      const number = pending[cursor++],
        start = (number - 1) * session.partSize,
        part = file.slice(start, Math.min(start + session.partSize, file.size));
      for (let attempt = 0; ; attempt++) {
        signal.throwIfAborted();
        active.set(number, 0);
        report();
        try {
          const url = await transfer.partUrl(number, signal);
          await transfer.put(url, part, signal, (loaded) => {
            active.set(number, Math.min(part.size, Math.max(0, loaded)));
            report();
          });
          active.delete(number);
          completedBytes += part.size;
          report();
          break;
        } catch (error) {
          active.delete(number);
          report();
          if (signal.aborted || attempt >= 2) throw error;
          await transfer.retryDelay?.(attempt + 1, signal);
        }
      }
    }
  }
  try {
    await Promise.all(
      Array.from({ length: Math.min(3, pending.length) }, () =>
        worker().catch((error) => {
          abort.abort();
          throw error;
        }),
      ),
    );
  } finally {
    abort.abort();
  }
}
