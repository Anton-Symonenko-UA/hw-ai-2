import { z } from "zod";
import { MediaStatus, MediaType } from "../../generated/prisma/enums.ts";

export const mediaTypeSchema = z.enum(MediaType);
export const mediaStatusSchema = z.enum(MediaStatus);

const titleSchema = z.string().trim().min(1).max(100);

export const ratingSchema = z.number().int().min(1).max(5);

export const createMediaSchema = z.strictObject({
  title: titleSchema,
  type: mediaTypeSchema,
  status: mediaStatusSchema.default("planned"),
  rating: ratingSchema.optional(),
});

export const updateMediaSchema = z
  .strictObject({
    title: titleSchema.optional(),
    type: mediaTypeSchema.optional(),
    status: mediaStatusSchema.optional(),
    rating: ratingSchema.optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, {
    error: "At least one field is required",
    // Skip when the body already has other errors, such as unknown fields.
    when: (payload) => payload.issues.length === 0,
  });

// A repeated query param arrives as an array, which `z.string` rejects.
// The value is case-insensitive.
function singleLowercaseParam(name: string) {
  return z.string({ error: `${name} must be given once` }).toLowerCase();
}

export const listMediaQuerySchema = z
  .object({
    status: mediaStatusSchema.optional(),
    type: singleLowercaseParam("type").pipe(mediaTypeSchema).optional(),
    page: z.coerce.number().int().min(1).default(1),
    perPage: z.coerce.number().int().min(1).max(100).default(20),
    sort: singleLowercaseParam("sort")
      .pipe(z.enum(["rating"]))
      .optional(),
    order: singleLowercaseParam("order")
      .pipe(z.enum(["asc", "desc"]))
      .optional(),
  })
  .refine((query) => query.order === undefined || query.sort !== undefined, {
    path: ["order"],
    error: "order requires sort=rating",
  });

export const mediaIdParamsSchema = z.object({
  id: z.coerce.number().int().min(1).max(2147483647),
});

export type MediaStatusValue = z.infer<typeof mediaStatusSchema>;
export type CreateMediaInput = z.infer<typeof createMediaSchema>;
export type UpdateMediaInput = z.infer<typeof updateMediaSchema>;
export type ListMediaQuery = z.infer<typeof listMediaQuerySchema>;
export type MediaIdParams = z.infer<typeof mediaIdParamsSchema>;
