import { useCallback, useEffect, useState } from "react";
import { FileText, RefreshCw, Save, Trash2, X } from "lucide-react";
import {
  CATEGORY_MAP,
  MEMORY_CATEGORIES,
  type MemoryCategory,
  type ProjectMemoriesResponse,
  type ProjectWithStats,
  type VaultSourceItem,
} from "../types/vault";
import { api, ApiClientError } from "../lib/api";
import {
  categoryColorClass,
  categoryLabel,
  formatTimestamp,
  sourceStatusLabel,
} from "../lib/format";

interface MemoryVaultViewProps {
  activeProject: ProjectWithStats | null;
  configured: boolean;
  onGoToProjects: () => void;
  onMemoryMutated: () => void;
}

const FILTER_TABS: Array<{ id: string; label: string }> = [
  { id: "all", label: "All entries" },
  { id: "successful_fix", label: "Successful fixes" },
  { id: "failed_solution", label: "Failed attempts" },
  { id: "architectural_decision", label: "Decisions" },
  { id: "coding_instruction", label: "Instructions" },
  { id: "project_config", label: "Configurations" },
  { id: "session_summary", label: "Session summaries" },
];

export function MemoryVaultView({
  activeProject,
  configured,
  onGoToProjects,
  onMemoryMutated,
}: MemoryVaultViewProps) {
  const [category, setCategory] = useState<MemoryCategory>("successful_fix");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [waitForLearning, setWaitForLearning] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const [filter, setFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"timeline" | "facts">("timeline");
  const [data, setData] = useState<ProjectMemoriesResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedSource, setSelectedSource] = useState<{
    source: VaultSourceItem;
    text: string;
  } | null>(null);
  const [loadingSourceId, setLoadingSourceId] = useState<string | null>(null);
  const [deletingSourceId, setDeletingSourceId] = useState<string | null>(null);
  const [deletingFactId, setDeletingFactId] = useState<number | null>(null);

  const loadMemories = useCallback(async () => {
    if (!activeProject || !configured) {
      setData(null);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const res = await api.getProjectMemories(activeProject.id, filter);
      setData(res);
    } catch (err) {
      setLoadError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to load memories from Geniffy.",
      );
    } finally {
      setLoading(false);
    }
  }, [activeProject, configured, filter]);

  useEffect(() => {
    loadMemories();
  }, [loadMemories]);

  useEffect(() => {
    setSelectedSource(null);
  }, [activeProject?.id]);

  if (!activeProject) {
    return (
      <div className="rounded-lg border border-[#1F2B42] bg-[#101726] px-6 py-16 text-center">
        <h1 className="text-xl font-semibold text-[#F1F5F9]">
          Select or create a project first
        </h1>
        <p className="mx-auto mt-2 max-w-md text-[14px] text-[#94A3B8]">
          Memories are stored inside isolated per-project Geniffy spaces. Create a project to open its Memory Vault.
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

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!activeProject) return;
    setSaveError(null);
    setSaveSuccess(null);

    if (title.trim().length < 2) {
      setSaveError("Please enter a concise title for this memory.");
      return;
    }
    if (content.trim().length < 5) {
      setSaveError("Please enter the memory details before saving.");
      return;
    }

    setSaving(true);
    try {
      const res = await api.addMemory(activeProject.id, {
        title: title.trim(),
        category,
        content: content.trim(),
        waitForLearning,
      });
      setTitle("");
      setContent("");
      setSaveSuccess(
        res.learningPending
          ? `Saved to Geniffy space "${res.spaceId}". Fact indexing is running in the background.`
          : `Saved and indexed in Geniffy space "${res.spaceId}".`,
      );
      await loadMemories();
      onMemoryMutated();
    } catch (err) {
      setSaveError(
        err instanceof ApiClientError
          ? `${err.message}${err.requestId ? ` (Request ID: ${err.requestId})` : ""}`
          : "Failed to save memory to Geniffy.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleInspectSource(source: VaultSourceItem) {
    if (!activeProject) return;
    setLoadingSourceId(source.id);
    setLoadError(null);
    try {
      const detail = await api.getSourceDetail(activeProject.id, source.id);
      setSelectedSource({ source: detail.source, text: detail.text });
    } catch (err) {
      setLoadError(
        err instanceof ApiClientError
          ? err.message
          : "Could not retrieve verbatim source text from Geniffy.",
      );
    } finally {
      setLoadingSourceId(null);
    }
  }

  async function handleDeleteSource(sourceId: string) {
    if (!activeProject) return;
    setDeletingSourceId(sourceId);
    try {
      await api.deleteSource(activeProject.id, sourceId);
      if (selectedSource?.source.id === sourceId) {
        setSelectedSource(null);
      }
      await loadMemories();
      onMemoryMutated();
    } catch (err) {
      setLoadError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to delete memory source.",
      );
    } finally {
      setDeletingSourceId(null);
    }
  }

  async function handleDeleteFact(memoryId: number) {
    if (!activeProject) return;
    setDeletingFactId(memoryId);
    try {
      await api.deleteFact(activeProject.id, memoryId);
      await loadMemories();
      onMemoryMutated();
    } catch (err) {
      setLoadError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to delete distilled fact.",
      );
    } finally {
      setDeletingFactId(null);
    }
  }

  const activeCategoryMeta = CATEGORY_MAP[category];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9] sm:text-[28px]">
            Memory Vault
          </h1>
          <p className="text-[14px] text-[#94A3B8]">
            Project{" "}
            <span className="font-medium text-[#F1F5F9]">
              {activeProject.name}
            </span>{" "}
            <span aria-hidden="true" className="mx-1 text-[#475569]">
              ·
            </span>
            <span className="font-mono text-[12.5px] text-[#7C8EA6]">
              {activeProject.spaceId}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-3 text-[12.5px] font-mono tabular-nums text-[#7C8EA6]">
          <span>{data?.totalSources ?? activeProject.sourceCount} saved</span>
          <span aria-hidden="true">·</span>
          <span>{data?.totalMemories ?? activeProject.memoryCount} facts</span>
        </div>
      </div>

      {/* Save new memory form */}
      <form
        onSubmit={handleSave}
        className="rounded-lg border border-[#1F2B42] bg-[#101726] p-6 space-y-5"
      >
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[15.5px] font-semibold text-[#F1F5F9]">
              Save a project memory
            </h2>
            <p className="mt-0.5 text-[13px] text-[#94A3B8]">
              {activeCategoryMeta.description}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-4">
            <label
              htmlFor="memory-category"
              className="mb-1.5 block text-[12.5px] font-medium text-[#CBD5E1]"
            >
              Category
            </label>
            <select
              id="memory-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as MemoryCategory)}
              disabled={!configured || saving}
              className="w-full rounded-md border border-[#1F2B42] bg-[#090D16] px-3 py-2 text-[14px] text-[#F1F5F9] focus:border-[#4E8DF5] focus:outline-none disabled:opacity-50"
            >
              {MEMORY_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-8">
            <label
              htmlFor="memory-title"
              className="mb-1.5 block text-[12.5px] font-medium text-[#CBD5E1]"
            >
              Title
            </label>
            <input
              id="memory-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Fix blank screen on browser refresh"
              disabled={!configured || saving}
              className="w-full rounded-md border border-[#1F2B42] bg-[#090D16] px-3.5 py-2 text-[14px] text-[#F1F5F9] placeholder-[#64748B] focus:border-[#4E8DF5] focus:outline-none disabled:opacity-50"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="memory-content"
            className="mb-1.5 block text-[12.5px] font-medium text-[#CBD5E1]"
          >
            Details
          </label>
          <textarea
            id="memory-content"
            rows={5}
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={activeCategoryMeta.placeholder}
            disabled={!configured || saving}
            className="w-full rounded-md border border-[#1F2B42] bg-[#090D16] px-3.5 py-2.5 font-mono text-[13px] leading-relaxed text-[#F1F5F9] placeholder-[#64748B] focus:border-[#4E8DF5] focus:outline-none disabled:opacity-50"
          />
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-[#94A3B8]">
            <input
              type="checkbox"
              checked={waitForLearning}
              onChange={(e) => setWaitForLearning(e.target.checked)}
              className="h-4 w-4 rounded border-[#2C3C5A] bg-[#090D16] accent-[#7C6AF6]"
            />
            Wait for Geniffy fact indexing before confirming
          </label>

          <button
            type="submit"
            disabled={!configured || saving}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-[#7C6AF6] px-5 py-2 text-[13.5px] font-medium text-white transition-colors hover:bg-[#6D5CE7] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            {saving ? "Saving to Geniffy..." : "Save memory"}
          </button>
        </div>

        {saveError && (
          <p className="text-[13px] text-rose-400" role="alert">
            {saveError}
          </p>
        )}
        {saveSuccess && (
          <p className="text-[13px] text-emerald-400" role="status">
            {saveSuccess}
          </p>
        )}
      </form>

      {/* Memory timeline & distilled facts */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <h2 className="text-[16px] font-semibold text-[#F1F5F9]">
              Memory timeline
            </h2>
            <div className="flex items-center rounded-md border border-[#1F2B42] bg-[#0C1220] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("timeline")}
                className={`rounded px-2.5 py-1 text-[12px] font-medium transition-colors whitespace-nowrap ${
                  viewMode === "timeline"
                    ? "bg-[#192438] text-[#F1F5F9]"
                    : "text-[#7C8EA6] hover:text-[#CBD5E1]"
                }`}
              >
                Saved entries
              </button>
              <button
                type="button"
                onClick={() => setViewMode("facts")}
                className={`rounded px-2.5 py-1 text-[12px] font-medium transition-colors whitespace-nowrap ${
                  viewMode === "facts"
                    ? "bg-[#192438] text-[#F1F5F9]"
                    : "text-[#7C8EA6] hover:text-[#CBD5E1]"
                }`}
              >
                Distilled facts
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={loadMemories}
            disabled={loading}
            className="inline-flex w-fit items-center gap-1.5 rounded-md border border-[#1F2B42] bg-[#101726] px-3 py-1.5 text-[12.5px] font-medium text-[#CBD5E1] hover:border-[#2C3C5A] hover:text-[#F1F5F9] disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </button>
        </div>

        {/* Category filter tabs */}
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Filter memories by category"
        >
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id;
            const count =
              tab.id === "all"
                ? data?.totalSources
                : data?.categoryCounts[tab.id];
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-[#7C6AF6]/15 text-[#F1F5F9]"
                    : "bg-[#101726] text-[#94A3B8] hover:bg-[#151E30] hover:text-[#F1F5F9]"
                }`}
              >
                {tab.label}
                {typeof count === "number" && count > 0 && (
                  <span className="ml-1.5 font-mono text-[11px] tabular-nums text-[#7C8EA6]">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {loadError && (
          <div className="rounded-lg border border-rose-500/30 bg-[#151E30] px-4 py-3 text-[13px] text-rose-300">
            {loadError}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className={selectedSource ? "xl:col-span-7" : "xl:col-span-12"}>
            <div className="overflow-hidden rounded-lg border border-[#1F2B42] bg-[#101726]">
              {loading && !data ? (
                <div className="divide-y divide-[#1F2B42]">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-20 animate-pulse bg-[#101726]" />
                  ))}
                </div>
              ) : viewMode === "timeline" ? (
                !data || data.sources.length === 0 ? (
                  <div className="px-6 py-12 text-center">
                    <p className="text-[14.5px] font-medium text-[#F1F5F9]">
                      {filter === "all"
                        ? "No memories saved for this project yet"
                        : "No memories match this category"}
                    </p>
                    <p className="mx-auto mt-1.5 max-w-sm text-[13px] text-[#94A3B8]">
                      Use the form above to record fixes, failures, or decisions in Geniffy.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-[#1F2B42]">
                    {data.sources.map((src) => {
                      const isSelected = selectedSource?.source.id === src.id;
                      return (
                        <li
                          key={src.id}
                          className={`p-5 transition-colors ${
                            isSelected ? "bg-[#151E30]" : "hover:bg-[#151E30]/60"
                          }`}
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0 flex-1 space-y-1">
                              <button
                                type="button"
                                onClick={() => handleInspectSource(src)}
                                className="text-left text-[15px] font-semibold text-[#F1F5F9] hover:text-[#9C8FFB]"
                              >
                                {src.title}
                              </button>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[#7C8EA6]">
                                <span className={categoryColorClass(src.category)}>
                                  {categoryLabel(src.category)}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{sourceStatusLabel(src.status)}</span>
                                {typeof src.facts === "number" && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono tabular-nums">
                                      {src.facts}{" "}
                                      {src.facts === 1 ? "fact" : "facts"}
                                    </span>
                                  </>
                                )}
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {formatTimestamp(src.addedAt)}
                                </span>
                              </div>
                              {src.error && (
                                <p className="pt-1 text-[12.5px] text-rose-400">
                                  {src.error}
                                </p>
                              )}
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleInspectSource(src)}
                                disabled={loadingSourceId === src.id}
                                className="inline-flex items-center gap-1.5 rounded-md border border-[#2C3C5A] px-2.5 py-1.5 text-[12px] font-medium text-[#CBD5E1] hover:bg-[#192438] disabled:opacity-50 whitespace-nowrap"
                              >
                                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                                {loadingSourceId === src.id
                                  ? "Loading..."
                                  : "View text"}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSource(src.id)}
                                disabled={deletingSourceId === src.id}
                                title="Delete source and its memories"
                                className="inline-flex items-center rounded-md border border-[#1F2B42] px-2.5 py-1.5 text-[#94A3B8] hover:border-rose-500/40 hover:text-rose-400 disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )
              ) : !data || data.memories.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <p className="text-[14.5px] font-medium text-[#F1F5F9]">
                    No distilled facts indexed yet
                  </p>
                  <p className="mx-auto mt-1.5 max-w-sm text-[13px] text-[#94A3B8]">
                    Geniffy extracts searchable facts automatically a few seconds after a memory entry is saved.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-[#1F2B42]">
                  {data.memories.map((fact) => (
                    <li
                      key={fact.id}
                      className="flex items-start justify-between gap-4 p-5 hover:bg-[#151E30]/60"
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <p className="text-[14px] leading-relaxed text-[#F1F5F9]">
                          {fact.text}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[#7C8EA6]">
                          <span className="capitalize">{fact.kind}</span>
                          {fact.source?.title && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#94A3B8]">
                                Source: {fact.source.title}
                              </span>
                            </>
                          )}
                          {fact.learnedAt && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {formatTimestamp(fact.learnedAt)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteFact(fact.id)}
                        disabled={deletingFactId === fact.id}
                        title="Forget this fact"
                        className="shrink-0 rounded-md border border-[#1F2B42] p-2 text-[#94A3B8] hover:border-rose-500/40 hover:text-rose-400 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Verbatim source inspection panel */}
          {selectedSource && (
            <aside className="xl:col-span-5">
              <div className="sticky top-20 rounded-lg border border-[#1F2B42] bg-[#101726] p-5">
                <div className="flex items-start justify-between gap-3 border-b border-[#1F2B42] pb-3.5">
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-semibold text-[#F1F5F9]">
                      {selectedSource.source.title}
                    </h3>
                    <p className="mt-1 text-[12px] text-[#7C8EA6]">
                      <span
                        className={categoryColorClass(
                          selectedSource.source.category,
                        )}
                      >
                        {categoryLabel(selectedSource.source.category)}
                      </span>
                      <span aria-hidden="true" className="mx-1.5">
                        ·
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatTimestamp(selectedSource.source.addedAt)}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedSource(null)}
                    aria-label="Close source viewer"
                    className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[#151E30] hover:text-[#F1F5F9]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <pre className="mt-4 max-h-[460px] overflow-auto whitespace-pre-wrap break-words rounded-md bg-[#090D16] p-4 font-mono text-[12.5px] leading-relaxed text-[#E2E8F0]">
                  {selectedSource.text || "No verbatim text returned."}
                </pre>

                <p className="mt-3 font-mono text-[11px] text-[#7C8EA6]">
                  Source ID: {selectedSource.source.id}
                </p>
              </div>
            </aside>
          )}
        </div>
      </section>
    </div>
  );
}
