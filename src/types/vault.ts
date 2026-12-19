export type MemoryCategory =
  | "successful_fix"
  | "failed_solution"
  | "architectural_decision"
  | "coding_instruction"
  | "project_config"
  | "session_summary";

export interface MemoryCategoryMeta {
  id: MemoryCategory;
  label: string;
  shortLabel: string;
  description: string;
  textColor: string;
  dotColor: string;
  placeholder: string;
}

export const MEMORY_CATEGORIES: MemoryCategoryMeta[] = [
  {
    id: "successful_fix",
    label: "Successful Fix",
    shortLabel: "Successful fixes",
    description: "Verified bug fixes and root-cause resolutions that worked.",
    textColor: "text-emerald-400",
    dotColor: "bg-emerald-400",
    placeholder:
      "Problem:\nThe application was showing a blank screen after refreshing.\n\nSolution:\nThe issue was caused by incorrect route configuration. Correcting the route handling resolved the problem.\n\nStatus:\nSuccessfully resolved.",
  },
  {
    id: "failed_solution",
    label: "Failed Solution",
    shortLabel: "Failed attempts",
    description: "Dead-end approaches agents should avoid repeating.",
    textColor: "text-rose-400",
    dotColor: "bg-rose-400",
    placeholder:
      "Attempted Approach:\nTried disabling strict mode to stop duplicate API fetches.\n\nWhy It Failed:\nThe duplicate fetch was caused by an unstable dependency array in useEffect, not React StrictMode.\n\nAvoid:\nDo not disable StrictMode as a workaround.",
  },
  {
    id: "architectural_decision",
    label: "Architectural Decision",
    shortLabel: "Decisions",
    description: "System design choices, trade-offs, and invariants.",
    textColor: "text-violet-400",
    dotColor: "bg-violet-400",
    placeholder:
      "Decision:\nRoute all Geniffy and Gemini SDK calls through Express /api/* endpoints.\n\nRationale:\nKeeps provider API keys strictly server-side and centralizes input validation and project space scoping.",
  },
  {
    id: "coding_instruction",
    label: "Coding Instruction",
    shortLabel: "Instructions",
    description: "Conventions, style rules, and repository constraints.",
    textColor: "text-sky-400",
    dotColor: "bg-sky-400",
    placeholder:
      "Rule:\nUse zod to validate every Express request body before calling external SDKs.\n\nPattern:\nReturn structured JSON errors with clear HTTP status codes and never leak stack traces.",
  },
  {
    id: "project_config",
    label: "Project Configuration",
    shortLabel: "Configurations",
    description: "Environment variables, build commands, and deployment notes.",
    textColor: "text-amber-400",
    dotColor: "bg-amber-400",
    placeholder:
      "Environment:\nRequires GENIFFY_API_KEY and GEMINI_API_KEY configured on the server.\n\nBuild Command:\nnpm run build\n\nStart Command:\nnode server.ts (dev: tsx server.ts on port 3000).",
  },
  {
    id: "session_summary",
    label: "Session Summary",
    shortLabel: "Session summaries",
    description: "End-of-session recap with completed work and next tasks.",
    textColor: "text-teal-400",
    dotColor: "bg-teal-400",
    placeholder:
      "Completed:\nImplemented isolated project memory spaces in server/geniffy.ts.\n\nPending:\nVerify cross-project isolation after browser reload and add empty state copy for search.",
  },
];

export const CATEGORY_MAP: Record<MemoryCategory, MemoryCategoryMeta> =
  MEMORY_CATEGORIES.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<MemoryCategory, MemoryCategoryMeta>,
  );

export interface ProjectRecord {
  id: string;
  name: string;
  description: string;
  spaceId: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectWithStats extends ProjectRecord {
  sourceCount: number;
  memoryCount: number;
  lastAddedAt: string | null;
}

export interface VaultSourceItem {
  id: string;
  title: string;
  category: MemoryCategory | "other";
  status: "reading" | "learned" | "failed" | "waiting";
  error: string | null;
  facts: number | null;
  addedAt: string | null;
  labels: Record<string, string>;
  kind: "note" | "file" | "link";
}

export interface VaultFactItem {
  id: number;
  text: string;
  kind: string;
  about: string | null;
  status: string;
  learnedAt: string | null;
  saidAt: string | null;
  source: {
    id: string | null;
    kind: string;
    title: string;
    labels?: Record<string, string>;
  } | null;
}

export interface ProjectMemoriesResponse {
  project: ProjectRecord;
  spaceId: string;
  sources: VaultSourceItem[];
  memories: VaultFactItem[];
  totalSources: number;
  totalMemories: number;
  categoryCounts: Record<string, number>;
}

export interface SavedMatchItem {
  text: string;
  status: string;
  source: {
    id: string | null;
    kind: string;
    title: string;
  };
}

export interface MemorySearchResponse {
  query: string;
  spaceId: string;
  context: string;
  empty: boolean;
  used: number;
  memories: VaultFactItem[];
  savedMatches: SavedMatchItem[];
  lessons: Array<{
    id: number;
    kind: string | null;
    statement: string | null;
    appliesWhen: string | null;
    why: string | null;
  }>;
  episodes: Array<{
    id: number;
    title: string | null;
    whatHappened: string | null;
    outcome: string | null;
  }>;
  intentions: Array<{
    id: number;
    what: string | null;
    status: string | null;
    when: string | null;
  }>;
  directAnswer: {
    answer: string | null;
    message: string | null;
    why: string | null;
    clash: boolean;
  } | null;
}

export interface SessionHandoffBrief {
  project: ProjectRecord;
  spaceId: string;
  generatedAt: string;
  retrievalStats: {
    sourcesRetrieved: number;
    factsRetrieved: number;
    hasStoredMemory: boolean;
  };
  briefingText: string;
  contextText: string;
  summary: string;
  successfulFixes: string[];
  failedApproaches: string[];
  architecturalDecisions: string[];
  codingInstructions: string[];
  pendingTasks: string[];
  copyablePrompt: string;
  sources: Array<{
    id: string;
    title: string;
    category: string;
    status: string;
    addedAt: string | null;
  }>;
  synthesizedWith: "gemini" | "geniffy-only";
  warning?: string;
}

export interface AssistantResponse {
  question: string;
  spaceId: string;
  hasRelevantMemory: boolean;
  storedContext: string;
  storedFactsSummary: string;
  answer: string;
  newSuggestions: string[];
  sources: Array<{
    id: string | null;
    title: string;
    text: string;
  }>;
  savedMatches: SavedMatchItem[];
  generatedAt: string;
}

export interface DashboardSummary {
  configured: boolean;
  geminiConfigured: boolean;
  region: string;
  totalProjects: number;
  totalSources: number;
  totalMemories: number;
  recentProjects: ProjectWithStats[];
  recentActivity: Array<{
    projectId: string;
    projectName: string;
    spaceId: string;
    source: VaultSourceItem;
  }>;
  usage: {
    plan: string;
    trial: boolean;
    learnedTokens: number;
    includedTokens: number;
    waitingTokens: number;
    answers: number;
    includedAnswers: number;
    periodEnd: string;
    state: string;
  } | null;
  error?: string;
}

export interface ServiceStatusResponse {
  geniffyConfigured: boolean;
  geminiConfigured: boolean;
  geniffyRegion: string;
  account: {
    name: string | null;
    memory: string;
    space: string | null;
  } | null;
  usage: DashboardSummary["usage"];
  activeSpacesCount: number;
  connectionError: string | null;
}

export interface ApiErrorPayload {
  error: string;
  code?: string;
  requestId?: string;
  needsConfiguration?: boolean;
}
