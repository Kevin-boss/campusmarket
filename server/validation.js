import { z } from 'zod';

const text = (max) => z.string().trim().min(1).max(max);
export const registerSchema = z.object({ name: text(80), email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()), password: z.string().min(12).max(128), phone: z.string().trim().regex(/^\+?[0-9 ()-]{7,24}$/).optional() }).strict();
export const loginSchema = z.object({ email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()), password: z.string().min(1).max(128) }).strict();
export const profileSchema = z.object({ name: text(80), phone: z.string().trim().regex(/^\+?[0-9 ()-]{7,24}$/).optional() }).strict();
export const listingSchema = z.object({ title: text(120), description: text(1000), category: z.enum(['Study tools', 'Books', 'Furniture', 'Accessories', 'Housing', 'Other']), priceXaf: z.number().int().min(100).max(5_000_000), stock: z.number().int().min(1).max(100) }).strict();
export const orderSchema = z.object({ listingId: z.string().uuid(), quantity: z.number().int().min(1).max(20) }).strict();
export const idSchema = z.string().uuid();
export const listingQuerySchema = z.object({ q: z.string().trim().max(100).optional().default(''), category: z.string().trim().max(30).optional().default(''), page: z.coerce.number().int().min(1).max(1000).optional().default(1), per_page: z.coerce.number().int().min(1).transform((value) => Math.min(value, 50)).optional().default(12) }).strict();
export const previewSchema = z.object({ url: z.string().url().startsWith('https://').max(300) }).strict();

export function parse(schema, input) {
  const result = schema.safeParse(input);
  return result.success ? { value: result.data } : { error: result.error.flatten() };
}

export function isAllowedPreviewHost(url) {
  const host = new URL(url).hostname.toLowerCase();
  const allowList = (process.env.PREVIEW_ALLOWED_HOSTS || '').split(',').map((value) => value.trim().toLowerCase()).filter(Boolean);
  return allowList.includes(host);
}
