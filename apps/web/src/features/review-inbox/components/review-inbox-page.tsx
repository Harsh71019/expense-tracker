"use client";

import {
  ReviewInboxPageSchema,
  type ReviewInboxPage as ReviewInboxPageData,
  type ReviewInboxSummary,
  type ReviewItem,
  type ReviewItemDismissReason,
  type ReviewItemFeedbackAction
} from "@treasury-ops/shared";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import {
  AnimatedList,
  AnimatedListItem,
  BorderGlow,
  CountUp,
  RubberSegment,
  SpotlightCard
} from "@/components/bits";
import { Button } from "@/components/ui";
import Link from "next/link";
import { apiClient } from "@/lib/api/client";
import { toAppError } from "@/lib/api/problem";
import { generateRequestId } from "@/lib/request-id";
import { toast } from "@/lib/toast";

import {
  REVIEW_INBOX_PAGE_LIMIT,
  toApiSourceType,
  type ReviewInboxFilters
} from "../model/filters";
import { ReviewInboxEmpty } from "./review-inbox-empty";
import { ReviewItemCard } from "./review-item-card";

interface ReviewInboxPageProps {
  readonly initialPage: ReviewInboxPageData;
  readonly summary: ReviewInboxSummary | null;
  readonly filters: ReviewInboxFilters;
}

export function ReviewInboxPage({
  initialPage,
  summary,
  filters
}: ReviewInboxPageProps): ReactNode {
  const router = useRouter();
  const searchParams = useSearchParams();
  const filterKey = `${filters.filter}:${filters.status}`;
  const [items, setItems] = useState<readonly ReviewItem[]>(initialPage.items);
  const [nextCursor, setNextCursor] = useState<string | null>(initialPage.nextCursor);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  useEffect(() => {
    setItems(initialPage.items);
    setNextCursor(initialPage.nextCursor);
  }, [filterKey, initialPage]);

  function updateQuery(params: Partial<Record<string, string>>): void {
    const nextParams = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === "") {
        nextParams.delete(key);
      } else {
        nextParams.set(key, value);
      }
    }
    router.push(`/review?${nextParams.toString()}`);
  }

  async function handleSync(): Promise<void> {
    setIsSyncing(true);
    try {
      const result = await apiClient.POST("/v1/review-inbox/sync");
      if (result.error !== undefined) throw toAppError(result.error, result.response.status);
      router.refresh();
      toast.success("Review inbox synced");
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Could not sync review items. Try again.";
      toast.error(message);
    } finally {
      setIsSyncing(false);
    }
  }

  async function handleDismiss(itemId: string, reason: ReviewItemDismissReason): Promise<void> {
    const idempotencyKey = generateRequestId();
    try {
      const result = await apiClient.POST("/v1/review-inbox/{id}/dismiss", {
        params: {
          path: { id: itemId },
          header: { "Idempotency-Key": idempotencyKey }
        },
        body: { reason }
      });
      if (result.error !== undefined) throw toAppError(result.error, result.response.status);
      if (!result.data?.item) {
        toast.error("Could not dismiss this review item.");
        return;
      }
      setItems((prev) => prev.filter((item) => item.id !== itemId));
      router.refresh();
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Could not dismiss this review item.";
      toast.error(message);
    }
  }

  async function handleFeedback(
    itemId: string,
    action: ReviewItemFeedbackAction,
    rating: number,
    notes?: string
  ): Promise<void> {
    const idempotencyKey = generateRequestId();
    const body =
      notes !== undefined
        ? { action, feedbackRating: rating, notes }
        : { action, feedbackRating: rating };

    try {
      const result = await apiClient.POST("/v1/review-inbox/{id}/feedback", {
        params: {
          path: { id: itemId },
          header: { "Idempotency-Key": idempotencyKey }
        },
        body
      });
      if (result.error !== undefined) throw toAppError(result.error, result.response.status);
      if (!result.data?.item) {
        toast.error("Could not submit feedback for this review item.");
        return;
      }
      setItems((prev) => prev.filter((item) => item.id !== itemId));
      router.refresh();
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Could not submit feedback for this review item.";
      toast.error(message);
    }
  }

  async function handleLoadMore(): Promise<void> {
    if (!nextCursor) return;

    setIsLoadingMore(true);
    try {
      const sourceType = toApiSourceType(filters.filter);
      const query: {
        limit: number;
        status: typeof filters.status;
        cursor: string;
        sourceType?: NonNullable<typeof sourceType>;
      } = {
        limit: REVIEW_INBOX_PAGE_LIMIT,
        status: filters.status,
        cursor: nextCursor
      };
      if (sourceType !== undefined) {
        query.sourceType = sourceType;
      }

      const result = await apiClient.GET("/v1/review-inbox", { params: { query } });
      if (result.error !== undefined) throw toAppError(result.error, result.response.status);
      const parsed = ReviewInboxPageSchema.safeParse(result.data);
      if (!parsed.success) throw toAppError(undefined, result.response.status);

      setItems((prev) => {
        const existingIds = new Set(prev.map((item) => item.id));
        const appended = parsed.data.items.filter((item) => !existingIds.has(item.id));
        return [...prev, ...appended];
      });
      setNextCursor(parsed.data.nextCursor);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Could not load more review items.";
      toast.error(message);
    } finally {
      setIsLoadingMore(false);
    }
  }

  return (
    <div className="space-y-5 pb-12">
      <BorderGlow className="w-full">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="font-mono text-2xs font-semibold tracking-[1.4px] text-foreground-muted uppercase">
              Review &amp; triage
            </p>
            <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
              Personal Review Inbox
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/category-rules"
              className="inline-flex min-h-9 items-center rounded-full border border-line bg-surface-muted/45 px-3.5 py-1.5 text-xs font-semibold text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground"
            >
              Auto-Match Rules
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={handleSync}
              disabled={isSyncing}
              className="h-9 gap-1.5 rounded-full border-line bg-surface-muted/60 px-4 text-xs font-medium hover:border-line-strong"
            >
              {isSyncing ? "Syncing..." : "Sync review items ↻"}
            </Button>
          </div>
        </div>
      </BorderGlow>

      {summary ? (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          <SpotlightCard spotlightColor="var(--color-accent)" className="p-5">
            <p className="font-mono text-2xs uppercase tracking-wider text-foreground-muted">
              Active Items
            </p>
            <p className="tnum mt-1.5 font-mono text-2xl font-bold text-foreground">
              <CountUp value={summary.activeCount} />
            </p>
            <p className="mt-0.5 text-2xs text-foreground-muted">Unreviewed advisory prompts</p>
          </SpotlightCard>
          <SpotlightCard spotlightColor="var(--color-chart-3)" className="p-5">
            <p className="font-mono text-2xs uppercase tracking-wider text-foreground-muted">
              Highest Urgency
            </p>
            <p className="tnum mt-1.5 font-mono text-2xl font-bold text-foreground">
              {summary.highestPriorityScore !== null ? (
                <CountUp
                  value={summary.highestPriorityScore}
                  format={(v: number) => `${Math.round(v)} bps`}
                />
              ) : (
                "None"
              )}
            </p>
            <p className="mt-0.5 text-2xs text-foreground-muted">Priority factor score</p>
          </SpotlightCard>
          <SpotlightCard spotlightColor="var(--color-chart-2)" className="p-5">
            <p className="font-mono text-2xs uppercase tracking-wider text-foreground-muted">
              Categories to Review
            </p>
            <p className="tnum mt-1.5 font-mono text-2xl font-bold text-foreground">
              <CountUp value={summary.categorySuggestionCount} />
            </p>
            <p className="mt-0.5 text-2xs text-foreground-muted">Uncertain category predictions</p>
          </SpotlightCard>
          <SpotlightCard spotlightColor="var(--color-chart-4)" className="p-5">
            <p className="font-mono text-2xs uppercase tracking-wider text-foreground-muted">
              Recurring &amp; Changes
            </p>
            <p className="tnum mt-1.5 font-mono text-2xl font-bold text-foreground">
              <CountUp value={summary.recurringStreamCount + summary.recurringChangeCount} />
            </p>
            <p className="mt-0.5 text-2xs text-foreground-muted">Stream shifts &amp; candidates</p>
          </SpotlightCard>
        </div>
      ) : null}

      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-3xl p-3.5 sm:px-4">
        <RubberSegment
          role="tablist"
          ariaLabel="Review item sources"
          value={filters.filter}
          onChange={(nextFilter) => updateQuery({ filter: nextFilter, cursor: undefined })}
          options={[
            { value: "all", label: "All Items" },
            { value: "category", label: "Categories" },
            { value: "recurring", label: "Recurring Streams" },
            { value: "changes", label: "Spending Changes" }
          ]}
          className="max-w-full flex-wrap"
        />

        <RubberSegment
          ariaLabel="Review item status"
          value={filters.status}
          onChange={(nextStatus) => updateQuery({ status: nextStatus, cursor: undefined })}
          options={[
            { value: "active", label: "Active" },
            { value: "dismissed", label: "Dismissed" },
            { value: "resolved", label: "Resolved" },
            { value: "superseded", label: "Superseded" }
          ]}
          className="max-w-full flex-wrap"
        />
      </div>

      {items.length === 0 ? (
        <ReviewInboxEmpty status={filters.status} />
      ) : (
        <AnimatedList className="space-y-3">
          {items.map((item, index) => (
            <AnimatedListItem key={item.id} index={index}>
              <ReviewItemCard item={item} onDismiss={handleDismiss} onFeedback={handleFeedback} />
            </AnimatedListItem>
          ))}

          {nextCursor ? (
            <div className="flex justify-center pt-4">
              <Button variant="outline" size="sm" onClick={handleLoadMore} disabled={isLoadingMore}>
                {isLoadingMore ? "Loading..." : "Load Next Page →"}
              </Button>
            </div>
          ) : null}
        </AnimatedList>
      )}
    </div>
  );
}
