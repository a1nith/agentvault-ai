import { useState } from "react";
import { Search } from "lucide-react";
import type { MemorySearchResponse, ProjectWithStats } from "../types/vault";
import { api, ApiClientError } from "../lib/api";
import { formatTimestamp } from "../lib/format";

interface SearchMemoriesViewProps {
  activeProject: ProjectWithStats | null;
  configured: boolean;
  onGoToProjects: () => void;
}

export function SearchMemoriesView({
  activeProject,
  configured,
  onGoToProjects,
}: SearchMemoriesViewProps) {
  const [query, setQuery] = useState("");
  const [includeAsk, setIncludeAsk] = useState(true);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MemorySearchResponse | null>(null);

  if (!activeProject) {
    return (
      <div className="rounded-lg border border-[#1F2B42] bg-[#101726] px-6 py-16 text-center">
        <h1 className="text-xl font-semibold text-[#F1F5F9]">
          Select a project to search its memory
        </h1>
        <p className="mx-auto mt-2 max-w-md text-[14px] text-[#94A3B8]">
          Retrieval is strictly scoped to one isolated Geniffy project space at a time so private memories never mix across projects.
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

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!activeProject) return;
    setError(null);

    if (query.trim().length < 2) {
      setError("Enter at least 2 characters to search memory.");
      return;
    }

    setSearching(true);
    try {
      const res = await api.searchMemories(activeProject.id, {
        query: query.trim(),
        limit: 12,
        includeAsk,
      });
      setResult(res);
    } catch (err) {
      setResult(null);
      setError(
        err instanceof ApiClientError
          ? `${err.message}${err.requestId ? ` (Request ID: ${err.requestId})` : ""}`
          : "Search failed against Geniffy.",
      );
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9] sm:text-[28px]">
          Search memories
        </h1>
        <p className="max-w-2xl text-[14.5px] leading-relaxed text-[#94A3B8]">
          Query{" "}
          <span className="font-medium text-[#F1F5F9]">
            {activeProject.name}
          </span>{" "}
          directly in Geniffy (<span className="font-mono text-[12.5px] text-[#7C8EA6]">{activeProject.spaceId}</span>). Only verified stored context is returned — when nothing matches, it says so clearly.
        </p>
      </div>

      {/* Search bar */}
      <form
        onSubmit={handleSearch}
        className="rounded-lg border border-[#1F2B42] bg-[#101726] p-6 space-y-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C8EA6]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., What was the solution to the blank screen problem?"
              disabled={!configured || searching}
              className="w-full rounded-md border border-[#1F2B42] bg-[#090D16] py-2.5 pl-10 pr-4 text-[14px] text-[#F1F5F9] placeholder-[#64748B] focus:border-[#4E8DF5] focus:outline-none disabled:opacity-50"
            />
          </div>
          <button
            type="submit"
            disabled={!configured || searching}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-[#7C6AF6] px-5 py-2.5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#6D5CE7] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {searching ? "Retrieving..." : "Retrieve memory"}
          </button>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-[#94A3B8]">
          <input
            type="checkbox"
            checked={includeAsk}
            onChange={(e) => setIncludeAsk(e.target.checked)}
            className="h-4 w-4 rounded border-[#2C3C5A] bg-[#090D16] accent-[#7C6AF6]"
          />
          Include checked direct answer from Geniffy memory
        </label>

        {error && (
          <p className="text-[13px] text-rose-400" role="alert">
            {error}
          </p>
        )}
      </form>

      {/* Results */}
      {result && (
        <div className="space-y-6">
          {/* Checked direct answer if enabled */}
          {result.directAnswer && (
            <section className="rounded-lg border border-[#1F2B42] bg-[#101726] p-6">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[15px] font-semibold text-[#F1F5F9]">
                  Direct answer from memory
                </h2>
                <span className="font-mono text-[11.5px] text-[#7C8EA6]">
                  {result.spaceId}
                </span>
              </div>
              {result.directAnswer.answer ? (
                <p className="text-[14.5px] leading-relaxed text-[#E2E8F0]">
                  {result.directAnswer.answer}
                </p>
              ) : (
                <p className="text-[14px] text-[#94A3B8]">
                  {result.directAnswer.message ||
                    "Nothing stored in this project's Geniffy memory supports an answer to this query."}
                </p>
              )}
              {result.directAnswer.clash && (
                <p className="mt-3 text-[12.5px] text-amber-400">
                  Note: Geniffy detected conflicting memories related to this question.
                </p>
              )}
            </section>
          )}

          {/* Raw context() prompt block */}
          <section className="rounded-lg border border-[#1F2B42] bg-[#101726] p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-[#F1F5F9]">
                Retrieved Geniffy context
              </h2>
              <span className="text-[12.5px] text-[#7C8EA6]">
                {result.empty
                  ? "No relevant memory found"
                  : `${result.memories.length} distilled ${result.memories.length === 1 ? "fact" : "facts"}`}
              </span>
            </div>
            <pre className="whitespace-pre-wrap break-words rounded-md bg-[#090D16] p-4 font-mono text-[12.5px] leading-relaxed text-[#E2E8F0]">
              {result.context}
            </pre>
          </section>

          {/* Recently saved raw text matches */}
          {result.savedMatches.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-[15px] font-semibold text-[#F1F5F9]">
                Matching saved entries
              </h2>
              <div className="divide-y divide-[#1F2B42] overflow-hidden rounded-lg border border-[#1F2B42] bg-[#101726]">
                {result.savedMatches.map((match, idx) => (
                  <div key={`${match.source.id ?? idx}`} className="p-5 space-y-2">
                    <div className="flex flex-wrap items-center gap-x-2 text-[12.5px] text-[#7C8EA6]">
                      <span className="font-medium text-[#CBD5E1]">
                        {match.source.title || "Saved entry"}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Exact text match</span>
                    </div>
                    <p className="whitespace-pre-wrap font-mono text-[12.5px] leading-relaxed text-[#E2E8F0]">
                      {match.text}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Source-attributed distilled facts */}
          {result.memories.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-[15px] font-semibold text-[#F1F5F9]">
                Source memories
              </h2>
              <ul className="divide-y divide-[#1F2B42] overflow-hidden rounded-lg border border-[#1F2B42] bg-[#101726]">
                {result.memories.map((mem) => (
                  <li key={mem.id} className="p-5 space-y-1.5">
                    <p className="text-[14px] leading-relaxed text-[#F1F5F9]">
                      {mem.text}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[#7C8EA6]">
                      <span className="capitalize">{mem.kind}</span>
                      {mem.source?.title && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#94A3B8]">
                            Source: {mem.source.title}
                          </span>
                        </>
                      )}
                      {mem.learnedAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatTimestamp(mem.learnedAt)}
                          </span>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Extracted lessons / episodes / intentions if present */}
          {(result.lessons.length > 0 || result.intentions.length > 0) && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {result.lessons.length > 0 && (
                <section className="rounded-lg border border-[#1F2B42] bg-[#101726] p-5 space-y-3">
                  <h2 className="text-[15px] font-semibold text-[#F1F5F9]">
                    Lessons & rules
                  </h2>
                  <ul className="space-y-2.5 text-[13.5px] text-[#CBD5E1]">
                    {result.lessons.map((l) => (
                      <li key={l.id} className="border-t border-[#1F2B42] pt-2.5 first:border-t-0 first:pt-0">
                        <p>{l.statement}</p>
                        {l.appliesWhen && (
                          <p className="mt-0.5 text-[12px] text-[#7C8EA6]">
                            Applies when: {l.appliesWhen}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {result.intentions.length > 0 && (
                <section className="rounded-lg border border-[#1F2B42] bg-[#101726] p-5 space-y-3">
                  <h2 className="text-[15px] font-semibold text-[#F1F5F9]">
                    Open tasks & intentions
                  </h2>
                  <ul className="space-y-2.5 text-[13.5px] text-[#CBD5E1]">
                    {result.intentions.map((it) => (
                      <li key={it.id} className="border-t border-[#1F2B42] pt-2.5 first:border-t-0 first:pt-0">
                        <p>{it.what}</p>
                        <p className="mt-0.5 text-[12px] text-[#7C8EA6]">
                          Status: {it.status || "open"}
                          {it.when ? ` · ${it.when}` : ""}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
