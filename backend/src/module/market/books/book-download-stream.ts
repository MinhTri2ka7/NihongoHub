import { Readable } from 'node:stream';
import { setTimeout as delay } from 'node:timers/promises';
import { performance } from 'node:perf_hooks';

export const BOOK_DOWNLOAD_RATE = 2 * 1024 * 1024;
export function parseBookRange(
  header: string | undefined,
  size: number,
): { start: number; end: number } | undefined | null {
  if (header === undefined) return undefined;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2])) return null;
  if (!match[1]) {
    const suffix = Number(match[2]);
    return Number.isSafeInteger(suffix) && suffix > 0
      ? { start: Math.max(0, size - suffix), end: size - 1 }
      : null;
  }
  const start = Number(match[1]),
    end = match[2] ? Number(match[2]) : size - 1;
  return Number.isSafeInteger(start) &&
    Number.isSafeInteger(end) &&
    start < size &&
    start <= end
    ? { start, end: Math.min(end, size - 1) }
    : null;
}
export function throttledBookStream(
  source: Readable,
  signal: AbortSignal,
  bytesPerSecond = BOOK_DOWNLOAD_RATE,
) {
  const stopped = new AbortController();
  const transferSignal = AbortSignal.any([signal, stopped.signal]);
  async function* chunks() {
    let target = performance.now();
    try {
      for await (const chunk of source) {
        const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        for (let offset = 0; offset < bytes.length; offset += 65536) {
          transferSignal.throwIfAborted();
          const part = bytes.subarray(
            offset,
            Math.min(bytes.length, offset + 65536),
          );
          // Do not accumulate a burst allowance while a slow receiver applies backpressure.
          target =
            Math.max(target, performance.now()) +
            (part.length * 1000) / bytesPerSecond;
          const wait = target - performance.now();
          if (wait > 0)
            await delay(wait, undefined, { signal: transferSignal });
          yield part;
        }
      }
    } finally {
      source.destroy();
    }
  }
  const iterator = chunks();
  let reading = false;
  const stream = new Readable({
    highWaterMark: 65536,
    read() {
      if (reading) return;
      reading = true;
      void iterator
        .next()
        .then((result) => {
          reading = false;
          if (!this.destroyed) this.push(result.done ? null : result.value);
        })
        .catch((error) => {
          if (!this.destroyed) this.destroy(error as Error);
        });
    },
    destroy(error, done) {
      stopped.abort();
      source.destroy();
      void iterator.return(undefined).catch(() => {});
      done(error);
    },
  });
  const abort = () => {
    source.destroy();
    stream.destroy();
  };
  signal.addEventListener('abort', abort, { once: true });
  stream.once('close', () => {
    signal.removeEventListener('abort', abort);
    source.destroy();
  });
  return stream;
}
