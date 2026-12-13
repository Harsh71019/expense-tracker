import { z } from "zod";

import { AccountIdSchema } from "./account.js";
import { CategoryIdSchema } from "./category.js";
import { TransactionTypeSchema } from "./transaction.js";

export const QuickPresetItemSchema = z.object({
  id: z.string(),
  type: TransactionTypeSchema,
  description: z.string(),
  amountMinor: z.number().int().positive(),
  accountId: AccountIdSchema,
  accountName: z.string(),
  categoryId: CategoryIdSchema.nullable(),
  categoryName: z.string().nullable(),
  frequencyCount: z.number().int().min(1)
});

export const QuickPresetsResponseSchema = z.object({
  presets: z.array(QuickPresetItemSchema)
});

export type QuickPresetItem = z.infer<typeof QuickPresetItemSchema>;
export type QuickPresetsResponse = z.infer<typeof QuickPresetsResponseSchema>;
