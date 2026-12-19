import type {
  ApiErrorPayload,
  AssistantResponse,
  DashboardSummary,
  MemoryCategory,
  MemorySearchResponse,
  ProjectMemoriesResponse,
  ProjectRecord,
  ProjectWithStats,
  ServiceStatusResponse,
  SessionHandoffBrief,
  VaultSourceItem,
} from "../types/vault";

export class ApiClientError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly requestId?: string;
  readonly needsConfiguration?: boolean;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.error || `Request failed with status ${status}`);
    this.name = "ApiClientError";
    this.status = status;
    this.code = payload.code;
    this.requestId = payload.requestId;
    this.needsConfiguration = payload.needsConfiguration;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!response.ok) {
    const errPayload = (data && typeof data === "object" ? data : {}) as ApiErrorPayload;
    throw new ApiClientError(response.status, {
      error: errPayload.error || `Request failed (${response.status}).`,
      code: errPayload.code,
      requestId: errPayload.requestId,
      needsConfiguration: errPayload.needsConfiguration,
    });
  }

  return data as T;
}

export const api = {
  getStatus(): Promise<ServiceStatusResponse> {
    return requestJson<ServiceStatusResponse>("/api/status");
  },

  getDashboard(): Promise<DashboardSummary> {
    return requestJson<DashboardSummary>("/api/dashboard");
  },

  listProjects(): Promise<{ projects: ProjectWithStats[] }> {
    return requestJson<{ projects: ProjectWithStats[] }>("/api/projects");
  },

  createProject(input: {
    name: string;
    description: string;
  }): Promise<{ project: ProjectWithStats }> {
    return requestJson<{ project: ProjectWithStats }>("/api/projects", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  updateProject(
    projectId: string,
    input: { name?: string; description?: string },
  ): Promise<{ project: ProjectRecord }> {
    return requestJson<{ project: ProjectRecord }>(
      `/api/projects/${encodeURIComponent(projectId)}`,
      {
        method: "PATCH",
        body: JSON.stringify(input),
      },
    );
  },

  deleteProject(projectId: string): Promise<{ deleted: boolean; spaceId: string }> {
    return requestJson<{ deleted: boolean; spaceId: string }>(
      `/api/projects/${encodeURIComponent(projectId)}`,
      {
        method: "DELETE",
      },
    );
  },

  getProjectMemories(
    projectId: string,
    category = "all",
  ): Promise<ProjectMemoriesResponse> {
    const qs =
      category && category !== "all"
        ? `?category=${encodeURIComponent(category)}`
        : "";
    return requestJson<ProjectMemoriesResponse>(
      `/api/projects/${encodeURIComponent(projectId)}/memories${qs}`,
    );
  },

  addMemory(
    projectId: string,
    input: {
      title: string;
      category: MemoryCategory;
      content: string;
      waitForLearning?: boolean;
    },
  ): Promise<{
    source: VaultSourceItem;
    spaceId: string;
    learningPending: boolean;
  }> {
    return requestJson(
      `/api/projects/${encodeURIComponent(projectId)}/memories`,
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
  },

  getSourceDetail(
    projectId: string,
    sourceId: string,
  ): Promise<{ source: VaultSourceItem; text: string; spaceId: string }> {
    return requestJson(
      `/api/projects/${encodeURIComponent(projectId)}/sources/${encodeURIComponent(sourceId)}`,
    );
  },

  deleteSource(
    projectId: string,
    sourceId: string,
  ): Promise<{ deleted: boolean; sourceId: string }> {
    return requestJson(
      `/api/projects/${encodeURIComponent(projectId)}/sources/${encodeURIComponent(sourceId)}`,
      {
        method: "DELETE",
      },
    );
  },

  deleteFact(
    projectId: string,
    memoryId: number,
  ): Promise<{ deleted: boolean; memoryId: number }> {
    return requestJson(
      `/api/projects/${encodeURIComponent(projectId)}/memories/${memoryId}`,
      {
        method: "DELETE",
      },
    );
  },

  exportProject(
    projectId: string,
  ): Promise<{ project: ProjectRecord; spaceId: string; export: unknown }> {
    return requestJson(
      `/api/projects/${encodeURIComponent(projectId)}/export`,
    );
  },

  searchMemories(
    projectId: string,
    input: { query: string; limit?: number; includeAsk?: boolean },
  ): Promise<MemorySearchResponse> {
    return requestJson<MemorySearchResponse>(
      `/api/projects/${encodeURIComponent(projectId)}/search`,
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
  },

  prepareHandoff(
    projectId: string,
    input: { focusGoal?: string },
  ): Promise<SessionHandoffBrief> {
    return requestJson<SessionHandoffBrief>(
      `/api/projects/${encodeURIComponent(projectId)}/handoff`,
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
  },

  askAssistant(
    projectId: string,
    input: { question: string },
  ): Promise<AssistantResponse> {
    return requestJson<AssistantResponse>(
      `/api/projects/${encodeURIComponent(projectId)}/assistant`,
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
  },
};
