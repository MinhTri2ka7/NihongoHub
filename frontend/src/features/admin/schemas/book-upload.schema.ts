import { z } from "zod";
export const BOOK_MAX_BYTES = 10 * 1024 ** 3;
export const bookUploadSchema = z
  .object({
    fileId: z.string().uuid(),
    status: z.enum([
      "PENDING",
      "COMPLETING",
      "ABORTING",
      "READY",
      "ABORTED",
      "REJECTED",
      "EXPIRED",
    ]),
    fileName: z.string(),
    contentType: z.string(),
    sizeBytes: z.number().int().positive().max(BOOK_MAX_BYTES),
    fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
    partSize: z.literal(32 * 1024 ** 2),
    partCount: z.number().int().min(1).max(320),
    expiresAt: z.string(),
    parts: z
      .array(
        z.object({
          partNumber: z.number().int().min(1).max(320),
          sizeBytes: z.number().int().positive(),
        }),
      )
      .max(320),
  })
  .refine(
    (v) => v.partCount === Math.ceil(v.sizeBytes / v.partSize),
    "Số part không hợp lệ.",
  );
export type BookUpload = z.infer<typeof bookUploadSchema>;
export const bookReadySchema = bookUploadSchema.refine(
  (value) => value.status === "READY",
  "File chưa được xác nhận READY.",
);
export const bookPartUrlSchema = z.object({
  partNumber: z.number().int().positive(),
  uploadUrl: z.url().refine((v) => new URL(v).protocol === "https:"),
  expiresAt: z.string(),
});
export const bookFileTypes: Record<string, string> = {
  pdf: "application/pdf",
  epub: "application/epub+zip",
  zip: "application/zip",
};
export function validateBookFile(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (
    !bookFileTypes[extension] ||
    file.size <= 0 ||
    file.size > BOOK_MAX_BYTES ||
    file.name.length > 200 ||
    /[\x00-\x1f\x7f/\\]/.test(file.name)
  )
    throw Error("Chọn PDF, EPUB hoặc ZIP có nội dung, tối đa 10 GiB.");
  return bookFileTypes[extension];
}
