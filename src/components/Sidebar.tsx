import {
  Archive,
  ChevronDown,
  FolderKanban,
  GitBranch,
  LayoutDashboard,
  MessageSquareText,
  Search,
  Settings,
  X,
} from "lucide-react";
import type { ProjectWithStats } from "../types/vault";

export type NavView =
  | "dashboard"
  | "projects"
  | "vault"
  | "search"
  | "handoff"
  | "assistant"
  | "settings";

interface SidebarProps {
  activeView: NavView;
  onNavigate: (view: NavView) => void;
  projects: ProjectWithStats[];
  activeProjectId: string | null;
  onSelectProject: (projectId: string) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavView;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "projects", label: "My Projects", icon: FolderKanban },
  { id: "vault", label: "Memory Vault", icon: Archive },
  { id: "search", label: "Search Memories", icon: Search },
  { id: "handoff", label: "Session Handoff", icon: GitBranch },
  { id: "assistant", label: "AI Assistant", icon: MessageSquareText },
  { id: "settings", label: "Settings", icon: Settings },
];

export function Sidebar({
  activeView,
  onNavigate,
  projects,
  activeProjectId,
  onSelectProject,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const activeProject = projects.find((p) => p.id === activeProjectId) ?? null;

  const content = (
    <div className="flex h-full w-64 flex-col border-r border-[#1F2B42] bg-[#0C1220]">
      {/* Brand mark */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#1F2B42] px-5">
        <button
          type="button"
          onClick={() => {
            onNavigate("dashboard");
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect
              x="2.5"
              y="2.5"
              width="19"
              height="19"
              rx="4.5"
              fill="#151E30"
              stroke="#7C6AF6"
              strokeWidth="1.75"
            />
            <path
              d="M8 15.5L12 7.5L16 15.5"
              stroke="#F1F5F9"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M9.6 13H14.4"
              stroke="#4E8DF5"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
          </svg>
          <span className="font-display text-[15px] font-bold tracking-tight text-[#F1F5F9]">
            AGENTVAULT AI
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[#151E30] hover:text-[#F1F5F9] lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Active project selector */}
      <div className="border-b border-[#1F2B42] px-4 py-4">
        <label
          htmlFor="sidebar-project-select"
          className="mb-1.5 block text-[12px] font-medium text-[#7C8EA6]"
        >
          Active project space
        </label>
        <div className="relative">
          <select
            id="sidebar-project-select"
            value={activeProjectId ?? ""}
            disabled={projects.length === 0}
            onChange={(e) => {
              if (e.target.value) {
                onSelectProject(e.target.value);
              }
            }}
            className="w-full appearance-none rounded-md border border-[#1F2B42] bg-[#101726] py-2 pl-3 pr-8 text-[13px] font-medium text-[#F1F5F9] transition-colors hover:border-[#2C3C5A] disabled:cursor-not-allowed disabled:text-[#7C8EA6]"
          >
            {projects.length === 0 ? (
              <option value="">No projects yet</option>
            ) : (
              projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))
            )}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7C8EA6]"
            aria-hidden="true"
          />
        </div>
        {activeProject && (
          <p className="mt-2 truncate font-mono text-[11px] text-[#7C8EA6]">
            {activeProject.spaceId}
          </p>
        )}
      </div>

      {/* Primary navigation */}
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeView === id;
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate(id);
                    onCloseMobile();
                  }}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? "bg-[#7C6AF6]/15 text-[#F1F5F9]"
                      : "text-[#94A3B8] hover:bg-[#151E30] hover:text-[#F1F5F9]"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? "text-[#9C8FFB]" : "text-[#7C8EA6]"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Quiet bottom brand tagline */}
      <div className="border-t border-[#1F2B42] px-5 py-4">
        <p className="text-[12px] leading-relaxed text-[#7C8EA6]">
          Your coding agents. One shared memory.
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop rail */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block">
        {content}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/65"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative h-full w-64">{content}</div>
        </div>
      )}
    </>
  );
}
