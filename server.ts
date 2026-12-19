import "dotenv/config";
import express, { type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import {
  createProject,
  deleteProject,
  enrichProjectsWithStats,
  formatGeniffyError,
  getGeniffyClient,
  getGeniffyRegion,
  getProjectById,
  getProjectSpace,
  isGeniffyConfigured,
  isValidProjectId,
  listProjects,
  mapMemory,
  mapSource,
  projectSpaceId,
  touchProject,
  updateProject,
} from "./server/geniffy.ts";
import {
  generateGroundedAssistantReply,
  isGeminiConfigured,
  synthesizeSessionHandoff,
} from "./server/gemini.ts";
import {
  CATEGORY_MAP,
  type AssistantResponse,
  type DashboardSummary,
  type MemoryCategory,
  type MemorySearchResponse,
  type ProjectMemoriesResponse,
  type ServiceStatusResponse,
  type SessionHandoffBrief,
} from "./src/types/vault.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";

const app = express();
app.use(express.json({ limit: "1mb" }));

// Request schemas
const createProjectSchema = z.object({
  name: z.string().trim().min(2, "Project name must be at least 2 characters.").max(80),
  description: z.string().trim().max(400).optional().default(""),
});

const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(400).optional(),
});

const addMemorySchema = z.object({
  title: z.string().trim().min(2, "Please provide a short title.").max(140),
  category: z.enum([
    "successful_fix",
    "failed_solution",
    "architectural_decision",
    "coding_instruction",
    "project_config",
    "session_summary",
  ]),
  content: z.string().trim().min(5, "Memory content must be at least 5 characters.").max(20000),
  waitForLearning: z.boolean().optional().default(true),
});

const searchMemorySchema = z.object({
  query: z.string().trim().min(2, "Enter a search query.").max(1000),
  limit: z.number().int().min(1).max(30).optional().default(10),
  includeAsk: z.boolean().optional().default(false),
});

const handoffSchema = z.object({
  focusGoal: z.string().trim().max(600).optional().default(""),
});

const assistantSchema = z.object({
  question: z.string().trim().min(2, "Enter a question.").max(2000),
});

function validateProjectParam(req: Request, res: Response): string | null {
  const projectId = String(req.params.projectId ?? "").trim();
  if (!isValidProjectId(projectId)) {
    res.status(400).json({ error: "Invalid project ID format.", code: "INVALID_PROJECT_ID" });
    return null;
  }
  return projectId;
}

function mapUsage(raw: Awaited<ReturnType<ReturnType<typeof getGeniffyClient>["usage"]>> | null) {
  if (!raw) return null;
  return {
    plan: raw.plan,
    trial: raw.trial,
    learnedTokens: raw.learned_tokens,
    includedTokens: raw.included_tokens,
    waitingTokens: raw.waiting_tokens,
    answers: raw.answers,
    includedAnswers: raw.included_answers,
    periodEnd: raw.period_end,
    state: raw.state,
  };
}

// 1. Health / Service Status
app.get("/api/status", async (_req, res) => {
  const geniffyConfigured = isGeniffyConfigured();
  const geminiConfigured = isGeminiConfigured();
  const geniffyRegion = getGeniffyRegion();

  const payload: ServiceStatusResponse = {
    geniffyConfigured,
    geminiConfigured,
    geniffyRegion,
    account: null,
    usage: null,
    activeSpacesCount: 0,
    connectionError: null,
  };

  if (!geniffyConfigured) {
    res.json(payload);
    return;
  }

  try {
    const client = getGeniffyClient();
    const [meRes, usageRes, spacesRes] = await Promise.allSettled([
      client.me(),
      client.usage(),
      client.spaces(),
    ]);

    if (meRes.status === "fulfilled") {
      payload.account = meRes.value;
    } else {
      payload.connectionError = formatGeniffyError(meRes.reason).error;
    }

    if (usageRes.status === "fulfilled") {
      payload.usage = mapUsage(usageRes.value);
    }

    if (spacesRes.status === "fulfilled") {
      payload.activeSpacesCount = spacesRes.value.filter((s) =>
        s.space.startsWith("project_"),
      ).length;
    }
  } catch (err) {
    payload.connectionError = formatGeniffyError(err).error;
  }

  res.json(payload);
});

// 2. Dashboard Summary (strictly real Geniffy counts & recent activity)
app.get("/api/dashboard", async (_req, res) => {
  const configured = isGeniffyConfigured();
  const geminiConfigured = isGeminiConfigured();
  const region = getGeniffyRegion();

  if (!configured) {
    const empty: DashboardSummary = {
      configured: false,
      geminiConfigured,
      region,
      totalProjects: 0,
      totalSources: 0,
      totalMemories: 0,
      recentProjects: [],
      recentActivity: [],
      usage: null,
      error: "GENIFFY_API_KEY is not configured on the server.",
    };
    res.json(empty);
    return;
  }

  try {
    const client = getGeniffyClient();
    const projects = await listProjects();
    const [enriched, usageResult] = await Promise.all([
      enrichProjectsWithStats(projects),
      client.usage().catch(() => null),
    ]);

    const totalSources = enriched.reduce((sum, p) => sum + p.sourceCount, 0);
    const totalMemories = enriched.reduce((sum, p) => sum + p.memoryCount, 0);

    // Fetch recent sources across up to 5 most recent projects
    const activityPromises = enriched.slice(0, 5).map(async (proj) => {
      try {
        const mem = getProjectSpace(proj.id);
        const page = await mem.sources.list({ limit: 5 });
        return page.sources.map((src) => ({
          projectId: proj.id,
          projectName: proj.name,
          spaceId: proj.spaceId,
          source: mapSource(src),
        }));
      } catch {
        return [];
      }
    });

    const activityGroups = await Promise.all(activityPromises);
    const recentActivity = activityGroups
      .flat()
      .sort((a, b) => {
        const ta = a.source.addedAt ? new Date(a.source.addedAt).getTime() : 0;
        const tb = b.source.addedAt ? new Date(b.source.addedAt).getTime() : 0;
        return tb - ta;
      })
      .slice(0, 10);

    const payload: DashboardSummary = {
      configured: true,
      geminiConfigured,
      region,
      totalProjects: enriched.length,
      totalSources,
      totalMemories,
      recentProjects: enriched.slice(0, 6),
      recentActivity,
      usage: mapUsage(usageResult),
    };
    res.json(payload);
  } catch (err) {
    const formatted = formatGeniffyError(err);
    res.status(formatted.status).json(formatted);
  }
});

// 3. Projects CRUD (stored in Geniffy agentvault_registry space)
app.get("/api/projects", async (_req, res) => {
  try {
    const projects = await listProjects();
    const enriched = await enrichProjectsWithStats(projects);
    res.json({ projects: enriched });
  } catch (err) {
    const formatted = formatGeniffyError(err);
    res.status(formatted.status).json(formatted);
  }
});

app.post("/api/projects", async (req, res) => {
  const parsed = createProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || "Invalid project payload.",
      code: "VALIDATION_ERROR",
    });
    return;
  }

  try {
    const project = await createProject(parsed.data.name, parsed.data.description);
    res.status(201).json({
      project: {
        ...project,
        sourceCount: 0,
        memoryCount: 0,
        lastAddedAt: null,
      },
    });
  } catch (err) {
    const formatted = formatGeniffyError(err);
    res.status(formatted.status).json(formatted);
  }
});

app.patch("/api/projects/:projectId", async (req, res) => {
  const projectId = validateProjectParam(req, res);
  if (!projectId) return;

  const parsed = updateProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || "Invalid project update.",
      code: "VALIDATION_ERROR",
    });
    return;
  }

  try {
    const updated = await updateProject(projectId, parsed.data);
    res.json({ project: updated });
  } catch (err) {
    const formatted = formatGeniffyError(err);
    res.status(formatted.status).json(formatted);
  }
});

app.delete("/api/projects/:projectId", async (req, res) => {
  const projectId = validateProjectParam(req, res);
  if (!projectId) return;

  try {
    await deleteProject(projectId);
    res.json({ deleted: true, projectId, spaceId: projectSpaceId(projectId) });
  } catch (err) {
    const formatted = formatGeniffyError(err);
    res.status(formatted.status).json(formatted);
  }
});

// 4. Project Memory Vault (isolated Geniffy space: project_${projectId})
app.get("/api/projects/:projectId/memories", async (req, res) => {
  const projectId = validateProjectParam(req, res);
  if (!projectId) return;

  const categoryFilter =
    typeof req.query.category === "string" && req.query.category !== "all"
      ? req.query.category
      : undefined;

  try {
    const project = await getProjectById(projectId);
    if (!project) {
      res.status(404).json({ error: "Project not found.", code: "PROJECT_NOT_FOUND" });
      return;
    }

    const mem = getProjectSpace(projectId);
    const labelFilter = categoryFilter ? { category: categoryFilter } : undefined;

    const [allSourcesPage, filteredSourcesPage, memoriesPage] = await Promise.all([
      mem.sources.list({ limit: 100 }),
      categoryFilter
        ? mem.sources.list({ limit: 100, labels: labelFilter })
        : Promise.resolve(null),
      mem.memories.list({ limit: 100, labels: labelFilter }),
    ]);

    const categoryCounts: Record<string, number> = {};
    for (const s of allSourcesPage.sources) {
      const cat = s.labels?.category || "other";
      categoryCounts[cat] = (categoryCounts[cat] ?? 0) + 1;
    }

    const activeSources = filteredSourcesPage
      ? filteredSourcesPage.sources
      : allSourcesPage.sources;

    const payload: ProjectMemoriesResponse = {
      project,
      spaceId: project.spaceId,
      sources: activeSources.map(mapSource),
      memories: memoriesPage.memories.map(mapMemory),
      totalSources: allSourcesPage.total,
      totalMemories: memoriesPage.total,
      categoryCounts,
    };
    res.json(payload);
  } catch (err) {
    const formatted = formatGeniffyError(err);
    res.status(formatted.status).json(formatted);
  }
});

app.post("/api/projects/:projectId/memories", async (req, res) => {
  const projectId = validateProjectParam(req, res);
  if (!projectId) return;

  const parsed = addMemorySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || "Invalid memory entry.",
      code: "VALIDATION_ERROR",
    });
    return;
  }

  try {
    const project = await getProjectById(projectId);
    if (!project) {
      res.status(404).json({ error: "Project not found.", code: "PROJECT_NOT_FOUND" });
      return;
    }

    const { title, category, content, waitForLearning } = parsed.data;
    const categoryMeta = CATEGORY_MAP[category as MemoryCategory];
    const timestamp = new Date().toISOString();

    const formattedText = [
      `Project: ${project.name}`,
      `Category: ${categoryMeta.label}`,
      `Title: ${title}`,
      `Recorded At: ${timestamp}`,
      ``,
      content,
    ].join("\n");

    const mem = getProjectSpace(projectId);
    let source = await mem.memories.add({
      text: formattedText,
      title,
      saidAt: timestamp,
      labels: {
        category,
        project_id: projectId,
        app: "agentvault",
      },
    });

    let waitTimedOut = false;
    if (waitForLearning && source.status === "reading") {
      try {
        source = await mem.sources.wait(source.id, {
          timeoutMs: 12_000,
          intervalMs: 750,
        });
      } catch {
        // Source is safely persisted in Geniffy; extraction continues in the background
        waitTimedOut = true;
      }
    }

    await touchProject(projectId).catch(() => undefined);

    res.status(201).json({
      source: mapSource(source),
      spaceId: project.spaceId,
      learningPending: waitTimedOut || source.status === "reading",
    });
  } catch (err) {
    const formatted = formatGeniffyError(err);
    res.status(formatted.status).json(formatted);
  }
});

app.get("/api/projects/:projectId/sources/:sourceId", async (req, res) => {
  const projectId = validateProjectParam(req, res);
  if (!projectId) return;

  const sourceId = String(req.params.sourceId ?? "").trim();
  if (!sourceId || sourceId.length > 128) {
    res.status(400).json({ error: "Invalid source ID.", code: "INVALID_SOURCE_ID" });
    return;
  }

  try {
    const mem = getProjectSpace(projectId);
    const [source, text] = await Promise.all([
      mem.sources.get(sourceId),
      mem.sources.text(sourceId),
    ]);
    res.json({
      source: mapSource(source),
      text,
      spaceId: projectSpaceId(projectId),
    });
  } catch (err) {
    const formatted = formatGeniffyError(err);
    res.status(formatted.status).json(formatted);
  }
});

app.delete("/api/projects/:projectId/sources/:sourceId", async (req, res) => {
  const projectId = validateProjectParam(req, res);
  if (!projectId) return;

  const sourceId = String(req.params.sourceId ?? "").trim();
  if (!sourceId || sourceId.length > 128) {
    res.status(400).json({ error: "Invalid source ID.", code: "INVALID_SOURCE_ID" });
    return;
  }

  try {
    const mem = getProjectSpace(projectId);
    await mem.sources.delete(sourceId);
    res.json({ deleted: true, sourceId });
  } catch (err) {
    const formatted = formatGeniffyError(err);
    res.status(formatted.status).json(formatted);
  }
});

app.delete("/api/projects/:projectId/memories/:memoryId", async (req, res) => {
  const projectId = validateProjectParam(req, res);
  if (!projectId) return;

  const memoryId = Number(req.params.memoryId);
  if (!Number.isInteger(memoryId) || memoryId <= 0) {
    res.status(400).json({ error: "Invalid memory ID.", code: "INVALID_MEMORY_ID" });
    return;
  }

  try {
    const mem = getProjectSpace(projectId);
    await mem.memories.delete(memoryId);
    res.json({ deleted: true, memoryId });
  } catch (err) {
    const formatted = formatGeniffyError(err);
    res.status(formatted.status).json(formatted);
  }
});

app.get("/api/projects/:projectId/export", async (req, res) => {
  const projectId = validateProjectParam(req, res);
  if (!projectId) return;

  try {
    const project = await getProjectById(projectId);
    if (!project) {
      res.status(404).json({ error: "Project not found.", code: "PROJECT_NOT_FOUND" });
      return;
    }
    const mem = getProjectSpace(projectId);
    const data = await mem.export();
    res.json({ project, spaceId: project.spaceId, export: data });
  } catch (err) {
    const formatted = formatGeniffyError(err);
    res.status(formatted.status).json(formatted);
  }
});

// 5. Smart Memory Retrieval (strictly Geniffy project space isolation)
app.post("/api/projects/:projectId/search", async (req, res) => {
  const projectId = validateProjectParam(req, res);
  if (!projectId) return;

  const parsed = searchMemorySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || "Invalid search request.",
      code: "VALIDATION_ERROR",
    });
    return;
  }

  try {
    const project = await getProjectById(projectId);
    if (!project) {
      res.status(404).json({ error: "Project not found.", code: "PROJECT_NOT_FOUND" });
      return;
    }

    const { query, limit, includeAsk } = parsed.data;
    const mem = getProjectSpace(projectId);

    const [contextRes, searchRes, askRes] = await Promise.all([
      mem.contextFull(query, { limit, withSources: true }),
      mem.searchFull(query, { limit }),
      includeAsk ? mem.ask(query).catch(() => null) : Promise.resolve(null),
    ]);

    const payload: MemorySearchResponse = {
      query,
      spaceId: project.spaceId,
      context: contextRes.context,
      empty: contextRes.empty && searchRes.saved.length === 0,
      used: contextRes.used,
      memories: contextRes.memories.map(mapMemory),
      savedMatches: searchRes.saved.map((s) => ({
        text: s.text,
        status: s.status,
        source: s.source,
      })),
      lessons: searchRes.lessons.map((l) => ({
        id: l.id,
        kind: l.kind,
        statement: l.statement,
        appliesWhen: l.applies_when,
        why: l.why,
      })),
      episodes: searchRes.episodes.map((e) => ({
        id: e.id,
        title: e.title,
        whatHappened: e.what_happened,
        outcome: e.outcome,
      })),
      intentions: searchRes.intentions.map((i) => ({
        id: i.id,
        what: i.what,
        status: i.status,
        when: i.when,
      })),
      directAnswer: askRes
        ? {
            answer: askRes.answer,
            message: askRes.message,
            why: askRes.why ?? null,
            clash: askRes.clash,
          }
        : null,
    };

    res.json(payload);
  } catch (err) {
    const formatted = formatGeniffyError(err);
    res.status(formatted.status).json(formatted);
  }
});

// 6. Agent Session Handoff ("Prepare Next Session")
// Retrieval ALWAYS runs FIRST from Geniffy before any synthesis occurs.
app.post("/api/projects/:projectId/handoff", async (req, res) => {
  const projectId = validateProjectParam(req, res);
  if (!projectId) return;

  const parsed = handoffSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || "Invalid handoff request.",
      code: "VALIDATION_ERROR",
    });
    return;
  }

  try {
    const project = await getProjectById(projectId);
    if (!project) {
      res.status(404).json({ error: "Project not found.", code: "PROJECT_NOT_FOUND" });
      return;
    }

    const focusGoal = parsed.data.focusGoal;
    const mem = getProjectSpace(projectId);
    const retrievalCue =
      focusGoal ||
      `successful fixes, failed attempts, architectural decisions, coding instructions, project configuration, and pending tasks for ${project.name}`;

    // STEP 1: Retrieve from Geniffy FIRST
    const [briefingRes, contextRes, sourcesPage, memoriesPage] = await Promise.all([
      mem.briefingFull({ cue: retrievalCue, budgetChars: 12000 }),
      mem.contextFull(retrievalCue, { limit: 25, withSources: true }),
      mem.sources.list({ limit: 50 }),
      mem.memories.list({ limit: 50 }),
    ]);

    const selectedSources = sourcesPage.sources.slice(0, 25);
    const sourceTexts = await Promise.all(
      selectedSources.map(async (src) => {
        try {
          const text = await mem.sources.text(src.id);
          return {
            id: src.id,
            title: src.title || "Untitled memory",
            category: src.labels?.category || "other",
            status: src.status,
            addedAt: src.added_at ?? null,
            text: text.slice(0, 4000),
          };
        } catch {
          return {
            id: src.id,
            title: src.title || "Untitled memory",
            category: src.labels?.category || "other",
            status: src.status,
            addedAt: src.added_at ?? null,
            text: "",
          };
        }
      }),
    );

    const hasStoredMemory =
      selectedSources.length > 0 || memoriesPage.total > 0 || !contextRes.empty;

    const bucket = (cat: string) =>
      sourceTexts
        .filter((s) => s.category === cat && s.text.trim().length > 0)
        .map((s) => `${s.title}: ${s.text.replace(/\s+/g, " ").slice(0, 320)}`);

    const buildDeterministicPrompt = () => {
      if (!hasStoredMemory) {
        return [
          `# Session Handoff — ${project.name}`,
          `Geniffy Space: \`${project.spaceId}\``,
          focusGoal ? `Next Session Focus: ${focusGoal}` : "",
          ``,
          `No project memories have been saved in Geniffy for this project yet.`,
          `Do not assume prior fixes, failed solutions, or decisions. Start by inspecting the codebase directly and save key decisions back to AgentVault AI.`,
        ]
          .filter(Boolean)
          .join("\n");
      }

      const lines = [
        `# Session Handoff — ${project.name}`,
        `Geniffy Memory Space: \`${project.spaceId}\``,
        project.description ? `Description: ${project.description}` : "",
        focusGoal ? `Next Session Goal: ${focusGoal}` : "",
        ``,
        `## Retrieved Context (Geniffy)`,
        contextRes.context,
        ``,
      ];

      const fixes = bucket("successful_fix");
      if (fixes.length > 0) {
        lines.push(`## Previously Successful Fixes`, ...fixes.map((x) => `- ${x}`), ``);
      }
      const fails = bucket("failed_solution");
      if (fails.length > 0) {
        lines.push(`## Previously Failed Approaches (DO NOT REPEAT)`, ...fails.map((x) => `- ${x}`), ``);
      }
      const decs = bucket("architectural_decision");
      if (decs.length > 0) {
        lines.push(`## Architectural Decisions`, ...decs.map((x) => `- ${x}`), ``);
      }
      const insts = bucket("coding_instruction");
      if (insts.length > 0) {
        lines.push(`## Coding Instructions`, ...insts.map((x) => `- ${x}`), ``);
      }
      const pending = bucket("session_summary");
      if (pending.length > 0) {
        lines.push(`## Recent Session Summaries & Pending Work`, ...pending.map((x) => `- ${x}`), ``);
      }

      lines.push(
        `## Instructions for Next Coding Agent`,
        `- Follow all documented architectural decisions and coding instructions above.`,
        `- Do not retry any approach listed under Previously Failed Approaches.`,
        `- Record new bug fixes, failures, and decisions back into AgentVault AI at the end of the session.`,
      );
      return lines.join("\n");
    };

    // STEP 2: Synthesize with Gemini if configured and memory exists (or surface graceful fallback note)
    let synthesizedWith: "gemini" | "geniffy-only" = "geniffy-only";
    let warning: string | undefined;
    let summary = hasStoredMemory
      ? `Retrieved ${sourcesPage.total} saved source(s) and ${memoriesPage.total} extracted fact(s) from Geniffy space "${project.spaceId}".`
      : `No memories are stored yet in Geniffy space "${project.spaceId}".`;
    let successfulFixes = bucket("successful_fix");
    let failedApproaches = bucket("failed_solution");
    let architecturalDecisions = bucket("architectural_decision");
    let codingInstructions = bucket("coding_instruction");
    let pendingTasks = briefingRes.due
      .filter((i) => i.status === "open" && i.what)
      .map((i) => i.what as string);
    let copyablePrompt = buildDeterministicPrompt();

    if (isGeminiConfigured() && hasStoredMemory) {
      try {
        const aiBrief = await synthesizeSessionHandoff({
          projectName: project.name,
          projectDescription: project.description,
          spaceId: project.spaceId,
          focusGoal,
          geniffyContext: contextRes.context,
          geniffyBriefing: briefingRes.briefing || "",
          categorizedSources: sourceTexts.map((s) => ({
            title: s.title,
            category: s.category,
            addedAt: s.addedAt,
            text: s.text,
          })),
          hasStoredMemory,
        });
        summary = aiBrief.summary;
        successfulFixes = aiBrief.successfulFixes;
        failedApproaches = aiBrief.failedApproaches;
        architecturalDecisions = aiBrief.architecturalDecisions;
        codingInstructions = aiBrief.codingInstructions;
        pendingTasks = aiBrief.pendingTasks;
        copyablePrompt = aiBrief.copyablePrompt;
        synthesizedWith = "gemini";
      } catch (aiErr) {
        warning =
          aiErr instanceof Error
            ? `Gemini synthesis unavailable (${aiErr.message}). Showing structured brief directly from Geniffy retrieval.`
            : "Gemini synthesis unavailable. Showing structured brief directly from Geniffy retrieval.";
      }
    } else if (!isGeminiConfigured() && hasStoredMemory) {
      warning =
        "GEMINI_API_KEY is not configured. Showing structured handoff assembled directly from retrieved Geniffy records.";
    }

    const response: SessionHandoffBrief = {
      project,
      spaceId: project.spaceId,
      generatedAt: new Date().toISOString(),
      retrievalStats: {
        sourcesRetrieved: sourcesPage.total,
        factsRetrieved: memoriesPage.total,
        hasStoredMemory,
      },
      briefingText: briefingRes.briefing || "",
      contextText: contextRes.context,
      summary,
      successfulFixes,
      failedApproaches,
      architecturalDecisions,
      codingInstructions,
      pendingTasks,
      copyablePrompt,
      sources: sourceTexts.map(({ id, title, category, status, addedAt }) => ({
        id,
        title,
        category,
        status,
        addedAt,
      })),
      synthesizedWith,
      warning,
    };

    res.json(response);
  } catch (err) {
    const formatted = formatGeniffyError(err);
    res.status(formatted.status).json(formatted);
  }
});

// 7. Grounded AI Assistant (Retrieves Geniffy context BEFORE calling Gemini)
app.post("/api/projects/:projectId/assistant", async (req, res) => {
  const projectId = validateProjectParam(req, res);
  if (!projectId) return;

  const parsed = assistantSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || "Invalid question.",
      code: "VALIDATION_ERROR",
    });
    return;
  }

  try {
    const project = await getProjectById(projectId);
    if (!project) {
      res.status(404).json({ error: "Project not found.", code: "PROJECT_NOT_FOUND" });
      return;
    }

    if (!isGeminiConfigured()) {
      res.status(503).json({
        error:
          "GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to use the AI Assistant.",
        code: "GEMINI_NOT_CONFIGURED",
        needsConfiguration: true,
      });
      return;
    }

    const { question } = parsed.data;
    const mem = getProjectSpace(projectId);

    // STEP 1: Retrieve project context from Geniffy BEFORE calling Gemini
    const [contextRes, searchRes] = await Promise.all([
      mem.contextFull(question, { limit: 15, withSources: true }),
      mem.searchFull(question, { limit: 8 }),
    ]);

    const hasRelevantMemory = !contextRes.empty || searchRes.saved.length > 0;
    const savedMatches = searchRes.saved.map((s) => ({
      text: s.text,
      status: s.status,
      source: s.source,
    }));

    // STEP 2: Generate Gemini reply strictly grounded in retrieved context
    const reply = await generateGroundedAssistantReply({
      projectName: project.name,
      spaceId: project.spaceId,
      question,
      geniffyContext: contextRes.context,
      savedPassages: savedMatches.map((s) => `[${s.source.title}] ${s.text}`),
      hasRelevantMemory,
    });

    const payload: AssistantResponse = {
      question,
      spaceId: project.spaceId,
      hasRelevantMemory,
      storedContext: contextRes.context,
      storedFactsSummary: reply.storedFactsSummary,
      answer: reply.answer,
      newSuggestions: reply.newSuggestions,
      sources: contextRes.memories.map((m) => ({
        id: m.source?.id ?? null,
        title: m.source?.title || "Learned memory",
        text: m.text,
      })),
      savedMatches,
      generatedAt: new Date().toISOString(),
    };

    res.json(payload);
  } catch (err) {
    const formatted = formatGeniffyError(err);
    res.status(formatted.status).json(formatted);
  }
});

// Unknown API routes return JSON 404
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API route not found.", code: "NOT_FOUND" });
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build output missing. Run npm run build first.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(
      `[AGENTVAULT AI] Server listening on http://localhost:${PORT} (mode: ${IS_PROD ? "production" : "development"})`,
    );
    console.log(
      `[AGENTVAULT AI] Geniffy configured: ${isGeniffyConfigured()} | Gemini configured: ${isGeminiConfigured()}`,
    );
  });
}

startServer().catch((err) => {
  console.error("[AGENTVAULT AI] Failed to start server:", err);
  process.exit(1);
});
