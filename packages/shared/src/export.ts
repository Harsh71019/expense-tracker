import { z } from "zod";

import { TransactionFiltersSchema } from "./transaction.js";

export const ExportCsvQuerySchema = TransactionFiltersSchema;

export const ExportPreviewSchema = z.object({
  rowCount: z.number().int().min(0),
  earliestOccurredAt: z.coerce.date().nullable(),
  latestOccurredAt: z.coerce.date().nullable(),
  totalInflowMinor: z.number().int().min(0),
  totalOutflowMinor: z.number().int().min(0)
});

export type ExportCsvQuery = z.infer<typeof ExportCsvQuerySchema>;
export type ExportPreview = z.infer<typeof ExportPreviewSchema>;
