"use client";

import { formatMinor } from "@treasury-ops/shared";
import type {
  ReviewItem,
  ReviewItemDismissReason,
  ReviewItemFeedbackAction
} from "@treasury-ops/shared";
import Link from "next/link";
import { useState } from "react";
import type { ReactNode } from "react";

import { SpotlightCard } from "@/components/bits";
import { Badge, Button } from "@/components/ui";

import { ReviewFeedbackDialog } from "./review-feedback-dialog";

interface ReviewItemCardProps {
  readonly item: ReviewItem;
  readonly onDismiss: (itemId: string, reason: ReviewItemDismissReason) => Promise<void>;
  readonly onFeedback: (
    itemId: string,
    action: ReviewItemFeedbackAction,
    rating: number,
    notes?: string
  ) => Promise<void>;
}

export function ReviewItemCard({ item, onDismiss, onFeedback }: ReviewItemCardProps): ReactNode {
  const [showFactors, setShowFactors] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [isDismissing, setIsDismissing] = useState(false);
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  const isActionable = item.status === "active";
  const confidencePct = Math.round(item.confidenceBps / 100);

  const urgencyTier =
    item.priorityScore >= 7_000 ? "High" : item.priorityScore >= 4_000 ? "Medium" : "Low";

  async function handleDismiss(): Promise<void> {
    setIsDismissing(true);
    try {
      await onDismiss(item.id, "not_relevant");
    } finally {
      setIsDismissing(false);
    }
  }

  async function handleFeedbackSubmit(
    action: ReviewItemFeedbackAction,
    rating: number,
    notes?: string
  ): Promise<void> {
    setIsSubmittingFeedback(true);
    try {
      await onFeedback(item.id, action, rating, notes);
    } finally {
      setIsSubmittingFeedback(false);
    }
  }

  const getSourceHref = (): string => {
    switch (item.sourceType) {
      case "recurring_change":
      case "recurring_stream":
        return "/recurring";
      case "spending_regime":
        return "/insights";
      case "category_suggestion":
        return "/transactions";
    }
  };

  return (
    <SpotlightCard
      as="article"
      data-testid="review-item-card"
      spotlightColor={urgencyTier === "High" ? "var(--color-expense)" : "var(--color-accent)"}
      className="group p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {item.status === "active" ? (
            <Badge
              variant={
                urgencyTier === "High" ? "problem" : urgencyTier === "Medium" ? "accent" : "info"
              }
              pulse={urgencyTier === "High"}
            >
              {urgencyTier} Priority • {item.priorityScore} bps
            </Badge>
          ) : (
            <Badge variant="pending">{item.status.toUpperCase()}</Badge>
          )}

          <Badge variant="info">{item.sourceType.replace("_", " ").toUpperCase()}</Badge>

          <span className="tnum font-mono text-2xs text-foreground-muted">
            {confidencePct}% confidence
          </span>
        </div>

        {item.amountMinor !== null ? (
          <span className="tnum font-mono text-sm font-semibold text-foreground">
            {formatMinor(item.amountMinor)}
          </span>
        ) : null}
      </div>

      <div className="mt-2.5">
        <h3 className="text-sm font-semibold text-foreground">{item.title}</h3>
        <p className="mt-0.5 text-xs leading-relaxed text-foreground-muted">{item.subtitle}</p>
      </div>

      {showFactors ? (
        <div
          data-testid="priority-factors-panel"
          className="mt-3 space-y-2 rounded-2xl border border-line bg-surface-muted/45 p-3.5 text-xs backdrop-blur-sm"
        >
          <div className="grid grid-cols-2 gap-2 font-mono text-2xs sm:grid-cols-4">
            <div>
              <span className="block text-foreground-muted">Uncertainty:</span>
              <span className="tnum font-semibold text-foreground">
                {item.priorityFactors.uncertaintyBps} bps
              </span>
            </div>
            <div>
              <span className="block text-foreground-muted">Amount Impact:</span>
              <span className="tnum font-semibold text-foreground">
                {item.priorityFactors.amountSignificanceBps} bps
              </span>
            </div>
            <div>
              <span className="block text-foreground-muted">Downstream:</span>
              <span className="tnum font-semibold text-foreground">
                {item.priorityFactors.downstreamImpactBps} bps
              </span>
            </div>
            <div>
              <span className="block text-foreground-muted">Staleness:</span>
              <span className="tnum font-semibold text-foreground">
                {item.priorityFactors.stalenessBps} bps
              </span>
            </div>
          </div>
          <p className="border-t border-line pt-2 text-foreground-muted italic">
            {item.priorityFactors.explanation}
          </p>
        </div>
      ) : null}

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <button
          type="button"
          onClick={() => setShowFactors((prev) => !prev)}
          className="text-2xs font-medium text-foreground-muted transition-colors hover:text-accent"
        >
          {showFactors ? "Hide priority factors ▲" : "Why was this prioritized? ▼"}
        </button>

        <div className="flex items-center gap-2">
          <Link
            href={getSourceHref()}
            className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-muted/45 px-3 py-1 text-2xs font-medium text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground"
          >
            View Source entity ↗
          </Link>

          {isActionable ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDismiss}
                disabled={isDismissing}
                className="h-7 px-2.5 text-2xs"
              >
                {isDismissing ? "Dismissing..." : "Dismiss"}
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsFeedbackOpen(true)}
                className="h-7 px-2.5 text-2xs"
              >
                Review & Feedback
              </Button>
            </>
          ) : null}
        </div>
      </div>

      <ReviewFeedbackDialog
        item={item}
        isOpen={isFeedbackOpen}
        isSubmitting={isSubmittingFeedback}
        onClose={() => setIsFeedbackOpen(false)}
        onSubmit={handleFeedbackSubmit}
      />
    </SpotlightCard>
  );
}
