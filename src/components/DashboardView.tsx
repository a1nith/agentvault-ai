import {
  ArrowRight,
  GitBranch,
  Plus,
  Search,
} from "lucide-react";
import type { DashboardSummary, ProjectWithStats } from "../types/vault";
import {
  categoryColorClass,
  categoryLabel,
  formatRelativeTime,
  sourceStatusLabel,
} from "../lib/format";
import type { NavView } from "./Sidebar";

interface DashboardViewProps {
  summary: DashboardSummary | null;
  loading: boolean;
  error: string | null;
  activeProject: ProjectWithStats | null;
  onSelectProject: (projectId: string) => void;
  onNavigate: (view: NavView) => void;
  onPrepareHandoff: () => void;
  onRetry: () => void;
}

export function DashboardView({
  summary,
  loading,
  error,
  activeProject,
  onSelectProject,
  onNavigate,
  onPrepareHandoff,
  onRetry,
}: DashboardViewProps) {
  if (loading && !summary) {
    return (
      <div className="space-y-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-lg border border-[#1F2B42] bg-[#101726]"
            />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-lg border border-[#1F2B42] bg-[#101726]" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header row with quick actions */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9] sm:text-[28px]">
            Shared memory overview
          </h1>
          <p className="max-w-2xl text-[14.5px] leading-relaxed text-[#94A3B8]">
            Prevent coding agents from repeating failed fixes, losing architectural context, or starting cold between sessions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate("search")}
            className="inline-flex items-center gap-2 rounded-md border border-[#2C3C5A] bg-[#101726] px-4 py-2 text-[13px] font-medium text-[#F1F5F9] transition-colors hover:bg-[#192438] whitespace-nowrap shrink-0"
          >
            <Search className="h-3.5 w-3.5 text-[#94A3B8]" aria-hidden="true" />
            Search memories
          </button>
          <button
            type="button"
            onClick={onPrepareHandoff}
            disabled={!activeProject}
            className="inline-flex items-center gap-2 rounded-md bg-[#7C6AF6] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#6D5CE7] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
            Prepare Next Session
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-4 rounded-lg border border-rose-500/30 bg-[#151E30] px-4 py-3 text-[13.5px] text-rose-300">
          <span>{error}</span>
          <button
            type="button"
            onClick={onRetry}
            className="text-[13px] font-medium text-[#F1F5F9] hover:underline whitespace-nowrap shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Primary real KPI row — unnested hairline surfaces */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-[#1F2B42] bg-[#101726] p-5">
          <p className="text-[12.5px] font-medium text-[#7C8EA6]">Total projects</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#F1F5F9]">
            {summary?.configured ? summary.totalProjects : "—"}
          </p>
          <p className="mt-1.5 text-[12.5px] text-[#94A3B8]">
            Isolated Geniffy memory spaces
          </p>
        </div>

        <div className="rounded-lg border border-[#1F2B42] bg-[#101726] p-5">
          <p className="text-[12.5px] font-medium text-[#7C8EA6]">Saved memory entries</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#F1F5F9]">
            {summary?.configured ? summary.totalSources : "—"}
          </p>
          <p className="mt-1.5 text-[12.5px] text-[#94A3B8]">
            Verified notes persisted across sessions
          </p>
        </div>

        <div className="rounded-lg border border-[#1F2B42] bg-[#101726] p-5">
          <p className="text-[12.5px] font-medium text-[#7C8EA6]">Distilled facts</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#F1F5F9]">
            {summary?.configured ? summary.totalMemories : "—"}
          </p>
          <p className="mt-1.5 text-[12.5px] text-[#94A3B8]">
            Structured facts indexed by Geniffy
          </p>
        </div>
      </div>

      {/* Main two-column grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Recent Projects */}
        <section className="xl:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-[#F1F5F9]">Recent projects</h2>
            <button
              type="button"
              onClick={() => onNavigate("projects")}
              className="inline-flex items-center gap-1 text-[13px] font-medium text-[#94A3B8] transition-colors hover:text-[#F1F5F9] whitespace-nowrap shrink-0"
            >
              Manage projects
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="overflow-hidden rounded-lg border border-[#1F2B42] bg-[#101726]">
            {!summary?.configured || summary.recentProjects.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-[14.5px] font-medium text-[#F1F5F9]">
                  No projects created yet
                </p>
                <p className="mx-auto mt-1.5 max-w-sm text-[13px] text-[#94A3B8]">
                  Create your first project to provision an isolated Geniffy memory space for your coding agents.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate("projects")}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-md bg-[#7C6AF6] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#6D5CE7]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Create project
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#1F2B42]">
                {summary.recentProjects.map((project) => {
                  const isActive = activeProject?.id === project.id;
                  return (
                    <button
                      key={project.id}
                      type="button"
                      onClick={() => {
                        onSelectProject(project.id);
                        onNavigate("vault");
                      }}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#151E30]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-[14.5px] font-semibold text-[#F1F5F9]">
                            {project.name}
                          </span>
                          {isActive && (
                            <span className="text-[12px] font-medium text-[#9C8FFB]">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-[13px] text-[#94A3B8]">
                          {project.description || "No description"}
                        </p>
                        <p className="mt-1.5 font-mono text-[11.5px] text-[#7C8EA6]">
                          {project.spaceId}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="font-mono text-[13px] tabular-nums text-[#F1F5F9]">
                          {project.sourceCount} saved
                        </p>
                        <p className="mt-0.5 font-mono text-[12px] tabular-nums text-[#7C8EA6]">
                          {project.memoryCount} facts
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Recent Memory Activity */}
        <section className="xl:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-[#F1F5F9]">
              Recent memory activity
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("vault")}
              className="inline-flex items-center gap-1 text-[13px] font-medium text-[#94A3B8] transition-colors hover:text-[#F1F5F9] whitespace-nowrap shrink-0"
            >
              Open vault
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="overflow-hidden rounded-lg border border-[#1F2B42] bg-[#101726]">
            {!summary?.configured || summary.recentActivity.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-[14.5px] font-medium text-[#F1F5F9]">
                  No memory entries yet
                </p>
                <p className="mx-auto mt-1.5 max-w-xs text-[13px] text-[#94A3B8]">
                  Save a bug fix, failed attempt, or architectural decision in the Memory Vault to see live activity here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#1F2B42]">
                {summary.recentActivity.map((item) => (
                  <li key={`${item.projectId}-${item.source.id}`}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectProject(item.projectId);
                        onNavigate("vault");
                      }}
                      className="block w-full px-5 py-3.5 text-left transition-colors hover:bg-[#151E30]"
                    >
                      <p className="truncate text-[13.5px] font-medium text-[#F1F5F9]">
                        {item.source.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[#7C8EA6]">
                        <span className={categoryColorClass(item.source.category)}>
                          {categoryLabel(item.source.category)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate text-[#94A3B8]">
                          {item.projectName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{sourceStatusLabel(item.source.status)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatRelativeTime(item.source.addedAt)}
                        </span>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
