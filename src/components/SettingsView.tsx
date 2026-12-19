import { RefreshCw } from "lucide-react";
import type { ServiceStatusResponse } from "../types/vault";
import { formatTimestamp } from "../lib/format";

interface SettingsViewProps {
  status: ServiceStatusResponse | null;
  loading: boolean;
  onRefresh: () => void;
}

export function SettingsView({ status, loading, onRefresh }: SettingsViewProps) {
  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9] sm:text-[28px]">
            Settings
          </h1>
          <p className="max-w-2xl text-[14.5px] leading-relaxed text-[#94A3B8]">
            Live server-side integration details for Geniffy and Gemini. Secret keys remain strictly on the server and are never exposed to the browser.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex w-fit items-center gap-1.5 rounded-md border border-[#2C3C5A] bg-[#101726] px-3.5 py-2 text-[13px] font-medium text-[#F1F5F9] hover:bg-[#192438] disabled:opacity-50 whitespace-nowrap"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Refresh status
        </button>
      </div>

      {/* Integration status */}
      <section className="overflow-hidden rounded-lg border border-[#1F2B42] bg-[#101726]">
        <div className="border-b border-[#1F2B42] px-6 py-4">
          <h2 className="text-[15.5px] font-semibold text-[#F1F5F9]">
            Server-side integrations
          </h2>
        </div>

        <dl className="divide-y divide-[#1F2B42]">
          <div className="flex flex-col gap-1 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <dt className="text-[13.5px] font-medium text-[#CBD5E1]">
              Geniffy SDK (<span className="font-mono text-[12px]">GENIFFY_API_KEY</span>)
            </dt>
            <dd
              className={`text-[13.5px] font-medium ${
                status?.geniffyConfigured && !status?.connectionError
                  ? "text-emerald-400"
                  : status?.geniffyConfigured && status?.connectionError
                    ? "text-rose-400"
                    : "text-amber-400"
              }`}
            >
              {status?.geniffyConfigured
                ? status.connectionError
                  ? "Configured (connection error)"
                  : "Connected"
                : "Not configured"}
            </dd>
          </div>

          <div className="flex flex-col gap-1 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <dt className="text-[13.5px] font-medium text-[#CBD5E1]">
              Geniffy region
            </dt>
            <dd className="font-mono text-[13px] text-[#94A3B8]">
              {status?.geniffyRegion ?? "in"}
            </dd>
          </div>

          <div className="flex flex-col gap-1 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <dt className="text-[13.5px] font-medium text-[#CBD5E1]">
              Gemini API (<span className="font-mono text-[12px]">GEMINI_API_KEY</span>)
            </dt>
            <dd
              className={`text-[13.5px] font-medium ${
                status?.geminiConfigured ? "text-emerald-400" : "text-amber-400"
              }`}
            >
              {status?.geminiConfigured ? "Configured" : "Not configured"}
            </dd>
          </div>

          {status?.account && (
            <div className="flex flex-col gap-1 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-[13.5px] font-medium text-[#CBD5E1]">
                Geniffy account key
              </dt>
              <dd className="font-mono text-[13px] text-[#94A3B8]">
                {status.account.name || status.account.memory}
              </dd>
            </div>
          )}

          <div className="flex flex-col gap-1 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <dt className="text-[13.5px] font-medium text-[#CBD5E1]">
              Active project memory spaces
            </dt>
            <dd className="font-mono text-[13px] tabular-nums text-[#F1F5F9]">
              {status?.activeSpacesCount ?? 0}
            </dd>
          </div>
        </dl>

        {status?.connectionError && (
          <div className="border-t border-rose-500/30 bg-[#151E30] px-6 py-3.5 text-[13px] text-rose-300">
            {status.connectionError}
          </div>
        )}
      </section>

      {/* Geniffy usage stats if available */}
      {status?.usage && (
        <section className="overflow-hidden rounded-lg border border-[#1F2B42] bg-[#101726]">
          <div className="border-b border-[#1F2B42] px-6 py-4">
            <h2 className="text-[15.5px] font-semibold text-[#F1F5F9]">
              Geniffy monthly usage
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-px bg-[#1F2B42] sm:grid-cols-3">
            <div className="bg-[#101726] px-6 py-5">
              <p className="text-[12.5px] text-[#7C8EA6]">Plan</p>
              <p className="mt-1.5 text-[16px] font-semibold capitalize text-[#F1F5F9]">
                {status.usage.plan}
                {status.usage.trial ? " (Trial)" : ""}
              </p>
            </div>
            <div className="bg-[#101726] px-6 py-5">
              <p className="text-[12.5px] text-[#7C8EA6]">Tokens learned</p>
              <p className="mt-1.5 font-mono text-[16px] tabular-nums text-[#F1F5F9]">
                {status.usage.learnedTokens.toLocaleString()} /{" "}
                {status.usage.includedTokens.toLocaleString()}
              </p>
            </div>
            <div className="bg-[#101726] px-6 py-5">
              <p className="text-[12.5px] text-[#7C8EA6]">Context answers</p>
              <p className="mt-1.5 font-mono text-[16px] tabular-nums text-[#F1F5F9]">
                {status.usage.answers.toLocaleString()} /{" "}
                {status.usage.includedAnswers.toLocaleString()}
              </p>
            </div>
          </div>
          <div className="border-t border-[#1F2B42] px-6 py-3 text-[12px] text-[#7C8EA6]">
            Billing period resets {formatTimestamp(status.usage.periodEnd)}
          </div>
        </section>
      )}

      {/* Secret configuration instructions (no input boxes!) */}
      <section className="rounded-lg border border-[#1F2B42] bg-[#101726] p-6 space-y-3">
        <h2 className="text-[15.5px] font-semibold text-[#F1F5F9]">
          Environment variables
        </h2>
        <p className="text-[13.5px] leading-relaxed text-[#94A3B8]">
          Configure these secrets in your hosting environment or AI Studio under{" "}
          <span className="font-medium text-[#F1F5F9]">
            Settings &gt; Secrets
          </span>
          . Values are read exclusively inside the Node.js Express server.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#1F2B42] text-[#7C8EA6]">
                <th className="py-2.5 pr-4 font-medium">Variable</th>
                <th className="py-2.5 pr-4 font-medium">Required</th>
                <th className="py-2.5 font-medium">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2B42] text-[#CBD5E1]">
              <tr>
                <td className="py-3 pr-4 font-mono text-[12.5px] text-[#F1F5F9]">
                  GENIFFY_API_KEY
                </td>
                <td className="py-3 pr-4">Yes</td>
                <td className="py-3 text-[#94A3B8]">
                  Persistent project registry and isolated per-project memory spaces.
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-mono text-[12.5px] text-[#F1F5F9]">
                  GENIFFY_REGION
                </td>
                <td className="py-3 pr-4">Optional</td>
                <td className="py-3 text-[#94A3B8]">
                  Geniffy account region (<code className="font-mono">in</code> or{" "}
                  <code className="font-mono">eu</code>). Defaults to{" "}
                  <code className="font-mono">in</code>.
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-mono text-[12.5px] text-[#F1F5F9]">
                  GEMINI_API_KEY
                </td>
                <td className="py-3 pr-4">Recommended</td>
                <td className="py-3 text-[#94A3B8]">
                  AI-assisted Session Handoff synthesis and grounded AI Assistant answers.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
