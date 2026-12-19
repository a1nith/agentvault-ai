import { useCallback, useEffect, useState } from "react";
import { GitBranch, Menu } from "lucide-react";
import { api, ApiClientError } from "./lib/api";
import type {
  DashboardSummary,
  ProjectWithStats,
  ServiceStatusResponse,
  SessionHandoffBrief,
} from "./types/vault";
import { Sidebar, type NavView } from "./components/Sidebar";
import { ConfigurationNotice } from "./components/ConfigurationNotice";
import { DashboardView } from "./components/DashboardView";
import { ProjectsView } from "./components/ProjectsView";
import { MemoryVaultView } from "./components/MemoryVaultView";
import { SearchMemoriesView } from "./components/SearchMemoriesView";
import { SessionHandoffView } from "./components/SessionHandoffView";
import { AssistantView } from "./components/AssistantView";
import { SettingsView } from "./components/SettingsView";

const VIEW_TITLES: Record<NavView, string> = {
  dashboard: "Dashboard",
  projects: "My Projects",
  vault: "Memory Vault",
  search: "Search Memories",
  handoff: "Session Handoff",
  assistant: "AI Assistant",
  settings: "Settings",
};

const ACTIVE_PROJECT_PREF_KEY = "agentvault.activeProjectId";

export default function App() {
  const [activeView, setActiveView] = useState<NavView>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [status, setStatus] = useState<ServiceStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  const [projects, setProjects] = useState<ProjectWithStats[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);

  const [activeProjectId, setActiveProjectId] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(ACTIVE_PROJECT_PREF_KEY);
    } catch {
      return null;
    }
  });

  const [handoffBrief, setHandoffBrief] = useState<SessionHandoffBrief | null>(null);

  const selectProject = useCallback((projectId: string | null) => {
    setActiveProjectId(projectId);
    try {
      if (projectId) {
        window.localStorage.setItem(ACTIVE_PROJECT_PREF_KEY, projectId);
      } else {
        window.localStorage.removeItem(ACTIVE_PROJECT_PREF_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const loadStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const s = await api.getStatus();
      setStatus(s);
      return s;
    } catch {
      return null;
    } finally {
      setStatusLoading(false);
    }
  }, []);

  const loadProjects = useCallback(
    async (preferredActiveId?: string | null) => {
      setProjectsLoading(true);
      try {
        const res = await api.listProjects();
        setProjects(res.projects);
        const candidate =
          preferredActiveId !== undefined ? preferredActiveId : activeProjectId;
        if (candidate && res.projects.some((p) => p.id === candidate)) {
          selectProject(candidate);
        } else {
          selectProject(res.projects[0]?.id ?? null);
        }
      } catch {
        setProjects([]);
      } finally {
        setProjectsLoading(false);
      }
    },
    [activeProjectId, selectProject],
  );

  const loadDashboard = useCallback(async () => {
    setDashboardLoading(true);
    setDashboardError(null);
    try {
      const res = await api.getDashboard();
      setDashboard(res);
    } catch (err) {
      setDashboardError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to load dashboard summary.",
      );
    } finally {
      setDashboardLoading(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    const s = await loadStatus();
    if (s?.geniffyConfigured && !s.connectionError) {
      await Promise.all([loadDashboard(), loadProjects()]);
    } else {
      setDashboard({
        configured: Boolean(s?.geniffyConfigured),
        geminiConfigured: Boolean(s?.geminiConfigured),
        region: s?.geniffyRegion ?? "in",
        totalProjects: 0,
        totalSources: 0,
        totalMemories: 0,
        recentProjects: [],
        recentActivity: [],
        usage: null,
        error: s?.connectionError ?? undefined,
      });
      setDashboardLoading(false);
      setProjects([]);
    }
  }, [loadDashboard, loadProjects, loadStatus]);

  useEffect(() => {
    refreshAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const geniffyReady = Boolean(
    status?.geniffyConfigured && !status?.connectionError,
  );
  const geminiReady = Boolean(status?.geminiConfigured);
  const activeProject = projects.find((p) => p.id === activeProjectId) ?? null;

  const handleProjectsChanged = useCallback(
    async (preferredActiveId?: string | null) => {
      await Promise.all([loadProjects(preferredActiveId), loadDashboard()]);
    },
    [loadDashboard, loadProjects],
  );

  const handleMemoryMutated = useCallback(() => {
    loadDashboard();
    loadProjects();
  }, [loadDashboard, loadProjects]);

  const handlePrepareHandoffNav = useCallback(() => {
    setActiveView("handoff");
  }, []);

  return (
    <div className="min-h-screen bg-[#090D16] text-[#F1F5F9]">
      <Sidebar
        activeView={activeView}
        onNavigate={setActiveView}
        projects={projects}
        activeProjectId={activeProjectId}
        onSelectProject={(id) => selectProject(id)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main layout container shifted right of desktop sidebar */}
      <div className="lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#1F2B42] bg-[#090D16]/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-2 text-[#94A3B8] hover:bg-[#151E30] hover:text-[#F1F5F9] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[13.5px]">
              <span className="hidden text-[#7C8EA6] sm:inline whitespace-nowrap shrink-0">
                {activeProject ? activeProject.name : "Workspace"}
              </span>
              <span className="hidden text-[#475569] sm:inline" aria-hidden="true">
                /
              </span>
              <span className="truncate font-semibold text-[#F1F5F9]">
                {VIEW_TITLES[activeView]}
              </span>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {activeView !== "handoff" && (
              <button
                type="button"
                onClick={handlePrepareHandoffNav}
                disabled={!activeProject}
                className="inline-flex items-center gap-2 rounded-md bg-[#7C6AF6] px-3.5 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#6D5CE7] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
              >
                <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Prepare Next Session</span>
                <span className="sm:hidden">Handoff</span>
              </button>
            )}
          </div>
        </header>

        {/* Viewport content */}
        <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
          {!statusLoading && !geniffyReady && activeView !== "settings" && (
            <div className="mb-8">
              <ConfigurationNotice
                message={status?.connectionError}
                onRetry={refreshAll}
                onOpenSettings={() => setActiveView("settings")}
                retrying={statusLoading}
              />
            </div>
          )}

          {activeView === "dashboard" && (
            <DashboardView
              summary={dashboard}
              loading={dashboardLoading || statusLoading}
              error={dashboardError}
              activeProject={activeProject}
              onSelectProject={(id) => selectProject(id)}
              onNavigate={setActiveView}
              onPrepareHandoff={handlePrepareHandoffNav}
              onRetry={refreshAll}
            />
          )}

          {activeView === "projects" && (
            <ProjectsView
              projects={projects}
              activeProjectId={activeProjectId}
              loading={projectsLoading}
              configured={geniffyReady}
              onSelectProject={(id) => selectProject(id)}
              onOpenVault={(id) => {
                selectProject(id);
                setActiveView("vault");
              }}
              onProjectsChanged={handleProjectsChanged}
            />
          )}

          {activeView === "vault" && (
            <MemoryVaultView
              activeProject={activeProject}
              configured={geniffyReady}
              onGoToProjects={() => setActiveView("projects")}
              onMemoryMutated={handleMemoryMutated}
            />
          )}

          {activeView === "search" && (
            <SearchMemoriesView
              activeProject={activeProject}
              configured={geniffyReady}
              onGoToProjects={() => setActiveView("projects")}
            />
          )}

          {activeView === "handoff" && (
            <SessionHandoffView
              activeProject={activeProject}
              configured={geniffyReady}
              onGoToProjects={() => setActiveView("projects")}
              brief={handoffBrief}
              onBriefGenerated={setHandoffBrief}
            />
          )}

          {activeView === "assistant" && (
            <AssistantView
              activeProject={activeProject}
              configured={geniffyReady}
              geminiConfigured={geminiReady}
              onGoToProjects={() => setActiveView("projects")}
            />
          )}

          {activeView === "settings" && (
            <SettingsView
              status={status}
              loading={statusLoading}
              onRefresh={refreshAll}
            />
          )}
        </main>
      </div>
    </div>
  );
}
