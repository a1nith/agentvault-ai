import { useState } from "react";
import { Check, Copy, GitBranch } from "lucide-react";
import type { ProjectWithStats, SessionHandoffBrief } from "../types/vault";
import { api, ApiClientError } from "../lib/api";
import {
  categoryColorClass,
  categoryLabel,
  copyText,
  formatTimestamp,
} from "../lib/format";

interface SessionHandoffViewProps {
  activeProject: ProjectWithStats | null;
  configured: boolean;
  onGoToProjects: () => void;
  brief: SessionHandoffBrief | null;
  onBriefGenerated: (brief: SessionHandoffBrief | null) => void;
}

export function SessionHandoffView({
  activeProject,
  configured,
  onGoToProjects,
  brief,
  onBriefGenerated,
}: SessionHandoffViewProps) {
  const [focusGoal, setFocusGoal] = useState("");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!activeProject) {
    return (
      <div className="rounded-lg border border-[#1F2B42] bg-[#101726] px-6 py-16 text-center">
        <h1 className="text-xl font-semibold text-[#F1F5F9]">
          Select a project to prepare a session handoff
        </h1>
        <p className="mx-auto mt-2 max-w-md text-[14px] text-[#94A3B8]">
          Session handoffs retrieve verified fixes, failures, and architectural decisions directly from the active project&apos;s Geniffy space before generating a prompt.
        </p>
        <button
          type="button"
          onClick={onGoToProjects}
          className="mt-6 rounded-md bg-[#7C6AF6] px-4 py-2 text-[13.5px] font-medium text-white hover:bg-[#6D5CE7]"
        >
          Go to My Projects
        </button>
      </div>
    );
  }

  async function handleGenerate(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!activeProject) return;
    setError(null);
    setGenerating(true);
    try {
      const result = await api.prepareHandoff(activeProject.id, {
        focusGoal: focusGoal.trim(),
      });
      onBriefGenerated(result);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? `${err.message}${err.requestId ? ` (Request ID: ${err.requestId})` : ""}`
          : "Failed to prepare session handoff.",
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleCopy() {
    if (!brief) return;
    const ok = await copyText(brief.copyablePrompt);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  const matchesActiveProject = brief?.project.id === activeProject.id;

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9] sm:text-[28px]">
          Session handoff
        </h1>
        <p className="max-w-2xl text-[14.5px] leading-relaxed text-[#94A3B8]">
          Generate a structured, copyable prompt for a fresh coding agent. Memory retrieval from{" "}
          <span className="font-mono text-[12.5px] text-[#CBD5E1]">
            {activeProject.spaceId}
          </span>{" "}
          always executes before the brief is assembled.
        </p>
      </div>

      {/* Controls */}
      <form
        onSubmit={handleGenerate}
        className="rounded-lg border border-[#1F2B42] bg-[#101726] p-6 space-y-4"
      >
        <div>
          <label
            htmlFor="handoff-focus"
            className="mb-1.5 block text-[12.5px] font-medium text-[#CBD5E1]"
          >
            Focus for next session (optional)
          </label>
          <input
            id="handoff-focus"
            type="text"
            value={focusGoal}
            onChange={(e) => setFocusGoal(e.target.value)}
            placeholder="e.g., Fix refresh routing and finalize authentication middleware"
            disabled={!configured || generating}
            className="w-full rounded-md border border-[#1F2B42] bg-[#090D16] px-3.5 py-2.5 text-[14px] text-[#F1F5F9] placeholder-[#64748B] focus:border-[#4E8DF5] focus:outline-none disabled:opacity-50"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12.5px] text-[#7C8EA6]">
            Step 1: Retrieve from Geniffy · Step 2: Synthesize grounded context brief
          </p>
          <button
            type="submit"
            disabled={!configured || generating}
            className="inline-flex items-center gap-2 rounded-md bg-[#7C6AF6] px-5 py-2 text-[13.5px] font-medium text-white transition-colors hover:bg-[#6D5CE7] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
          >
            <GitBranch className="h-4 w-4" aria-hidden="true" />
            {generating ? "Retrieving & building..." : "Prepare Next Session"}
          </button>
        </div>

        {error && (
          <p className="text-[13px] text-rose-400" role="alert">
            {error}
          </p>
        )}
      </form>

      {/* Output brief */}
      {matchesActiveProject && brief && (
        <div className="space-y-6">
          {brief.warning && (
            <div className="rounded-lg border border-amber-500/30 bg-[#151E30] px-4 py-3 text-[13px] text-amber-300">
              {brief.warning}
            </div>
          )}

          {/* Summary metadata bar */}
          <div className="rounded-lg border border-[#1F2B42] bg-[#101726] p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-[#F1F5F9]">
                Brief summary
              </h2>
              <div className="flex flex-wrap items-center gap-x-2 text-[12px] text-[#7C8EA6]">
                <span className="font-mono tabular-nums">
                  {brief.retrievalStats.sourcesRetrieved} sources retrieved
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {brief.retrievalStats.factsRetrieved} facts
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {brief.synthesizedWith === "gemini"
                    ? "Synthesized with Gemini"
                    : "Direct Geniffy retrieval"}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {formatTimestamp(brief.generatedAt)}
                </span>
              </div>
            </div>
            <p className="text-[14px] leading-relaxed text-[#E2E8F0]">
              {brief.summary}
            </p>
          </div>

          {/* Copyable agent prompt */}
          <section className="rounded-lg border border-[#1F2B42] bg-[#101726] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold text-[#F1F5F9]">
                  Copyable prompt for next coding agent
                </h2>
                <p className="mt-0.5 text-[13px] text-[#94A3B8]">
                  Paste this at the start of a new development session.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#7C6AF6] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#6D5CE7] whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Copied prompt
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy prompt
                  </>
                )}
              </button>
            </div>
            <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap break-words rounded-md bg-[#090D16] p-4 font-mono text-[12.5px] leading-relaxed text-[#E2E8F0]">
              {brief.copyablePrompt}
            </pre>
          </section>

          {/* Structured breakdown */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <BriefSection
              title="Successful fixes"
              items={brief.successfulFixes}
              accentClass="text-emerald-400"
              emptyText="No successful fixes recorded in memory yet."
            />
            <BriefSection
              title="Failed approaches to avoid"
              items={brief.failedApproaches}
              accentClass="text-rose-400"
              emptyText="No failed solutions recorded in memory yet."
            />
            <BriefSection
              title="Architectural decisions"
              items={brief.architecturalDecisions}
              accentClass="text-violet-400"
              emptyText="No architectural decisions recorded in memory yet."
            />
            <BriefSection
              title="Pending tasks"
              items={brief.pendingTasks}
              accentClass="text-amber-400"
              emptyText="No pending tasks explicitly stored in memory."
            />
          </div>

          {brief.codingInstructions.length > 0 && (
            <BriefSection
              title="Coding instructions & configuration"
              items={brief.codingInstructions}
              accentClass="text-sky-400"
              emptyText=""
            />
          )}

          {/* Source provenance */}
          {brief.sources.length > 0 && (
            <section className="rounded-lg border border-[#1F2B42] bg-[#101726] p-6 space-y-3">
              <h2 className="text-[15px] font-semibold text-[#F1F5F9]">
                Retrieved Geniffy sources
              </h2>
              <ul className="divide-y divide-[#1F2B42]">
                {brief.sources.map((src) => (
                  <li
                    key={src.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13px]"
                  >
                    <span className="font-medium text-[#E2E8F0]">
                      {src.title}
                    </span>
                    <span className="flex items-center gap-2 text-[12px] text-[#7C8EA6]">
                      <span className={categoryColorClass(src.category)}>
                        {categoryLabel(src.category)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatTimestamp(src.addedAt)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function BriefSection({
  title,
  items,
  accentClass,
  emptyText,
}: {
  title: string;
  items: string[];
  accentClass: string;
  emptyText: string;
}) {
  return (
    <section className="rounded-lg border border-[#1F2B42] bg-[#101726] p-5 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className={`text-[14.5px] font-semibold ${accentClass}`}>
          {title}
        </h3>
        <span className="font-mono text-[12px] tabular-nums text-[#7C8EA6]">
          {items.length}
        </span>
      </div>
      {items.length === 0 ? (
        <p className="text-[13px] text-[#7C8EA6]">{emptyText}</p>
      ) : (
        <ul className="space-y-2.5 text-[13.5px] leading-relaxed text-[#E2E8F0]">
          {items.map((item, idx) => (
            <li
              key={idx}
              className="border-t border-[#1F2B42] pt-2.5 first:border-t-0 first:pt-0"
            >
              {item}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
