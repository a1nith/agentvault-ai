import { AlertCircle, RefreshCw } from "lucide-react";

interface ConfigurationNoticeProps {
  message?: string | null;
  onRetry: () => void;
  onOpenSettings: () => void;
  retrying?: boolean;
}

export function ConfigurationNotice({
  message,
  onRetry,
  onOpenSettings,
  retrying,
}: ConfigurationNoticeProps) {
  return (
    <div className="rounded-lg border border-amber-500/30 bg-[#151E30] p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex gap-3">
          <AlertCircle
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-400"
            aria-hidden="true"
          />
          <div className="space-y-1.5">
            <h2 className="text-[15px] font-semibold text-[#F1F5F9]">
              Geniffy connection required
            </h2>
            <p className="max-w-2xl text-[13.5px] leading-relaxed text-[#94A3B8]">
              {message ||
                "GENIFFY_API_KEY is not configured in this environment. Add it as a server secret under Settings > Secrets so projects and memories can persist in Geniffy."}
            </p>
            <p className="text-[12.5px] text-[#7C8EA6]">
              No mock or browser-local fallback storage is used for memories.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenSettings}
            className="rounded-md border border-[#2C3C5A] bg-[#101726] px-3.5 py-2 text-[13px] font-medium text-[#F1F5F9] transition-colors hover:bg-[#192438] whitespace-nowrap shrink-0"
          >
            View setup
          </button>
          <button
            type="button"
            onClick={onRetry}
            disabled={retrying}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#7C6AF6] px-3.5 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#6D5CE7] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${retrying ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Retry
          </button>
        </div>
      </div>
    </div>
  );
}
