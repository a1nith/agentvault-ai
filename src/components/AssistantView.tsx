import { useState } from "react";
import { Send } from "lucide-react";
import type { AssistantResponse, ProjectWithStats } from "../types/vault";
import { api, ApiClientError } from "../lib/api";
import { formatTimestamp } from "../lib/format";

interface AssistantViewProps {
  activeProject: ProjectWithStats | null;
  configured: boolean;
  geminiConfigured: boolean;
  onGoToProjects: () => void;
}

export function AssistantView({
  activeProject,
  configured,
  geminiConfigured,
  onGoToProjects,
}: AssistantViewProps) {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<AssistantResponse[]>([]);

  if (!activeProject) {
    return (
      <div className="rounded-lg border border-[#1F2B42] bg-[#101726] px-6 py-16 text-center">
        <h1 className="text-xl font-semibold text-[#F1F5F9]">
          Select a project to query the AI assistant
        </h1>
        <p className="mx-auto mt-2 max-w-md text-[14px] text-[#94A3B8]">
          Before generating every answer, the assistant retrieves context strictly from the selected project&apos;s Geniffy space.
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

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    if (!activeProject) return;
    setError(null);

    if (question.trim().length < 2) {
      setError("Enter a question for the assistant.");
      return;
    }

    setLoading(true);
    try {
      const reply = await api.askAssistant(activeProject.id, {
        question: question.trim(),
      });
      setHistory((prev) => [reply, ...prev]);
      setQuestion("");
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? `${err.message}${err.requestId ? ` (Request ID: ${err.requestId})` : ""}`
          : "Assistant request failed.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9] sm:text-[28px]">
          AI Assistant
        </h1>
        <p className="max-w-2xl text-[14.5px] leading-relaxed text-[#94A3B8]">
          Ask questions grounded in{" "}
          <span className="font-medium text-[#F1F5F9]">
            {activeProject.name}
          </span>
          . Stored facts retrieved from Geniffy are separated cleanly from newly generated engineering suggestions.
        </p>
      </div>

      {!geminiConfigured && (
        <div className="rounded-lg border border-amber-500/30 bg-[#151E30] px-4 py-3 text-[13px] text-amber-300">
          GEMINI_API_KEY is not configured in Settings &gt; Secrets. Configure it to enable Gemini-powered grounded Q&amp;A. You can still use Search Memories for direct Geniffy retrieval.
        </div>
      )}

      <form
        onSubmit={handleAsk}
        className="rounded-lg border border-[#1F2B42] bg-[#101726] p-6 space-y-4"
      >
        <label
          htmlFor="assistant-question"
          className="block text-[12.5px] font-medium text-[#CBD5E1]"
        >
          Ask about past fixes, decisions, or next steps
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            id="assistant-question"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g., How did we fix the blank screen after refresh, and what should we verify next?"
            disabled={!configured || !geminiConfigured || loading}
            className="flex-1 rounded-md border border-[#1F2B42] bg-[#090D16] px-3.5 py-2.5 text-[14px] text-[#F1F5F9] placeholder-[#64748B] focus:border-[#4E8DF5] focus:outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!configured || !geminiConfigured || loading}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-[#7C6AF6] px-5 py-2.5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#6D5CE7] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            {loading ? "Retrieving & answering..." : "Ask assistant"}
          </button>
        </div>

        {error && (
          <p className="text-[13px] text-rose-400" role="alert">
            {error}
          </p>
        )}
      </form>

      {/* Conversation history */}
      {history.length === 0 ? (
        <div className="rounded-lg border border-[#1F2B42] bg-[#101726] px-6 py-12 text-center">
          <p className="text-[14.5px] font-medium text-[#F1F5F9]">
            No questions asked yet
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-[13px] text-[#94A3B8]">
            Every answer first retrieves relevant context from Geniffy space{" "}
            <span className="font-mono text-[#CBD5E1]">
              {activeProject.spaceId}
            </span>
            , then clearly flags stored memory versus new suggestions.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {history.map((item, index) => (
            <article
              key={`${item.generatedAt}-${index}`}
              className="rounded-lg border border-[#1F2B42] bg-[#101726] p-6 space-y-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1F2B42] pb-3.5">
                <h2 className="text-[15.5px] font-semibold text-[#F1F5F9]">
                  {item.question}
                </h2>
                <span className="font-mono text-[11.5px] tabular-nums text-[#7C8EA6]">
                  {item.spaceId} · {formatTimestamp(item.generatedAt)}
                </span>
              </div>

              {/* Grounded answer */}
              <div className="space-y-1.5">
                <p className="text-[12px] font-medium text-[#9C8FFB]">
                  Assistant response
                </p>
                <p className="text-[14.5px] leading-relaxed text-[#E2E8F0]">
                  {item.answer}
                </p>
              </div>

              {/* Stored vs Generated separation */}
              <div className="grid grid-cols-1 gap-5 border-t border-[#1F2B42] pt-5 lg:grid-cols-2">
                <div className="space-y-2">
                  <p className="text-[12.5px] font-semibold text-emerald-400">
                    {item.hasRelevantMemory
                      ? "Stored in Geniffy memory"
                      : "No relevant memory stored"}
                  </p>
                  <p className="text-[13.5px] leading-relaxed text-[#CBD5E1]">
                    {item.storedFactsSummary}
                  </p>
                  <details className="pt-1">
                    <summary className="cursor-pointer text-[12px] text-[#7C8EA6] hover:text-[#CBD5E1]">
                      Inspect raw Geniffy context block
                    </summary>
                    <pre className="mt-2 max-h-52 overflow-auto whitespace-pre-wrap rounded-md bg-[#090D16] p-3 font-mono text-[11.5px] leading-relaxed text-[#CBD5E1]">
                      {item.storedContext}
                    </pre>
                  </details>
                </div>

                <div className="space-y-2">
                  <p className="text-[12.5px] font-semibold text-sky-400">
                    New suggestions (not from memory)
                  </p>
                  {item.newSuggestions.length === 0 ? (
                    <p className="text-[13px] text-[#7C8EA6]">
                      No additional suggestions needed beyond stored project memory.
                    </p>
                  ) : (
                    <ul className="space-y-2 text-[13.5px] leading-relaxed text-[#CBD5E1]">
                      {item.newSuggestions.map((s, sIdx) => (
                        <li key={sIdx}>— {s}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
