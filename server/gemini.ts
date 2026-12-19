import { GoogleGenAI } from "@google/genai";

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== "MY_GEMINI_API_KEY");
}

let cachedAi: GoogleGenAI | null = null;
let cachedAiSig = "";

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error(
      "GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.",
    );
  }
  const sig = `${apiKey.length}:${apiKey.slice(-6)}`;
  if (!cachedAi || cachedAiSig !== sig) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
    cachedAiSig = sig;
  }
  return cachedAi;
}

export interface HandoffSynthesisInput {
  projectName: string;
  projectDescription: string;
  spaceId: string;
  focusGoal: string;
  geniffyContext: string;
  geniffyBriefing: string;
  categorizedSources: Array<{
    title: string;
    category: string;
    addedAt: string | null;
    text: string;
  }>;
  hasStoredMemory: boolean;
}

export interface HandoffSynthesisResult {
  summary: string;
  successfulFixes: string[];
  failedApproaches: string[];
  architecturalDecisions: string[];
  codingInstructions: string[];
  pendingTasks: string[];
  copyablePrompt: string;
}

export async function synthesizeSessionHandoff(
  input: HandoffSynthesisInput,
): Promise<HandoffSynthesisResult> {
  const ai = getGeminiClient();

  const sourceDump =
    input.categorizedSources.length > 0
      ? input.categorizedSources
          .map(
            (s, i) =>
              `[Source ${i + 1}] Category: ${s.category} | Title: ${s.title} | Date: ${s.addedAt ?? "Unknown"}\n${s.text}`,
          )
          .join("\n\n---\n\n")
      : "No saved source entries exist in this project space yet.";

  const systemInstruction = `You are a senior software architect preparing a grounded Session Handoff Brief for a fresh AI coding agent.
CRITICAL GROUNDING RULES:
- Rely ONLY on the retrieved Geniffy project memory provided in the user prompt.
- NEVER invent, assume, or fabricate fixes, failures, decisions, files, or metrics that are not present in the retrieved memory.
- If a category (e.g., failed approaches, architectural decisions, pending tasks) has no entries in memory, return an empty array [].
- The copyablePrompt must instruct the next coding agent clearly using ONLY the verified facts, warning it not to repeat documented failed approaches, and explicitly noting if memory is currently empty.`;

  const userPrompt = `Project: ${input.projectName}
Geniffy Space: ${input.spaceId}
Description: ${input.projectDescription || "No description provided."}
Focus for Next Session: ${input.focusGoal || "General continuation of project development."}

=== GENIFFY CONTEXT RETRIEVAL ===
${input.geniffyContext}

=== GENIFFY BRIEFING ===
${input.geniffyBriefing}

=== VERBATIM SAVED PROJECT SOURCES ===
${sourceDump}

Generate a crisp, structured Session Handoff JSON payload strictly grounded in the data above.`;

  const interaction = await ai.interactions.create({
    model: "gemini-helium",
    input: userPrompt,
    system_instruction: systemInstruction,
    store: false,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: {
        type: "object",
        properties: {
          summary: {
            type: "string",
            description:
              "Concise factual summary of current project context based strictly on retrieved memory.",
          },
          successfulFixes: {
            type: "array",
            items: { type: "string" },
            description: "Previously verified fixes found in memory.",
          },
          failedApproaches: {
            type: "array",
            items: { type: "string" },
            description: "Previously failed attempts agents must avoid repeating.",
          },
          architecturalDecisions: {
            type: "array",
            items: { type: "string" },
            description: "Architectural choices and invariants recorded in memory.",
          },
          codingInstructions: {
            type: "array",
            items: { type: "string" },
            description: "Coding conventions, rules, or config requirements from memory.",
          },
          pendingTasks: {
            type: "array",
            items: { type: "string" },
            description: "Open or pending tasks explicitly mentioned in memory.",
          },
          copyablePrompt: {
            type: "string",
            description:
              "Ready-to-paste Markdown prompt giving a fresh coding agent all verified context, fixes, failed approaches to avoid, decisions, and pending tasks.",
          },
        },
        required: [
          "summary",
          "successfulFixes",
          "failedApproaches",
          "architecturalDecisions",
          "codingInstructions",
          "pendingTasks",
          "copyablePrompt",
        ],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error("Gemini returned an empty handoff response.");
  }
  return JSON.parse(raw) as HandoffSynthesisResult;
}

export interface GroundedAssistantInput {
  projectName: string;
  spaceId: string;
  question: string;
  geniffyContext: string;
  savedPassages: string[];
  hasRelevantMemory: boolean;
}

export interface GroundedAssistantOutput {
  storedFactsSummary: string;
  answer: string;
  newSuggestions: string[];
}

export async function generateGroundedAssistantReply(
  input: GroundedAssistantInput,
): Promise<GroundedAssistantOutput> {
  const ai = getGeminiClient();

  const savedBlock =
    input.savedPassages.length > 0
      ? input.savedPassages.map((p, i) => `[Saved Passage ${i + 1}]\n${p}`).join("\n\n")
      : "None.";

  const systemInstruction = `You are AGENTVAULT AI Assistant helping a developer inside project "${input.projectName}" (Geniffy memory space: ${input.spaceId}).

MANDATORY GROUNDING PROTOCOL:
1. You MUST strictly distinguish between:
   (a) STORED MEMORY: facts directly present in the retrieved Geniffy context below.
   (b) NEW SUGGESTIONS: general engineering recommendations that are NOT stored in memory.
2. NEVER claim something came from project memory unless it explicitly appears in the retrieved Geniffy context or saved passages.
3. If no relevant memory exists in Geniffy for the user's question, explicitly state in BOTH storedFactsSummary and answer that the project's Geniffy memory currently contains no relevant record for this question, before offering clearly labeled general suggestions in newSuggestions.
4. Never fabricate bug fixes, past failures, configs, or architectural decisions.`;

  const prompt = `=== RETRIEVED GENIFFY CONTEXT ===
${input.geniffyContext}

=== MATCHING RAW SAVED PASSAGES (NOT YET DISTILLED OR EXACT MATCH) ===
${savedBlock}

=== MEMORY FOUND FLAG ===
hasRelevantMemory: ${input.hasRelevantMemory}

=== DEVELOPER QUESTION ===
${input.question}`;

  const interaction = await ai.interactions.create({
    model: "gemini-helium",
    input: prompt,
    system_instruction: systemInstruction,
    store: false,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: {
        type: "object",
        properties: {
          storedFactsSummary: {
            type: "string",
            description:
              "Summary of ONLY what is stored in Geniffy memory relevant to the question, or an explicit statement that no relevant memory exists.",
          },
          answer: {
            type: "string",
            description:
              "Clear, helpful response grounded strictly in stored memory first, explicitly stating when memory lacks information.",
          },
          newSuggestions: {
            type: "array",
            items: { type: "string" },
            description:
              "Optional newly generated engineering suggestions NOT from stored memory. Clearly labeled as general recommendations.",
          },
        },
        required: ["storedFactsSummary", "answer", "newSuggestions"],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error("Gemini returned an empty assistant response.");
  }
  return JSON.parse(raw) as GroundedAssistantOutput;
}
