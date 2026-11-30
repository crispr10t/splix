import { toast } from "sonner";
import { money } from "@/utils/format";

export function buildSummaryShareText({
  groupName,
  expenses = [],
  settlements = [],
  currency,
  viewId
}) {
  const totalSpendMinor = (expenses || []).reduce((sum, e) => sum + e.amountMinor, 0);
  const lines = [
    `*${groupName || "Splix Group"}*`,
    "",
    `Total Spent: ${money(totalSpendMinor, currency)} (${expenses.length} ${expenses.length === 1 ? "bill" : "bills"})`,
    ""
  ];

  if (settlements.length) {
    lines.push("*Final Settlement Plan:*");
    settlements.forEach((item) => {
      lines.push(`• ${item.fromName} owes ${item.toName}: ${money(item.amountMinor, currency)}`);
    });
  } else {
    lines.push("*Final Settlement Plan:*");
    lines.push("All settled! No pending payments.");
  }

  if (viewId && typeof window !== "undefined") {
    lines.push("");
    lines.push(`View Link: ${window.location.origin}/view/${viewId}`);
  }

  return lines.join("\n");
}

export async function shareGroupSummary(params) {
  const text = buildSummaryShareText(params);

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: params.groupName || "Splix Summary",
        text
      });
      return;
    } catch (err) {
      if (err?.name === "AbortError") {
        return;
      }
      // Fall through to clipboard copy if native share fails
    }
  }

  await navigator.clipboard.writeText(text);
  toast.success("Summary copied to clipboard");
}
