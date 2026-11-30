import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Download, Eye, Link2, MoreVertical, Receipt, Share2, Smartphone, Wallet, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { fetchViewSnapshot, pdfDownloadUrl } from "@/api";
import { ExpenseList } from "@/components/ExpenseList";
import { LinkNotFoundCard } from "@/components/LinkNotFoundCard";
import { SettlementList } from "@/components/SettlementList";
import { SummarySkeleton } from "@/components/summary/SummarySkeleton";

const SummaryTab = lazy(() => import("@/components/SummaryTab"));
import { usePollingSnapshot } from "@/usePollingSnapshot";
import { usePwaInstall } from "@/pwa";
import { money } from "@/utils/format";
import { shareGroupSummary } from "@/utils/share";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";

export function ViewPage() {
  const { id: viewId = "" } = useParams();
  const [activeViewTab, setActiveViewTab] = useState("expenses");
  const { canInstall, promptInstall } = usePwaInstall();
  const fetcher = useCallback((opts) => fetchViewSnapshot(viewId, opts), [viewId]);
  const { snapshot, loading, error, refetch } = usePollingSnapshot({
    fetcher,
    enabled: Boolean(viewId),
    cacheKey: `view:${viewId}`,
    intervalMs: 25000
  });

  const totalAmountMinor = useMemo(
    () => (snapshot?.expenses || []).reduce((sum, expense) => sum + expense.amountMinor, 0),
    [snapshot?.expenses]
  );

  async function copyLink(url, label) {
    await navigator.clipboard.writeText(url);
    toast.success(label);
  }

  if (loading && !snapshot) {
    return (
      <main id="main" className="shell !max-w-2xl mx-auto py-12 text-center text-ink-500">
        <div className="flex flex-col items-center justify-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-leaf-600 border-t-transparent" />
          <p className="text-sm font-medium">Loading group details…</p>
        </div>
      </main>
    );
  }

  if (error === "Group not found") {
    return (
      <main id="main" className="shell !max-w-lg mx-auto py-12">
        <LinkNotFoundCard />
      </main>
    );
  }

  if (error && !snapshot) {
    return (
      <main id="main" className="shell !max-w-lg mx-auto py-12">
        <div className="rounded-2xl border border-danger-200 bg-danger-50 p-6 text-center text-danger-800">
          <p className="font-semibold">{error}</p>
          <Button variant="outline" className="mt-4 rounded-xl text-xs" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main
      id="main"
      className={cn(
        "shell mx-auto pt-5 sm:pt-6 pb-16 font-sans",
        activeViewTab === "summary" ? "!max-w-4xl" : "!max-w-2xl"
      )}
    >
      {snapshot && (
        <div className="space-y-5">
          {/* Header Bar */}
          <div className="w-full flex flex-wrap items-center justify-between gap-3 pt-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="min-w-0 truncate text-xl sm:text-2xl font-bold tracking-tight text-ink-900 capitalize font-sans">
                  {snapshot.group.name}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-ink-100 text-ink-600 text-xs px-2.5 py-0.5 font-medium">
                  <Eye className="h-3 w-3 text-ink-500" />
                  <span>View only</span>
                </span>
                <Badge variant="success" className="text-[11px] font-semibold">
                  {snapshot.group.currency}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-ink-500">
                Total Group Spend: <strong className="text-ink-800 font-semibold">{money(totalAmountMinor, snapshot.group.currency)}</strong> across {snapshot.expenses.length} expenses
              </p>
            </div>

            {/* Quick Actions Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-xl border-ink-200 text-xs font-semibold bg-white shadow-2xs hover:bg-ink-50">
                  <Share2 className="h-3.5 w-3.5 text-ink-600" />
                  <span>Share &amp; Export</span>
                  <MoreVertical className="h-3 w-3 text-ink-400" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 p-1.5 rounded-2xl shadow-xl border-ink-200 bg-white">
                {/* Share Link */}
                <DropdownMenuItem
                  onClick={() =>
                    copyLink(`${window.location.origin}/view/${snapshot.group.viewId}`, "View link copied ✓")
                  }
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-ink-800 hover:bg-ink-100/60 cursor-pointer"
                >
                  <span className="flex h-5 w-5 items-center justify-center shrink-0">
                    <Eye className="h-4 w-4 text-ink-500" />
                  </span>
                  <span>Copy View Link</span>
                </DropdownMenuItem>

                <DropdownMenuSeparator className="my-1 border-ink-100" />

                <DropdownMenuItem
                  onClick={() =>
                    shareGroupSummary({
                      groupName: snapshot.group.name,
                      expenses: snapshot.expenses || [],
                      settlements: snapshot.settlements || [],
                      currency: snapshot.group.currency,
                      viewId: snapshot.group.viewId
                    })
                  }
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-ink-800 hover:bg-ink-100/60 cursor-pointer"
                >
                  <span className="flex h-5 w-5 items-center justify-center shrink-0">
                    <Share2 className="h-4 w-4 text-ink-500" />
                  </span>
                  <span>Share Summary</span>
                </DropdownMenuItem>

                {/* Export & App */}
                <DropdownMenuItem asChild>
                  <a
                    href={pdfDownloadUrl(snapshot.group.viewId)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-ink-800 hover:bg-ink-100/60 cursor-pointer"
                  >
                    <span className="flex h-5 w-5 items-center justify-center shrink-0">
                      <Download className="h-4 w-4 text-ink-500" />
                    </span>
                    <span>Download PDF</span>
                  </a>
                </DropdownMenuItem>

                {canInstall && (
                  <DropdownMenuItem
                    onClick={promptInstall}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-ink-800 hover:bg-ink-100/60 cursor-pointer"
                  >
                    <span className="flex h-5 w-5 items-center justify-center shrink-0">
                      <Smartphone className="h-4 w-4 text-ink-500" />
                    </span>
                    <span>Install Splix App</span>
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Tabbed Navigation */}
          <Tabs value={activeViewTab} onValueChange={setActiveViewTab} className="w-full">
            <TabsList className="grid w-full grid-cols-3 h-12 p-1.5 rounded-2xl bg-ink-100">
              <TabsTrigger value="expenses" className="rounded-xl text-xs sm:text-sm font-semibold outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0 ring-0">
                <Receipt className="h-3.5 w-3.5 mr-1.5 hidden sm:inline" />
                Expenses
              </TabsTrigger>
              <TabsTrigger value="settlements" className="rounded-xl text-xs sm:text-sm font-semibold outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0 ring-0">
                <Wallet className="h-3.5 w-3.5 mr-1.5 hidden sm:inline" />
                Settlements
              </TabsTrigger>
              <TabsTrigger value="summary" className="rounded-xl text-xs sm:text-sm font-semibold outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0 ring-0">
                <Share2 className="h-3.5 w-3.5 mr-1.5 hidden sm:inline" />
                Summary
              </TabsTrigger>
            </TabsList>

            {/* Tab 1: Expenses */}
            <TabsContent value="expenses" className="mt-4 w-full">
              <ExpenseList
                expenses={snapshot.expenses || []}
                participants={snapshot.participants || []}
                currency={snapshot.group.currency}
                onDelete={() => {}}
                canDelete={false}
              />
            </TabsContent>

            {/* Tab 2: Settlements */}
            <TabsContent value="settlements" className="mt-4 w-full">
              <SettlementList
                settlements={snapshot.settlements || []}
                settlementHistory={snapshot.settlementHistory || []}
                participants={snapshot.participants || []}
                balances={snapshot.balances || []}
                currency={snapshot.group.currency}
                groupName={snapshot.group.name}
                viewId={snapshot.group.viewId}
                readOnly
              />
            </TabsContent>

            {/* Tab 3: Summary */}
            <TabsContent value="summary" className="mt-4 space-y-4 w-full">
              <Suspense fallback={<SummarySkeleton />}>
                <SummaryTab
                  expenses={snapshot.expenses || []}
                  participants={snapshot.participants || []}
                  settlements={snapshot.settlements || []}
                  settlementHistory={snapshot.settlementHistory || []}
                  currency={snapshot.group.currency}
                />
              </Suspense>
            </TabsContent>
          </Tabs>
        </div>
      )}
    </main>
  );
}
