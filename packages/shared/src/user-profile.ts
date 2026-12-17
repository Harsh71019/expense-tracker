import { z } from "zod";

import { PageInfoSchema } from "./pagination.js";

export const DEFAULT_USER_PROFILE = {
  locale: "en-IN",
  timezone: "Asia/Kolkata"
} as const;

export const UserProfileSchema = z.object({
  userId: z.string().min(1),
  displayName: z.string().trim().min(1).max(100),
  locale: z.literal(DEFAULT_USER_PROFILE.locale),
  timezone: z.literal(DEFAULT_USER_PROFILE.timezone),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date()
});

export const UserProfileUpdateSchema = UserProfileSchema.pick({
  displayName: true
});

export const ProfileSetupStatusSchema = z.object({
  hasIncomeProfile: z.boolean(),
  hasProtectionProfile: z.boolean(),
  hasEmergencyReserves: z.boolean(),
  hasApiKeys: z.boolean()
});

export const ProfileOverviewSchema = z.object({
  accountCount: z.number().int().nonnegative(),
  transactionCount: z.number().int().nonnegative(),
  activeRecurringCount: z.number().int().nonnegative(),
  activeApiKeyCount: z.number().int().nonnegative(),
  lastTransactionAt: z.coerce.date().nullable(),
  setup: ProfileSetupStatusSchema
});

export const ProfileActivityItemSchema = z.object({
  id: z.string().uuid(),
  action: z.string().min(1),
  entityId: z.string().min(1),
  at: z.coerce.date(),
  meta: z.record(z.string(), z.unknown()).nullable()
});

export const ListProfileActivityQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(15)
});

export const ProfileActivityPageSchema = z.object({
  items: z.array(ProfileActivityItemSchema),
  pageInfo: PageInfoSchema
});

export type UserProfile = z.infer<typeof UserProfileSchema>;
export type UserProfileUpdate = z.infer<typeof UserProfileUpdateSchema>;
export type ProfileSetupStatus = z.infer<typeof ProfileSetupStatusSchema>;
export type ProfileOverview = z.infer<typeof ProfileOverviewSchema>;
export type ProfileActivityItem = z.infer<typeof ProfileActivityItemSchema>;
export type ListProfileActivityQuery = z.infer<typeof ListProfileActivityQuerySchema>;
export type ProfileActivityPage = z.infer<typeof ProfileActivityPageSchema>;
