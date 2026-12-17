"use client";

import type { ApiKey, CreateApiKey, UpdateApiKey } from "@treasury-ops/shared";
import { KeyRound, ShieldAlert, ShieldCheck } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useId, useState } from "react";
import type { ReactNode } from "react";
import { toast } from "@/lib/toast";

import { AnimatedList, AnimatedListItem, BorderGlow, SpotlightCard } from "@/components/bits";
import { EmptyState } from "@/components/ui/empty-state";

import {
  useApiKeys,
  useCreateApiKey,
  useRevokeApiKey,
  useUpdateApiKey
} from "../hooks/use-api-keys";
import { ApiKeyReveal } from "./api-key-reveal";
import { ApiKeyRow } from "./api-key-row";
import { CreateApiKeyForm } from "./create-api-key-form";

const TABS = [
  { id: "keys", label: "All keys" },
  { id: "add", label: "Add key" }
] as const;

type TabId = (typeof TABS)[number]["id"];

export function ApiKeyManager({
  initialApiKeys
}: Readonly<{ initialApiKeys: ApiKey[] }>): ReactNode {
  const apiKeys = useApiKeys(initialApiKeys);
  const createKey = useCreateApiKey();
  const updateKey = useUpdateApiKey();
  const revokeKey = useRevokeApiKey();
  const [revealedKey, setRevealedKey] = useState<string>();
  const [activeTab, setActiveTab] = useState<TabId>("keys");
  const [searchQuery, setSearchQuery] = useState("");
  const tabLayoutId = useId();
  const reduced = useReducedMotion();

  const rawItems = apiKeys.data ?? initialApiKeys;
  const activeCount = rawItems.filter((item) => item.enabled).length;
  const inactiveCount = rawItems.length - activeCount;
  let items = rawItems;
  if (searchQuery.trim() !== "") {
    const q = searchQuery.toLowerCase().trim();
    items = items.filter((key) => key.name.toLowerCase().includes(q));
  }

  async function create(input: CreateApiKey): Promise<void> {
    try {
      const result = await createKey.mutateAsync(input);
      setRevealedKey(result.key);
      toast.success("API key created");
    } catch {
      toast.error("Could not create this key");
    }
  }

  async function update(keyId: string, input: UpdateApiKey): Promise<void> {
    try {
      await updateKey.mutateAsync({ keyId, input });
      toast.success("API key updated");
    } catch {
      toast.error("Could not update this key");
    }
  }

  async function revoke(apiKey: ApiKey): Promise<void> {
    try {
      await revokeKey.mutateAsync(apiKey.id);
      toast.success("API key revoked");
    } catch {
      toast.error("Could not revoke this key");
    }
  }

  return (
    <section className="space-y-6">
      <BorderGlow glowColor="var(--color-chart-4)">
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-end sm:justify-between sm:p-6">
          <div>
            <p className="font-mono text-2xs font-semibold tracking-[0.18em] text-accent uppercase">
              Developer Access · Automation
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              API keys
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-foreground-muted">
              Scoped, revocable credentials for external automation — e.g. n8n creating transactions
              from parsed bank emails. Each key only reaches the routes its scopes explicitly allow.
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-line bg-surface-muted/60 px-3 py-1 font-mono text-2xs text-foreground-muted sm:self-end">
            <span className="live-dot text-income" aria-hidden="true" />
            {activeCount} active
          </span>
        </div>
      </BorderGlow>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <SpotlightCard spotlightColor="var(--color-accent)" className="flex flex-col gap-2 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
              Total credentials
            </span>
            <KeyRound className="h-4 w-4 text-accent" aria-hidden="true" />
          </div>
          <p className="tnum text-2xl font-bold tracking-tight text-foreground">
            {rawItems.length}
          </p>
        </SpotlightCard>
        <SpotlightCard spotlightColor="var(--color-income)" className="flex flex-col gap-2 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-income uppercase">
              Active tokens
            </span>
            <ShieldCheck className="h-4 w-4 text-income" aria-hidden="true" />
          </div>
          <p className="tnum text-2xl font-bold tracking-tight text-income">{activeCount}</p>
        </SpotlightCard>
        <SpotlightCard spotlightColor="var(--color-warning)" className="flex flex-col gap-2 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-2xs font-semibold tracking-[0.14em] text-foreground-muted uppercase">
              Disabled / inactive
            </span>
            <ShieldAlert className="h-4 w-4 text-warning" aria-hidden="true" />
          </div>
          <p className="tnum text-2xl font-bold tracking-tight text-foreground">{inactiveCount}</p>
        </SpotlightCard>
      </div>

      <SpotlightCard
        hoverable={false}
        className={`flex flex-wrap items-center gap-3.5 p-4 transition-all duration-200 ${
          searchQuery.trim() !== "" ? "border-accent/40 shadow-sm" : ""
        }`}
      >
        <div className="flex min-w-0 flex-1 basis-full items-center gap-2.5 rounded-xl border border-line bg-surface-muted/45 px-3.5 transition-colors focus-within:border-accent/60 focus-within:bg-surface-muted focus-within:ring-2 focus-within:ring-accent/20 sm:min-w-56 sm:basis-auto">
          <span className="text-sm font-semibold text-foreground-muted/70" aria-hidden="true">
            ⌕
          </span>
          <input
            value={searchQuery}
            name="apiKeySearch"
            autoComplete="off"
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search API keys by name…"
            aria-label="Search API keys"
            className="min-h-10 w-full bg-transparent py-2 text-base text-foreground outline-none placeholder:text-foreground-muted/60 sm:text-sm"
          />
          {searchQuery !== "" && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search input"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs text-foreground-muted hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              ✕
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="API keys sections"
          className="inline-flex gap-1 rounded-full border border-line bg-surface-muted/80 p-1 backdrop-blur-sm"
        >
          {TABS.map((tab) => {
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`api-keys-tab-${tab.id}`}
                aria-selected={active}
                aria-controls={`api-keys-panel-${tab.id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                className={`relative z-0 min-h-11 rounded-full px-4 font-mono text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  active ? "text-foreground" : "text-foreground-muted hover:text-foreground"
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId={tabLayoutId}
                    transition={
                      reduced
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 460, damping: 34, mass: 0.8 }
                    }
                    className="absolute inset-0 -z-10 rounded-full border border-line-strong bg-surface-elevated shadow-sm"
                    aria-hidden="true"
                  />
                ) : null}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </SpotlightCard>

      {activeTab === "keys" ? (
        <div
          id="api-keys-panel-keys"
          role="tabpanel"
          aria-labelledby="api-keys-tab-keys"
          tabIndex={0}
        >
          {items.length === 0 ? (
            <EmptyState
              title="No API keys yet"
              description="Switch to the Add key tab to create one."
            />
          ) : (
            <AnimatedList className="flex flex-col gap-3">
              {items.map((apiKey, index) => (
                <AnimatedListItem key={apiKey.id} index={index}>
                  <ApiKeyRow
                    apiKey={apiKey}
                    isUpdating={updateKey.isPending}
                    onUpdate={(keyId, input) => void update(keyId, input)}
                    onRevoke={(target) => void revoke(target)}
                  />
                </AnimatedListItem>
              ))}
            </AnimatedList>
          )}
        </div>
      ) : (
        <div
          id="api-keys-panel-add"
          role="tabpanel"
          aria-labelledby="api-keys-tab-add"
          tabIndex={0}
          className="flex flex-col gap-6"
        >
          {revealedKey === undefined ? null : (
            <ApiKeyReveal apiKey={revealedKey} onDismiss={() => setRevealedKey(undefined)} />
          )}

          <CreateApiKeyForm
            isPending={createKey.isPending}
            onSubmit={(input) => void create(input)}
          />
        </div>
      )}
    </section>
  );
}
