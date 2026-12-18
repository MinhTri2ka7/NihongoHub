import assert from "node:assert/strict";
import test from "node:test";
import { uploadBookParts } from "../src/features/admin/services/book-upload-transfer.ts";
import {
  bookUploadSchema,
  bookReadySchema,
  validateBookFile,
} from "../src/features/admin/schemas/book-upload.schema.ts";
import { saveProductSchema } from "../src/features/admin/schemas/admin.schema.ts";
const part = 32 * 1024 ** 2,
  id = "00000000-0000-4000-8000-000000000001";
const session = {
  fileId: id,
  status: "PENDING",
  fileName: "book.pdf",
  contentType: "application/pdf",
  sizeBytes: part * 4 + 7,
  fingerprint: "a".repeat(64),
  partSize: part,
  partCount: 5,
  expiresAt: new Date(Date.now() + 3600000).toISOString(),
  parts: [],
};
const file = {
  size: session.sizeBytes,
  slice: (start, end) => ({ size: end - start, start, end }),
};
test("multipart skips only correctly sized completed parts, renews failed URL, and caps concurrency at three", async () => {
  const urls = [],
    sent = [],
    attempts = new Map();
  let concurrent = 0,
    max = 0,
    lastProgress = 0;
  await uploadBookParts(
    {
      ...session,
      parts: [
        { partNumber: 1, sizeBytes: part },
        { partNumber: 2, sizeBytes: 1 },
      ],
    },
    file,
    {
      signal: new AbortController().signal,
      progress: (n) => (lastProgress = n),
      partUrl: async (number) => {
        urls.push(number);
        return `${number}:${urls.length}`;
      },
      put: async (url, body, _signal, progress) => {
        const number = Number(url.split(":")[0]);
        attempts.set(number, (attempts.get(number) || 0) + 1);
        concurrent++;
        max = Math.max(max, concurrent);
        await new Promise((r) => setTimeout(r, 8));
        concurrent--;
        if (number === 2 && attempts.get(number) === 1) throw Error("network");
        progress(body.size);
        sent.push({ number, ...body });
      },
    },
  );
  assert.equal(urls.filter((n) => n === 1).length, 0);
  assert.equal(urls.filter((n) => n === 2).length, 2);
  assert.equal(max, 3);
  assert.equal(lastProgress, session.sizeBytes);
  assert.equal(sent.find((p) => p.number === 5).size, 7);
});
test("multipart bounded retries stop all workers on terminal failure and honor cancellation", async () => {
  let attempts = 0;
  await assert.rejects(
    uploadBookParts(
      { ...session, sizeBytes: 7, partCount: 1 },
      { size: 7, slice: () => ({ size: 7 }) },
      {
        signal: new AbortController().signal,
        progress: () => {},
        partUrl: async () => {
          attempts++;
          return "url";
        },
        put: async () => {
          throw Error("failed");
        },
      },
    ),
    /failed/,
  );
  assert.equal(attempts, 3);
  const abort = new AbortController();
  abort.abort();
  await assert.rejects(
    uploadBookParts(session, file, {
      signal: abort.signal,
      progress: () => {},
      partUrl: async () => {
        throw Error("should not run");
      },
      put: async () => {},
    }),
  );
});
test("book files enforce approved size/types and multipart response consistency", () => {
  assert.equal(bookReadySchema.safeParse(session).success, false);
  assert.equal(
    bookReadySchema.safeParse({ ...session, status: "READY" }).success,
    true,
  );
  assert.equal(
    validateBookFile({ name: "日本語.epub", size: 5 }),
    "application/epub+zip",
  );
  for (const file of [
    { name: "run.exe", size: 5 },
    { name: "book.pdf", size: 0 },
    { name: "book.pdf", size: 10 * 1024 ** 3 + 1 },
    { name: "../book.pdf", size: 5 },
  ])
    assert.throws(() => validateBookFile(file));
  assert.equal(
    bookUploadSchema.safeParse({ ...session, partCount: 2 }).success,
    false,
  );
});
test("products have exactly one book source and require a valid READY file identifier", () => {
  const base = {
    slug: "book",
    title: "Book",
    japaneseTitle: "",
    category: "ebook",
    level: "N5",
    pages: 1,
    priceVnd: 1,
    stockQuantity: 1,
    description: "",
    contents: [],
    status: "draft",
  };
  assert.equal(
    saveProductSchema.safeParse({
      ...base,
      bookUrl: "https://example.test/book",
    }).success,
    true,
  );
  assert.equal(
    saveProductSchema.safeParse({
      ...base,
      bookUrl: null,
      bookSource: "file",
      bookFileId: id,
    }).success,
    true,
  );
  for (const value of [
    { bookSource: "file", bookFileId: null },
    { bookSource: "file", bookFileId: id, bookUrl: "https://example.test" },
    { bookSource: "url", bookFileId: id },
  ])
    assert.equal(
      saveProductSchema.safeParse({ ...base, ...value }).success,
      false,
    );
});
