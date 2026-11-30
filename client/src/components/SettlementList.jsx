import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  MessageSquare,
  QrCode,
  Trash2,
  Wallet,
  Zap
} from "lucide-react";
import { toast } from "sonner";
import { money } from "@/utils/format";
import { buildQrUrl, buildUpiLink } from "@/utils/upi";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";

function formatHistoryTimestamp(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const nowYear = new Date().getFullYear();
  const includeYear = d.getFullYear() !== nowYear;
  const datePart = d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    ...(includeYear ? { year: "numeric" } : {})
  });
  const timePart = d
    .toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true
    })
    .toLowerCase();
  return `${datePart} · ${timePart}`;
}

export function SettlementList({
  settlements = [],
  settlementHistory = [],
  participants = [],
  balances = [],
  currency,
  groupName,
  onRecordSettlement,
  onDeleteSettlement,
  readOnly = false,
  currentUserId,
  viewId
}) {
  const [activeItem, setActiveItem] = useState(null);
  const [showQr, setShowQr] = useState(false);
  const [recording, setRecording] = useState(false);
  const [showAllBalances, setShowAllBalances] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [pendingUndoId, setPendingUndoId] = useState(null);
  const [isDesktop, setIsDesktop] = useState(
    typeof window !== "undefined" ? window.innerWidth >= 768 : false
  );

  useEffect(() => {
    function handleResize() {
      setIsDesktop(window.innerWidth >= 768);
    }
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const byId = new Map(participants.map((p) => [p.id, p]));

  async function copyText(text, label = "Copied to clipboard") {
    await navigator.clipboard.writeText(text);
    toast.success(label);
  }

  function openUpi(upiLink) {
    window.location.href = upiLink;
  }

  function openSettleModal(item) {
    setActiveItem(item);
    setShowQr(typeof window !== "undefined" ? window.innerWidth >= 768 : false);
  }

  const activePayee = activeItem ? byId.get(activeItem.toParticipantId) : null;
  const isPayerMode = Boolean(currentUserId && activeItem && activeItem.fromParticipantId === currentUserId);
  const isReceiverMode = Boolean(currentUserId && activeItem && activeItem.toParticipantId === currentUserId);
  const hasUpi = Boolean(activePayee?.upiId);
  const upiLink = activeItem && hasUpi
    ? buildUpiLink({
        upiId: activePayee.upiId,
        name: activePayee.name,
        amountMinor: activeItem.amountMinor
      })
    : "";

  async function handleConfirmPayment() {
    if (!activeItem || !onRecordSettlement) return;
    setRecording(true);
    try {
      await onRecordSettlement({
        fromParticipantId: activeItem.fromParticipantId,
        toParticipantId: activeItem.toParticipantId,
        amountMinor: activeItem.amountMinor
      });
      setActiveItem(null);
      setShowQr(false);
    } catch {
      // Error handled in parent
    } finally {
      setRecording(false);
    }
  }

  function getCreditorReminderWhatsAppUrl(item) {
    const fromName = item.fromName;
    const amountStr = money(item.amountMinor, currency);
    const shareUrl = typeof window !== "undefined"
      ? (viewId ? `${window.location.origin}/view/${viewId}` : window.location.href)
      : "";
    const text = `Hey ${fromName}! Splitting expenses for ${groupName || "our group"}. You have a pending balance of ${amountStr} to pay me. Settle here: ${shareUrl}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }

  function getRequestUpiWhatsAppUrl(item, payee) {
    const payeeName = payee?.name || item.toName;
    const amountStr = money(item.amountMinor, currency);
    const shareUrl = typeof window !== "undefined"
      ? window.location.href
      : "";
    const text = `Hey ${payeeName}, I owe you ${amountStr} for ${groupName || "our group"} on Splix — share your UPI ID or add it here: ${shareUrl}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }

  const totalSettledMinor = settlementHistory.reduce((sum, s) => sum + s.amountMinor, 0);

  // Sort Net Balances: Creditors (+) first, Debtors (-) second, Settled (0) last
  const sortedBalances = [...balances].sort((a, b) => {
    if (a.netMinor > 0 && b.netMinor <= 0) return -1;
    if (b.netMinor > 0 && a.netMinor <= 0) return 1;
    if (a.netMinor > 0 && b.netMinor > 0) return b.netMinor - a.netMinor;
    if (a.netMinor < 0 && b.netMinor === 0) return -1;
    if (b.netMinor < 0 && a.netMinor === 0) return 1;
    if (a.netMinor < 0 && b.netMinor < 0) return a.netMinor - b.netMinor;
    return 0;
  });

  const visibleBalances = showAllBalances ? sortedBalances : sortedBalances.slice(0, 4);
  const hasMoreBalances = sortedBalances.length > 4;

  // Partition settlements into user's settlements vs other group debts
  const userSettlements = currentUserId
    ? settlements.filter(
        (s) => s.fromParticipantId === currentUserId || s.toParticipantId === currentUserId
      )
    : [];

  const otherSettlements = currentUserId
    ? settlements.filter(
        (s) => s.fromParticipantId !== currentUserId && s.toParticipantId !== currentUserId
      )
    : settlements;

  function renderDebtCard(item, isUserSection = false) {
    const isYouPayer = currentUserId && item.fromParticipantId === currentUserId;
    const isYouPayee = currentUserId && item.toParticipantId === currentUserId;
    const isParticipant = isYouPayer || isYouPayee;
    const rowKey = `${item.fromParticipantId}-${item.toParticipantId}-${item.amountMinor}`;

    if (isParticipant) {
      const counterpartyName = isYouPayer ? item.toName : item.fromName;

      return (
        <div
          key={rowKey}
          onClick={() => {
            if (!readOnly) openSettleModal(item);
          }}
          className={`group flex items-center justify-between gap-2.5 sm:gap-3 rounded-2xl border p-3.5 sm:px-4 sm:py-3.5 transition-all duration-150 ${
            isUserSection
              ? "border-leaf-300/80 bg-white shadow-xs hover:border-leaf-400 hover:shadow-md cursor-pointer"
              : "border-ink-200 bg-white/95 hover:border-ink-300 hover:shadow-xs cursor-pointer"
          }`}
        >
          {/* Left Zone: Counterparty Avatar Only */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <UserAvatar
              name={counterpartyName}
              size="md"
              className="h-9 w-9 text-xs shadow-2xs shrink-0"
            />

            {/* Middle Zone: Stacked 2-Line Text */}
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-bold text-ink-900 truncate">
                {counterpartyName}
              </p>
              <p
                className={`text-xs font-semibold tabular-nums truncate ${
                  isYouPayer ? "text-danger-600" : "text-leaf-700"
                }`}
              >
                {isYouPayer ? "You owe " : "Owes you "}
                {money(item.amountMinor, currency)}
              </p>
            </div>
          </div>

          {/* Right Zone: Action Controls */}
          {!readOnly && (
            <div className="flex items-center gap-2 shrink-0">
              {isYouPayee && (
                <a
                  href={getCreditorReminderWhatsAppUrl(item)}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center justify-center h-9 w-9 rounded-full border border-leaf-200 bg-leaf-50 text-leaf-700 hover:bg-leaf-100 transition-colors shrink-0"
                  title={`Remind ${counterpartyName} on WhatsApp`}
                  aria-label={`Remind ${counterpartyName} on WhatsApp`}
                >
                  <MessageSquare className="h-4 w-4" />
                </a>
              )}

              <Button
                size="sm"
                variant={isYouPayer ? "default" : "outline"}
                className={`h-9 px-3.5 text-xs font-semibold rounded-xl cursor-pointer shrink-0 ${
                  isYouPayer
                    ? "bg-leaf-600 hover:bg-leaf-700 text-white shadow-xs"
                    : "border-ink-200 bg-white text-ink-800 hover:bg-ink-100 hover:text-ink-900"
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  openSettleModal(item);
                }}
              >
                {isYouPayer ? "Pay" : "Received"}
              </Button>
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        key={rowKey}
        onClick={() => {
          if (!readOnly) openSettleModal(item);
        }}
        className="group flex flex-col gap-1.5 rounded-2xl border border-ink-200 bg-white/95 p-3.5 sm:px-4 sm:py-3.5 transition-all duration-150 hover:border-ink-300 hover:shadow-xs cursor-pointer"
      >
        <div className="flex items-center justify-between gap-3 min-w-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="flex items-center gap-1 shrink-0">
              <UserAvatar
                name={item.fromName}
                size="md"
                className="h-8 w-8 text-xs shadow-2xs"
              />
              <ArrowRight className="h-3.5 w-3.5 text-ink-300 shrink-0" />
              <UserAvatar
                name={item.toName}
                size="md"
                className="h-8 w-8 text-xs shadow-2xs"
              />
            </div>

            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-ink-900 min-w-0 truncate">
              <span className="text-ink-900">{item.fromName}</span>
              <span className="font-normal text-ink-500">owes</span>
              <span className="text-ink-900">{item.toName}</span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <span className="text-sm sm:text-base font-bold text-ink-900 tabular-nums">
              {money(item.amountMinor, currency)}
            </span>
            {!readOnly && (
              <ChevronRight className="h-4 w-4 text-ink-400 group-hover:text-ink-700 transition-colors" />
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* 1. Outstanding Debts Section */}
      <div className="space-y-4">
        {settlements.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-ink-200 bg-ink-50/50 p-8 text-center text-ink-500 text-sm">
            <CheckCircle2 className="mx-auto h-8 w-8 text-leaf-600 mb-2" />
            <p className="font-semibold text-ink-900">All balances are even!</p>
            <p className="mt-1 text-xs text-ink-500">
              No one owes money in this group right now.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Section 1: Your Settlements */}
            {currentUserId && userSettlements.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-leaf-800">
                    Your Settlements
                  </h3>
                </div>
                <div className="space-y-2">
                  {userSettlements.map((item) => renderDebtCard(item, true))}
                </div>
              </div>
            )}

            {/* Reassuring note placed BEFORE remaining group debts */}
            {currentUserId && userSettlements.length === 0 && settlements.length > 0 && (
              <div className="rounded-xl border border-leaf-200 bg-leaf-50/70 p-3 text-xs text-leaf-800 flex items-center gap-2 shadow-2xs">
                <CheckCircle2 className="h-4 w-4 text-leaf-600 shrink-0" />
                <span>You are all settled up! Remaining group debts below:</span>
              </div>
            )}

            {/* Section 2: Other Group Debts */}
            {otherSettlements.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-ink-500">
                    {currentUserId && userSettlements.length > 0
                      ? "Other Group Debts"
                      : "Outstanding Debts"}
                  </h3>
                </div>
                <div className="space-y-2">
                  {otherSettlements.map((item) => renderDebtCard(item, false))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. Net Balances Vertical Ledger (Max 4 + Show More) */}
      {balances && balances.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink-500">
              Net Balances
            </h3>
            {hasMoreBalances && (
              <button
                type="button"
                onClick={() => setShowAllBalances((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-leaf-700 hover:text-leaf-800 transition-colors cursor-pointer"
              >
                <span>
                  {showAllBalances ? "Hide" : `Show (${sortedBalances.length})`}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    showAllBalances ? "rotate-180" : ""
                  }`}
                />
              </button>
            )}
          </div>

          <div className="rounded-2xl border border-ink-200/90 bg-white/95 shadow-xs overflow-hidden divide-y divide-ink-100">
            {visibleBalances.map((b) => {
              const isPositive = b.netMinor > 0;
              const isZero = b.netMinor === 0;
              const isCurrentUser = currentUserId && b.participantId === currentUserId;

              return (
                <div
                  key={b.participantId}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 sm:px-4 sm:py-3"
                >
                  {/* Left Zone: Avatar + Name + optional You tag */}
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                    <UserAvatar
                      name={b.participantName}
                      size="sm"
                      className="h-7 w-7 text-[11px] shrink-0"
                    />
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs sm:text-sm font-medium text-ink-900 truncate">
                        {b.participantName}
                      </span>
                      {isCurrentUser && (
                        <span className="shrink-0 rounded-md bg-ink-100 px-1.5 py-0.5 text-[10px] font-semibold text-ink-600">
                          You
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right Zone: Tabular right-aligned amount */}
                  <span
                    className={`shrink-0 text-right text-xs sm:text-sm font-bold tabular-nums whitespace-nowrap ${
                      isZero
                        ? "font-medium text-ink-400"
                        : isPositive
                        ? "text-leaf-700"
                        : "text-danger-600"
                    }`}
                  >
                    {isZero
                      ? "Settled"
                      : `${isPositive ? "+" : ""}${money(b.netMinor, currency)}`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Completed Payments Ledger Section */}
      {settlementHistory && settlementHistory.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink-500">
              Payment History
            </h3>
            <span className="text-xs font-medium text-ink-500 tabular-nums">
              {money(totalSettledMinor, currency)} settled
            </span>
          </div>

          <div className="rounded-2xl border border-ink-200/90 bg-white/95 shadow-xs overflow-hidden divide-y divide-ink-100">
            {(showAllHistory ? settlementHistory : settlementHistory.slice(0, 3)).map((historyItem) => {
              const isConfirmingUndo = pendingUndoId === historyItem.id;

              return (
                <div
                  key={historyItem.id}
                  className="px-3.5 py-2.5 sm:px-4 sm:py-3 text-xs transition-colors"
                >
                  <div className="flex items-center justify-between gap-3">
                    {/* Left Zone: Single soft-green checkmark circle */}
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-leaf-50 text-leaf-600">
                        <Check className="h-3.5 w-3.5" />
                      </div>

                      {/* Middle Zone: Stacked 2-line info */}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-semibold text-ink-900 leading-snug break-words">
                          <span>{historyItem.fromName}</span>
                          <span className="font-normal text-ink-500 mx-1">paid</span>
                          <span>{historyItem.toName}</span>
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-400">
                          <span>{formatHistoryTimestamp(historyItem.date || historyItem.createdAt)}</span>
                          {historyItem.note && (
                            <>
                              <span>&bull;</span>
                              <span className="italic text-ink-500">&ldquo;{historyItem.note}&rdquo;</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right Zone: Softer amount + clear Undo text button */}
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="text-xs sm:text-sm font-semibold text-ink-700 tabular-nums whitespace-nowrap">
                        {money(historyItem.amountMinor, currency)}
                      </span>
                      {!readOnly && onDeleteSettlement && !isConfirmingUndo && (
                        <button
                          type="button"
                          onClick={() => setPendingUndoId(historyItem.id)}
                          className="rounded-lg px-1.5 py-1 text-xs font-medium text-ink-400 hover:text-danger-600 hover:bg-danger-50/70 transition-colors cursor-pointer"
                        >
                          Undo
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Confirmation Guardrail */}
                  {!readOnly && onDeleteSettlement && isConfirmingUndo && (
                    <div className="mt-2.5 pt-2 border-t border-ink-100 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-ink-700">
                        Undo {money(historyItem.amountMinor, currency)} payment from{" "}
                        <strong className="font-semibold text-ink-900">{historyItem.fromName}</strong> to{" "}
                        <strong className="font-semibold text-ink-900">{historyItem.toName}</strong>?
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-[11px] rounded-lg text-ink-500 hover:text-ink-900 cursor-pointer"
                          onClick={() => setPendingUndoId(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          className="h-7 px-2.5 text-[11px] font-semibold rounded-lg cursor-pointer"
                          onClick={() => {
                            onDeleteSettlement(historyItem.id);
                            setPendingUndoId(null);
                          }}
                        >
                          Undo
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {settlementHistory.length > 3 && (
              <button
                type="button"
                onClick={() => setShowAllHistory((prev) => !prev)}
                className="flex w-full items-center justify-center gap-1 px-4 py-2.5 text-xs font-semibold text-leaf-700 hover:bg-ink-50/80 transition-colors cursor-pointer"
              >
                <span>
                  {showAllHistory
                    ? "Show less"
                    : `Show all ${settlementHistory.length} payments`}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    showAllHistory ? "rotate-180" : ""
                  }`}
                />
              </button>
            )}
          </div>
        </div>
      )}

      {/* 4. Unified Role-Aware Settle Modal */}
      {activeItem && (
        <Dialog open={Boolean(activeItem)} onOpenChange={(open) => !open && setActiveItem(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-center sm:text-left">
                {isReceiverMode
                  ? "Confirm Payment Received"
                  : isPayerMode
                  ? "Settle Payment"
                  : "Record Payment"}
              </DialogTitle>
              <DialogDescription className="text-center sm:text-left">
                {isPayerMode
                  ? `You owe ${activeItem.toName}`
                  : isReceiverMode
                  ? `${activeItem.fromName} owes you`
                  : `${activeItem.fromName} owes ${activeItem.toName}`}
              </DialogDescription>
            </DialogHeader>

            {/* Shared Top: Avatars + Amount */}
            <div className="flex items-center justify-center gap-4 py-3 px-4 rounded-2xl bg-ink-50/70 border border-ink-100">
              <div className="flex flex-col items-center">
                <UserAvatar
                  name={activeItem.fromName}
                  size="lg"
                  className="h-10 w-10 text-xs shadow-2xs"
                />
                <span className="mt-1 text-xs font-semibold text-ink-800 max-w-[80px] truncate text-center">
                  {activeItem.fromName}
                </span>
                <span className="text-[10px] text-ink-400">Payer</span>
              </div>

              <div className="flex flex-col items-center px-1">
                <ArrowRight className="h-4 w-4 text-leaf-600" />
              </div>

              <div className="flex flex-col items-center">
                <UserAvatar
                  name={activeItem.toName}
                  size="lg"
                  className="h-10 w-10 text-xs shadow-2xs ring-2 ring-leaf-500/30"
                />
                <span className="mt-1 text-xs font-bold text-leaf-900 max-w-[80px] truncate text-center">
                  {activeItem.toName}
                </span>
                <span className="text-[10px] text-leaf-600 font-medium">Receiver</span>
              </div>
            </div>

            <div className="my-1 rounded-2xl border border-leaf-200 bg-leaf-50/70 p-3.5 text-center">
              <span className="text-xs tracking-normal text-leaf-800 font-semibold">
                {isReceiverMode ? "Amount Received" : "Total Amount"}
              </span>
              <p className="mt-0.5 text-3xl font-extrabold text-leaf-950 tabular-nums">
                {money(activeItem.amountMinor, currency)}
              </p>
            </div>

            {/* Role-based Middle & Bottom */}
            {isReceiverMode ? (
              !readOnly && onRecordSettlement && (
                <div className="pt-1">
                  <Button
                    className="w-full rounded-xl bg-leaf-600 text-white hover:bg-leaf-700 font-semibold text-xs sm:text-sm h-11 shadow-sm cursor-pointer"
                    disabled={recording}
                    onClick={handleConfirmPayment}
                  >
                    <Check className="h-4 w-4 mr-1.5" />
                    {recording ? "Recording payment…" : "Record Payment"}
                  </Button>
                </div>
              )
            ) : isPayerMode ? (
              <div className="space-y-3">
                {hasUpi ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between rounded-xl border border-ink-200 bg-ink-50 p-2.5 text-xs">
                      <div>
                        <span className="text-ink-500">UPI ID: </span>
                        <span className="font-semibold text-ink-900 font-mono">{activePayee.upiId}</span>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs px-2 cursor-pointer"
                        onClick={() => copyText(activePayee.upiId, "UPI ID copied")}
                      >
                        <Copy className="h-3.5 w-3.5 mr-1" />
                        Copy
                      </Button>
                    </div>

                    <div className="flex flex-col gap-2">
                      {!isDesktop && (
                        <Button
                          className="h-11 w-full bg-leaf-600 hover:bg-leaf-700 text-white rounded-xl shadow-xs text-xs sm:text-sm font-semibold cursor-pointer"
                          onClick={() => openUpi(upiLink)}
                        >
                          <Zap className="h-4 w-4 mr-1 text-leaf-200 fill-leaf-200" />
                          Pay via UPI App
                        </Button>
                      )}

                      <Button
                        variant="outline"
                        className="w-full rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
                        onClick={() => setShowQr((c) => !c)}
                      >
                        <QrCode className="h-4 w-4 mr-1" />
                        {showQr ? "Hide QR code" : "Show QR code"}
                      </Button>
                    </div>

                    {showQr && (
                      <div className="flex flex-col items-center justify-center rounded-2xl border border-ink-200 bg-white p-3.5">
                        <img
                          src={buildQrUrl(upiLink)}
                          alt="UPI QR Code"
                          className="h-40 w-40 rounded-xl border border-ink-200 p-1"
                        />
                        <p className="mt-2 text-[11px] text-ink-500 text-center">
                          Scan using GPay, PhonePe, Paytm, or any UPI app
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900 space-y-3">
                    <div>
                      <p className="font-semibold">{activePayee?.name || activeItem.toName} hasn&apos;t added a UPI ID yet.</p>
                      <p className="mt-1 text-amber-800/85">
                        Pay in cash or via another app, then mark it settled below.
                      </p>
                    </div>
                    <a
                      href={getRequestUpiWhatsAppUrl(activeItem, activePayee)}
                      target="_blank"
                      rel="noreferrer"
                      className="flex w-full items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-amber-300 text-amber-900 hover:bg-amber-100/60 font-semibold text-xs transition-colors min-w-0"
                    >
                      <MessageSquare className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                      <span className="truncate">Ask {activePayee?.name || activeItem.toName} for UPI on WhatsApp</span>
                    </a>
                  </div>
                )}

                {!readOnly && onRecordSettlement && (
                  <div className="pt-1">
                    <Button
                      variant={hasUpi && !isDesktop ? "outline" : "default"}
                      className={`w-full rounded-xl font-semibold text-xs sm:text-sm h-11 cursor-pointer ${
                        hasUpi && !isDesktop
                          ? "border-leaf-300 text-leaf-800 hover:bg-leaf-50"
                          : "bg-leaf-600 text-white hover:bg-leaf-700 shadow-sm"
                      }`}
                      disabled={recording}
                      onClick={handleConfirmPayment}
                    >
                      <Check className="h-4 w-4 mr-1.5" />
                      {recording ? "Recording payment…" : hasUpi ? "Record Payment" : "Mark as Paid"}
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              /* Spectator mode: no UPI/QR, just Record Payment */
              !readOnly && onRecordSettlement && (
                <div className="pt-1">
                  <Button
                    className="w-full rounded-xl bg-leaf-600 text-white hover:bg-leaf-700 font-semibold text-xs sm:text-sm h-11 shadow-sm cursor-pointer"
                    disabled={recording}
                    onClick={handleConfirmPayment}
                  >
                    <Check className="h-4 w-4 mr-1.5" />
                    {recording ? "Recording payment…" : "Record Payment"}
                  </Button>
                </div>
              )
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
