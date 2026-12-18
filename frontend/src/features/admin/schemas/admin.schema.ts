import { z } from "zod";

export const productSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  japaneseTitle: z.string(),
  category: z.enum(["ebook", "document", "exam"]),
  level: z.enum(["N1", "N2", "N3", "N4", "N5"]),
  pages: z.number().int().positive(),
  priceVnd: z.number().int().nonnegative(),
  stockQuantity: z.number().int().nonnegative(),
  description: z.string(),
  contents: z.array(z.string()),
  bookUrl: z.string().nullable(),
  bookSource: z.enum(["url", "file"]).default("url"),
  bookFileId: z.string().uuid().nullable().default(null),
  status: z.enum(["draft", "published", "archived"]),
  createdAt: z.string(),
  updatedAt: z.string(),
  coverImageId: z.string().nullable(),
});
export type AdminProduct = z.infer<typeof productSchema>;
export const saveProductSchema = productSchema
  .omit({ id: true, createdAt: true, updatedAt: true, coverImageId: true })
  .extend({
    title: z.string().trim().min(1, "Nhập tên sản phẩm.").max(200),
    slug: z
      .string()
      .max(100)
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Slug chỉ gồm chữ thường, số và dấu gạch ngang.",
      ),
    japaneseTitle: z.string().max(200),
    pages: z.number().int().min(1).max(100000),
    priceVnd: z.number().int().min(0).max(2147483647),
    stockQuantity: z.number().int().min(0).max(2147483647),
    description: z.string().max(20000),
    contents: z.array(z.string().max(500)).max(100),
    bookUrl: z
      .union([
        z.literal(""),
        z.null(),
        z
          .string()
          .trim()
          .url("Nhập một URL HTTPS hợp lệ.")
          .refine((value) => new URL(value).protocol === "https:", {
            message: "URL sách phải bắt đầu bằng https://.",
          }),
      ])
      .transform((value) => (value === "" ? null : value))
      .default(null),
    coverImageId: z.string().uuid().optional(),
    expectedUpdatedAt: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    if (
      (value.bookSource === "file" && (!value.bookFileId || value.bookUrl)) ||
      (value.bookSource === "url" && value.bookFileId)
    )
      ctx.addIssue({
        code: "custom",
        message: "Chọn URL hoặc một file sách đã upload hoàn tất.",
      });
  });
export type SaveProduct = z.infer<typeof saveProductSchema>;
export const orderSchema = z.object({
  id: z.string(),
  userId: z.string(),
  buyerEmail: z.string(),
  totalAmountVnd: z.number(),
  status: z.enum(["PENDING_PAYMENT", "PAID", "EXPIRED", "CANCELLED"]),
  paymentMethod: z.enum(["BANK_TRANSFER", "WALLET"]),
  createdAt: z.string(),
  paidAt: z.string().nullable(),
});
export const orderDetailSchema = orderSchema.extend({
  items: z.array(
    z.object({
      productId: z.string(),
      productTitle: z.string(),
      quantity: z.number(),
      unitPriceVnd: z.number(),
      lineTotalVnd: z.number(),
    }),
  ),
});
export type AdminOrder = z.infer<typeof orderSchema>;
export type AdminOrderDetail = z.infer<typeof orderDetailSchema>;
export const auditSchema = z.object({
  id: z.string(),
  actorEmail: z.string(),
  action: z.enum(["PRODUCT_CREATED", "PRODUCT_UPDATED"]),
  productId: z.string(),
  productTitle: z.string(),
  createdAt: z.string(),
});
export const walletSchema = z.object({
  id: z.string(),
  userId: z.string(),
  email: z.string(),
  balanceVnd: z.number(),
  updatedAt: z.string(),
});
export const transactionSchema = z.object({
  id: z.string(),
  userId: z.string(),
  email: z.string(),
  type: z.enum(["CREDIT", "DEBIT"]),
  amountVnd: z.number(),
  balanceAfterVnd: z.number(),
  topupId: z.string().nullable(),
  marketOrderId: z.string().nullable(),
  createdAt: z.string(),
});
export const topupSchema = z.object({
  id: z.string(),
  userId: z.string(),
  email: z.string(),
  paymentCode: z.string(),
  amountVnd: z.number(),
  status: z.enum(["PENDING", "PAID", "REVIEW_REQUIRED"]),
  createdAt: z.string(),
  paidAt: z.string().nullable(),
});
export const overviewSchema = z.object({
  products: z.number(),
  published: z.number(),
  draft: z.number(),
  paidOrders: z.number(),
  revenueVnd: z.string().regex(/^\d+$/),
});
export const walletOverviewSchema = z.object({ reviewRequired: z.number() });
export const imageUploadSchema = z.object({
  imageId: z.string().uuid(),
  status: z.literal("PENDING"),
  uploadUrl: z.url(),
  headers: z.record(z.string(), z.string()),
  expiresAt: z.string(),
});
export const imageReadySchema = z.object({
  imageId: z.string().uuid(),
  status: z.literal("READY"),
  imagePath: z.string(),
});
export const pageSchema = <T extends z.ZodType>(item: T) =>
  z.object({
    items: z.array(item),
    total: z.number().int().nonnegative(),
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
  });
export type AdminPage<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
};
