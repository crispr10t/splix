import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  History,
  MessageSquare,
  QrCode,
  RotateCcw,
  Sparkles,
  Trash2,
  Wallet,
  Zap
} from "lucide-react";
import { toast } from "sonner";
import { formatDateTime, money } from "@/utils/format";
import { buildQrUrl, buildUpiLink } from "@/utils/upi";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";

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
  const [settleNote, setSettleNote] = useState("");
  const [recording, setRecording] = useState(false);
  const [showAllBalances, setShowAllBalances] = useState(false);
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
  const currentUser = currentUserId ? byId.get(currentUserId) : null;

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
    setSettleNote("");
  }

  const activePayee = activeItem ? byId.get(activeItem.toParticipantId) : null;
  const activePayer = activeItem ? byId.get(activeItem.fromParticipantId) : null;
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
        amountMinor: activeItem.amountMinor,
        note: settleNote.trim() || undefined
      });
      setActiveItem(null);
      setSettleNote("");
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
      ? (viewId ? `${window.location.origin}/view/${viewId}` : window.location.href)
      : "";
    const text = `Hey ${payeeName}! Trying to pay my ${amountStr} for ${groupName || "our group"} on Splix. Add your UPI ID here so I can pay you directly: ${shareUrl}`;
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
    const payee = byId.get(item.toParticipantId);
    const payer = byId.get(item.fromParticipantId);
    const isYouPayer = currentUserId && item.fromParticipantId === currentUserId;
    const isYouPayee = currentUserId && item.toParticipantId === currentUserId;
    const rowKey = `${item.fromParticipantId}-${item.toParticipantId}-${item.amountMinor}`;

    return (
      <div
        key={rowKey}
        onClick={() => {
          if (!readOnly) openSettleModal(item);
        }}
        className={`group flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border p-3.5 sm:p-4 transition-all duration-150 ${
          isUserSection
            ? "border-leaf-300/80 bg-white shadow-xs hover:border-leaf-400 hover:shadow-md cursor-pointer"
            : "border-ink-200 bg-white/95 hover:border-ink-300 hover:shadow-xs cursor-pointer"
        }`}
      >
        {/* Top/Main details row: Avatars, Names, and Mobile Amount */}
        <div className="flex items-center justify-between gap-3 min-w-0 w-full sm:w-auto">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            {/* Dual Avatars with Arrow */}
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

            {/* Transfer Info */}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-ink-900 truncate">
                <span className={isYouPayer ? "text-leaf-800 font-bold" : "text-ink-900"}>
                  {isYouPayer ? "You" : item.fromName}
                </span>
                <span className="font-normal text-ink-500">
                  {isYouPayer ? "owe" : "owes"}
                </span>
                <span className={isYouPayee ? "text-leaf-800 font-bold" : "text-ink-900"}>
                  {isYouPayee ? "You" : item.toName}
                </span>
              </div>
              <div className="flex items-center gap-1 mt-0.5 text-xs">
                {isYouPayer ? (
                  payee?.upiId ? (
                    <span className="inline-flex items-center gap-1 text-leaf-700 font-medium text-[11px]">
                      <Zap className="h-3 w-3 text-leaf-600 fill-leaf-600" />
                      Pay via UPI
                    </span>
                  ) : (
                    <span className="text-ink-400 text-[11px]">Cash / Bank Transfer</span>
                  )
                ) : isYouPayee ? (
                  !currentUser?.upiId ? (
                    <span className="inline-flex items-center gap-1 text-amber-700 font-medium text-[11px]">
                      ⚠️ Add UPI to get paid
                    </span>
                  ) : null
                ) : payee?.upiId ? (
                  <span className="inline-flex items-center gap-1 text-leaf-700 font-medium text-[11px]">
                    <Zap className="h-3 w-3 text-leaf-600 fill-leaf-600" />
                    UPI available
                  </span>
                ) : (
                  <span className="text-ink-400 text-[11px]">Cash / Bank Transfer</span>
                )}
              </div>
            </div>
          </div>

          {/* Amount on Mobile (shown on top row, right aligned) */}
          <span className="sm:hidden text-sm sm:text-base font-bold text-ink-900 tabular-nums shrink-0 pl-2">
            {money(item.amountMinor, currency)}
          </span>
        </div>

        {/* Action Buttons & Desktop Amount */}
        <div className="flex items-center justify-end gap-2 sm:gap-3 shrink-0 w-full sm:w-auto pt-2 sm:pt-0 border-t border-ink-100 sm:border-0">
          {/* Amount on Desktop (next to action buttons) */}
          <span className="hidden sm:inline-block text-base font-bold text-ink-900 tabular-nums">
            {money(item.amountMinor, currency)}
          </span>

          {!readOnly && (
            <div className="flex items-center gap-2 w-full sm:w-auto">
              {/* If someone owes YOU: Show WhatsApp Remind button */}
              {isYouPayee && (
                <a
                  href={getCreditorReminderWhatsAppUrl(item)}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-xl border border-leaf-200 bg-leaf-50 text-leaf-800 hover:bg-leaf-100 text-xs font-semibold transition-colors"
                  title="Remind on WhatsApp"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-leaf-600" />
                  <span>Remind</span>
                </a>
              )}

              <Button
                size="sm"
                variant={isYouPayer ? "default" : "outline"}
                className={`h-8 text-xs font-semibold rounded-xl cursor-pointer ${
                  isYouPayee ? "flex-1 sm:flex-initial" : "w-full sm:w-auto"
                } ${
                  isYouPayer
                    ? "bg-leaf-600 hover:bg-leaf-700 text-white shadow-xs"
                    : "border-ink-200 text-ink-700 hover:bg-ink-100 hover:text-ink-900"
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  openSettleModal(item);
                }}
              >
                {isYouPayer ? "Settle Up" : isYouPayee ? "Mark Received" : "Record Payment"}
              </Button>
            </div>
          )}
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

      {/* 2. Net Balances Overview Chips (2-Column Grid on Mobile, Max 4 + Show More) */}
      {balances && balances.length > 0 && (
        <div className="rounded-2xl border border-ink-200/90 bg-white p-3.5 sm:p-4 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold tracking-normal text-ink-600">
              <Sparkles className="h-3.5 w-3.5 text-leaf-600" />
              <span>Net Balances</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {visibleBalances.map((b) => {
              const isPositive = b.netMinor > 0;
              const isZero = b.netMinor === 0;
              return (
                <div
                  key={b.participantId}
                  className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium border shadow-2xs min-w-0 ${
                    isZero
                      ? "border-ink-200 bg-ink-50/80 text-ink-500"
                      : isPositive
                      ? "border-emerald-200 bg-emerald-50/80 text-emerald-900"
                      : "border-danger-200 bg-danger-50/80 text-danger-900"
                  }`}
                >
                  <UserAvatar
                    name={b.participantName}
                    size="xs"
                    className="h-4 w-4 text-[8px]"
                    showBorder={false}
                  />
                  <span className="font-semibold truncate">{b.participantName}:</span>
                  <span className="shrink-0">
                    {isZero ? (
                      <span className="inline-flex items-center gap-0.5 text-ink-500 font-normal">
                        <Check className="h-3 w-3 text-emerald-600 inline" /> Settled
                      </span>
                    ) : (
                      <>
                        {isPositive ? "+" : ""}
                        {money(b.netMinor, currency)}
                      </>
                    )}
                  </span>
                </div>
              );
            })}
          </div>

          {hasMoreBalances && (
            <div className="pt-0.5">
              <button
                type="button"
                onClick={() => setShowAllBalances((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-leaf-700 hover:text-leaf-800 hover:underline transition-colors cursor-pointer"
              >
                {showAllBalances ? (
                  <>
                    <span>Show less</span>
                    <ChevronUp className="h-3.5 w-3.5" />
                  </>
                ) : (
                  <>
                    <span>+ Show {sortedBalances.length - 4} more members</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* 3. Completed Payments Ledger Section */}
      {settlementHistory && settlementHistory.length > 0 && (
        <div className="space-y-2.5 pt-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-sm font-semibold tracking-normal text-ink-500">
              <History className="h-4 w-4 text-leaf-600" />
              <span>Payment History</span>
            </div>
            <Badge variant="outline" className="text-xs text-leaf-800 font-semibold bg-leaf-50 border-leaf-200">
              Settled: {money(totalSettledMinor, currency)}
            </Badge>
          </div>

          <div className="space-y-2">
            {settlementHistory.map((historyItem) => {
              const isConfirmingUndo = pendingUndoId === historyItem.id;

              return (
                <div
                  key={historyItem.id}
                  className="rounded-2xl border border-ink-200/80 bg-ink-50/70 p-3 sm:p-3.5 text-xs transition-all"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex items-center gap-1 shrink-0">
                        <UserAvatar
                          name={historyItem.fromName}
                          size="xs"
                          className="h-6 w-6 text-[9px]"
                        />
                        <ArrowRight className="h-3 w-3 text-ink-300" />
                        <UserAvatar
                          name={historyItem.toName}
                          size="xs"
                          className="h-6 w-6 text-[9px]"
                        />
                      </div>

                      <div className="min-w-0 ml-0.5">
                        <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-ink-900 truncate">
                          <span>{historyItem.fromName}</span>
                          <span className="font-normal text-ink-500">paid</span>
                          <span>{historyItem.toName}</span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-500">
                          <span>{formatDateTime(historyItem.date || historyItem.createdAt)}</span>
                          {historyItem.note && (
                            <>
                              <span>&bull;</span>
                              <span className="italic text-ink-600">&ldquo;{historyItem.note}&rdquo;</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 pl-2">
                      <span className="font-bold text-ink-900 text-xs sm:text-sm tabular-nums">
                        {money(historyItem.amountMinor, currency)}
                      </span>
                      {!readOnly && onDeleteSettlement && !isConfirmingUndo && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-ink-400 hover:text-danger-600 rounded-lg cursor-pointer"
                          title="Undo payment"
                          onClick={() => setPendingUndoId(historyItem.id)}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Dedicated Undo Confirmation Row (Leaves main text untouched, never squishes!) */}
                  {isConfirmingUndo && (
                    <div className="mt-2.5 pt-2 border-t border-ink-200/60 flex items-center justify-between gap-2 animate-in fade-in duration-150">
                      <span className="text-[11px] font-semibold text-danger-700">
                        Undo this payment?
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          size="sm"
                          variant="destructive"
                          className="h-6 px-2 text-[11px] font-bold rounded-lg cursor-pointer"
                          onClick={() => {
                            onDeleteSettlement(historyItem.id);
                            setPendingUndoId(null);
                          }}
                        >
                          Yes, Undo
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 px-2 text-[11px] rounded-lg text-ink-500 hover:text-ink-900 cursor-pointer"
                          onClick={() => setPendingUndoId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. Settle / Receive Action Modal */}
      {activeItem && (
        <Dialog open={Boolean(activeItem)} onOpenChange={(open) => !open && setActiveItem(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-center sm:text-left">
                {isReceiverMode ? "Confirm Payment Received" : "Settle Payment"}
              </DialogTitle>
              <DialogDescription className="text-center sm:text-left">
                {isReceiverMode
                  ? `Verify you received payment from ${activeItem.fromName}`
                  : `Confirm payment from ${activeItem.fromName} to ${activeItem.toName}`}
              </DialogDescription>
            </DialogHeader>

            {/* Recipient & Payer Card */}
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

            {/* If RECEIVER MODE: Only confirm received, no UPI app links / QR codes! */}
            {isReceiverMode ? (
              <div className="space-y-3 pt-1">
                <div className="rounded-xl border border-leaf-200 bg-leaf-50/60 p-3 text-xs text-leaf-900">
                  <p className="font-semibold">Confirming that {activeItem.fromName} settled this with you.</p>
                  <p className="mt-0.5 text-leaf-800/80">
                    Once recorded, {activeItem.fromName}&apos;s debt to you will be cleared.
                  </p>
                </div>

                {/* Optional payment note */}
                {!readOnly && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold tracking-normal text-ink-500">
                      Payment Note (Optional)
                    </label>
                    <Input
                      placeholder="e.g. Received via GPay, Cash handed over"
                      maxLength={100}
                      value={settleNote}
                      onChange={(e) => setSettleNote(e.target.value)}
                    />
                  </div>
                )}

                {!readOnly && onRecordSettlement && (
                  <div className="pt-2">
                    <Button
                      className="w-full rounded-xl bg-leaf-600 text-white hover:bg-leaf-700 font-semibold text-xs sm:text-sm h-11 shadow-sm cursor-pointer"
                      disabled={recording}
                      onClick={handleConfirmPayment}
                    >
                      <Check className="h-4 w-4 mr-1.5" />
                      {recording ? "Confirming…" : "Confirm Payment Received"}
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              /* If PAYER MODE or SPECTATOR: Show UPI payment options */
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
                        {showQr ? "Hide QR" : "Show QR code for a friend to scan"}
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
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 space-y-2">
                    <div>
                      <p className="font-semibold">{activePayee?.name || activeItem.toName} hasn&apos;t added a UPI ID yet.</p>
                      <p className="mt-0.5 text-amber-800/80">
                        You can pay via cash or net banking, then record the settlement below.
                      </p>
                    </div>
                    <a
                      href={getRequestUpiWhatsAppUrl(activeItem, activePayee)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 hover:bg-amber-100/60 font-semibold text-xs transition-colors"
                    >
                      <MessageSquare className="h-3.5 w-3.5 text-leaf-600" />
                      <span>Ask {activePayee?.name || activeItem.toName} for UPI on WhatsApp</span>
                    </a>
                  </div>
                )}

                {/* Optional payment note */}
                {!readOnly && (
                  <div className="pt-1 space-y-1.5">
                    <label className="text-xs font-semibold tracking-normal text-ink-500">
                      Payment Note (Optional)
                    </label>
                    <Input
                      placeholder="e.g. Paid via GPay, Cash handed over"
                      maxLength={100}
                      value={settleNote}
                      onChange={(e) => setSettleNote(e.target.value)}
                    />
                  </div>
                )}

                {/* Record Payment Button */}
                {!readOnly && onRecordSettlement && (
                  <div className="pt-2 flex flex-col gap-2">
                    <Button
                      className="w-full rounded-xl bg-leaf-600 text-white hover:bg-leaf-700 font-semibold text-xs sm:text-sm h-11 shadow-sm cursor-pointer"
                      disabled={recording}
                      onClick={handleConfirmPayment}
                    >
                      <Check className="h-4 w-4 mr-1.5" />
                      {recording ? "Recording payment…" : "Mark as Paid"}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
