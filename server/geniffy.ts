import {
  AuthenticationError,
  BadRequestError,
  Geniffy,
  GeniffyError,
  InternalServerError,
  NotFoundError,
  RateLimitError,
  UsageLimitError,
  type Memory,
  type Region,
  type Source,
} from "geniffy";
import type {
  MemoryCategory,
  ProjectRecord,
  ProjectWithStats,
  VaultFactItem,
  VaultSourceItem,
} from "../src/types/vault.ts";

export const REGISTRY_SPACE = "agentvault_registry";
export const REGISTRY_FILE_PATH = "/projects.json";

export class ConfigurationError extends Error {
  readonly code = "GENIFFY_NOT_CONFIGURED";
  readonly status = 503;
  constructor(
    message = "GENIFFY_API_KEY is not configured on the server. Add it in Settings > Secrets and restart the preview.",
  ) {
    super(message);
    this.name = "ConfigurationError";
  }
}

export function isGeniffyConfigured(): boolean {
  const key = process.env.GENIFFY_API_KEY?.trim();
  return Boolean(key && key !== "MY_GENIFFY_API_KEY");
}

export function getGeniffyRegion(): Region {
  const raw = process.env.GENIFFY_REGION?.trim().toLowerCase();
  if (raw === "eu") return "eu";
  return "in";
}

let cachedClient: Geniffy | null = null;
let cachedKeySignature = "";

export function getGeniffyClient(): Geniffy {
  const apiKey = process.env.GENIFFY_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GENIFFY_API_KEY") {
    throw new ConfigurationError();
  }
  const region = getGeniffyRegion();
  const signature = `${region}:${apiKey.length}:${apiKey.slice(-6)}`;
  if (!cachedClient || cachedKeySignature !== signature) {
    cachedClient = new Geniffy({
      apiKey,
      region,
      timeout: 45_000,
      maxRetries: 2,
      integration: "agentvault-ai/1.0.0",
    });
    cachedKeySignature = signature;
  }
  return cachedClient;
}

export function projectSpaceId(projectId: string): string {
  return `project_${projectId}`;
}

export function getProjectSpace(projectId: string): Geniffy {
  const client = getGeniffyClient();
  return client.space(projectSpaceId(projectId));
}

export function slugifyProjectId(name: string): string {
  const cleaned = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42);
  const suffix = Math.random().toString(36).slice(2, 6);
  const base = cleaned || "project";
  return `${base}-${suffix}`;
}

export function isValidProjectId(id: string): boolean {
  if (!id || id === REGISTRY_SPACE || id.startsWith("agentvault_")) {
    return false;
  }
  return /^[a-z0-9][a-z0-9_-]{0,60}$/.test(id);
}

const VALID_CATEGORIES = new Set<string>([
  "successful_fix",
  "failed_solution",
  "architectural_decision",
  "coding_instruction",
  "project_config",
  "session_summary",
]);

export function mapSource(source: Source): VaultSourceItem {
  const rawCategory = source.labels?.category ?? "other";
  const category: MemoryCategory | "other" = VALID_CATEGORIES.has(rawCategory)
    ? (rawCategory as MemoryCategory)
    : "other";
  return {
    id: source.id,
    title: source.title || "Untitled memory",
    category,
    status: source.status,
    error: source.error ?? null,
    facts: source.facts ?? null,
    addedAt: source.added_at ?? null,
    labels: source.labels ?? {},
    kind: source.kind,
  };
}

export function mapMemory(memory: Memory): VaultFactItem {
  return {
    id: memory.id,
    text: memory.text,
    kind: memory.kind,
    about: memory.about ?? null,
    status: memory.status,
    learnedAt: memory.learned_at ?? null,
    saidAt: memory.said_at ?? null,
    source: memory.source
      ? {
          id: memory.source.id,
          kind: memory.source.kind,
          title: memory.source.title,
          labels: memory.source.labels,
        }
      : null,
  };
}

/**
 * Persistent project registry stored inside Geniffy itself using the dedicated
 * `agentvault_registry` space file `/projects.json`.
 * Only returns [] when the file genuinely does not exist yet (NotFoundError).
 */
export async function listProjects(): Promise<ProjectRecord[]> {
  const client = getGeniffyClient();
  const registry = client.space(REGISTRY_SPACE);
  try {
    const file = await registry.files.get(REGISTRY_FILE_PATH);
    const parsed = JSON.parse(file.text) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter(
        (item): item is ProjectRecord =>
          Boolean(item) &&
          typeof item === "object" &&
          typeof (item as ProjectRecord).id === "string" &&
          typeof (item as ProjectRecord).name === "string",
      )
      .sort(
        (a, b) =>
          new Date(b.updatedAt || b.createdAt).getTime() -
          new Date(a.updatedAt || a.createdAt).getTime(),
      );
  } catch (err) {
    if (err instanceof NotFoundError) {
      return [];
    }
    throw err;
  }
}

async function saveProjects(projects: ProjectRecord[]): Promise<void> {
  const client = getGeniffyClient();
  const registry = client.space(REGISTRY_SPACE);
  await registry.files.put(
    REGISTRY_FILE_PATH,
    JSON.stringify(projects, null, 2),
    { labels: { app: "agentvault", kind: "registry" } },
  );
}

export async function createProject(
  name: string,
  description: string,
): Promise<ProjectRecord> {
  const existing = await listProjects();
  const id = slugifyProjectId(name);
  const now = new Date().toISOString();
  const record: ProjectRecord = {
    id,
    name: name.trim(),
    description: description.trim(),
    spaceId: projectSpaceId(id),
    createdAt: now,
    updatedAt: now,
  };
  await saveProjects([record, ...existing]);
  return record;
}

export async function updateProject(
  projectId: string,
  updates: { name?: string; description?: string },
): Promise<ProjectRecord> {
  const existing = await listProjects();
  const idx = existing.findIndex((p) => p.id === projectId);
  if (idx === -1) {
    throw new NotFoundError(`Project "${projectId}" was not found.`);
  }
  const current = existing[idx];
  const updated: ProjectRecord = {
    ...current,
    name: updates.name !== undefined ? updates.name.trim() : current.name,
    description:
      updates.description !== undefined
        ? updates.description.trim()
        : current.description,
    updatedAt: new Date().toISOString(),
  };
  existing[idx] = updated;
  await saveProjects(existing);
  return updated;
}

export async function touchProject(projectId: string): Promise<void> {
  const existing = await listProjects();
  const idx = existing.findIndex((p) => p.id === projectId);
  if (idx === -1) return;
  existing[idx] = {
    ...existing[idx],
    updatedAt: new Date().toISOString(),
  };
  await saveProjects(existing);
}

export async function deleteProject(projectId: string): Promise<void> {
  const client = getGeniffyClient();
  const existing = await listProjects();
  const filtered = existing.filter((p) => p.id !== projectId);
  if (filtered.length === existing.length) {
    throw new NotFoundError(`Project "${projectId}" was not found.`);
  }
  // Forget the isolated project memory space first so no orphaned space remains
  try {
    await client.forgetSpace(projectSpaceId(projectId));
  } catch (err) {
    if (!(err instanceof NotFoundError)) {
      throw err;
    }
  }
  await saveProjects(filtered);
}

export async function getProjectById(
  projectId: string,
): Promise<ProjectRecord | null> {
  const projects = await listProjects();
  return projects.find((p) => p.id === projectId) ?? null;
}

export async function enrichProjectsWithStats(
  projects: ProjectRecord[],
): Promise<ProjectWithStats[]> {
  const client = getGeniffyClient();
  let spacesByName = new Map<
    string,
    { sources: number; memories: number; last_added_at: string | null }
  >();

  try {
    const spaces = await client.spaces();
    spacesByName = new Map(
      spaces.map((s) => [
        s.space,
        {
          sources: s.sources,
          memories: s.memories,
          last_added_at: s.last_added_at,
        },
      ]),
    );
  } catch {
    // Fall back to zero counts from live spaces response; we never invent counts
  }

  return projects.map((project) => {
    const spaceStats = spacesByName.get(project.spaceId);
    return {
      ...project,
      sourceCount: spaceStats?.sources ?? 0,
      memoryCount: spaceStats?.memories ?? 0,
      lastAddedAt: spaceStats?.last_added_at ?? null,
    };
  });
}

export function formatGeniffyError(err: unknown): {
  status: number;
  error: string;
  code: string;
  requestId?: string;
  needsConfiguration?: boolean;
} {
  if (err instanceof ConfigurationError) {
    return {
      status: 503,
      error: err.message,
      code: err.code,
      needsConfiguration: true,
    };
  }
  if (err instanceof AuthenticationError) {
    return {
      status: 401,
      error:
        "Geniffy rejected the configured API key. Please verify GENIFFY_API_KEY in Settings > Secrets.",
      code: "GENIFFY_AUTH_ERROR",
      requestId: err.requestId,
      needsConfiguration: true,
    };
  }
  if (err instanceof UsageLimitError) {
    return {
      status: 402,
      error: err.message,
      code: "GENIFFY_USAGE_LIMIT",
      requestId: err.requestId,
    };
  }
  if (err instanceof RateLimitError) {
    return {
      status: 429,
      error: "Geniffy rate limit reached. Please retry in a few seconds.",
      code: "GENIFFY_RATE_LIMIT",
      requestId: err.requestId,
    };
  }
  if (err instanceof NotFoundError) {
    return {
      status: 404,
      error: err.message || "Requested resource was not found in Geniffy.",
      code: "GENIFFY_NOT_FOUND",
      requestId: err.requestId,
    };
  }
  if (err instanceof BadRequestError) {
    return {
      status: 400,
      error: err.message || "Invalid request sent to Geniffy.",
      code: "GENIFFY_BAD_REQUEST",
      requestId: err.requestId,
    };
  }
  if (err instanceof InternalServerError || err instanceof GeniffyError) {
    return {
      status: err.status && err.status >= 400 && err.status < 600 ? err.status : 502,
      error: err.message || "Geniffy returned an unexpected error.",
      code: err.code || "GENIFFY_ERROR",
      requestId: err.requestId,
    };
  }
  if (err instanceof Error) {
    return {
      status: 500,
      error: err.message,
      code: "INTERNAL_ERROR",
    };
  }
  return {
    status: 500,
    error: "An unexpected server error occurred.",
    code: "INTERNAL_ERROR",
  };
}
