import { WifiOff } from "lucide-react";

export function OfflineBanner({ isOnline }) {
  if (isOnline) return null;

  return (
    <div className="rounded-xl border border-ink-200 bg-ink-50/90 dark:border-ink-800 dark:bg-ink-900/60 px-3.5 py-2.5 flex items-center gap-2 text-xs text-ink-700 dark:text-ink-300">
      <WifiOff className="h-4 w-4 text-ink-500 flex-shrink-0" />
      <span>You are offline. Changes are saved locally and will sync when reconnected.</span>
    </div>
  );
}
