"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MarkdownText } from "./markdown";

type AgentTool = { name: string; description: string };
type ToolTrace = {
  name: string;
  ok?: boolean;
  arguments?: unknown;
  result?: unknown;
};
type ChatTurn = {
  role: "user" | "assistant";
  content: string;
  tools?: ToolTrace[];
  status?: string;
};
type AgentConfig = {
  baseUrl: string;
  apiKey: string;
  model: string;
};

const STORAGE_KEY = "mlomics-helix-config";
const DEFAULTS = {
  baseUrl: "https://api.anthropic.com",
  model: "claude-sonnet-4-5",
};

const PROMPTS = [
  "Which BRCA studies are available, and what labels and clinical fields do they include?",
  "Compare published classification methods on GS-BRCA and tell me the strongest published scores.",
  "Is GS-BRCA Top mRNA indexed? If not, ingest it, then query TP53 and PIK3CA.",
  "Check whether XGBoost can run on GS-BRCA Top, then start the benchmark if it is ready.",
  "Search STRING and KEGG for TP53 and summarize the mappings.",
];

function loadConfig(): AgentConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      return {
        baseUrl: String(saved.baseUrl || DEFAULTS.baseUrl),
        apiKey: String(saved.apiKey || ""),
        model: String(saved.model || DEFAULTS.model),
      };
    }
  } catch {
    /* keep defaults */
  }
  return emptyConfig();
}

function emptyConfig(): AgentConfig {
  return { apiKey: "", ...DEFAULTS };
}

function summarize(value: unknown) {
  try {
    const text = JSON.stringify(value);
    return text.length > 420 ? text.slice(0, 420) + "…" : text;
  } catch {
    return String(value);
  }
}

export function AgentCenter({ apiBase }: { apiBase: string }) {
  const [config, setConfig] = useState<AgentConfig>(() => (
    typeof window === "undefined" ? emptyConfig() : loadConfig()
  ));
  const [tools, setTools] = useState<AgentTool[]>([]);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [testNote, setTestNote] = useState("");
  const [error, setError] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const sessionId = useRef("");

  useEffect(() => {
    void fetch(apiBase + "/api/agent/tools")
      .then((response) => response.json())
      .then((payload) => setTools(payload.tools ?? []))
      .catch(() => setTools([]));
  }, [apiBase]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [turns, busy]);

  const ready = Boolean(config.apiKey.trim() && config.model.trim() && config.baseUrl.trim());
  const grouped = useMemo(() => {
    const buckets: Record<string, AgentTool[]> = {
      Studies: [],
      Data: [],
      Benchmark: [],
      Analysis: [],
      Jobs: [],
    };
    for (const tool of tools) {
      if (/study|download|knowledge|leaderboard|methods/i.test(tool.name)) buckets.Studies.push(tool);
      else if (/ingest|feature|query|runtime|bootstrap/i.test(tool.name)) buckets.Data.push(tool);
      else if (/benchmark/.test(tool.name)) buckets.Benchmark.push(tool);
      else if (/analysis/.test(tool.name)) buckets.Analysis.push(tool);
      else buckets.Jobs.push(tool);
    }
    return buckets;
  }, [tools]);

  const persist = (next: AgentConfig) => {
    setConfig(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    // Endpoint or model changes cannot safely resume an existing agent
    // session, which was created with the previous configuration.
    sessionId.current = "";
  };

  const testConnection = async () => {
    setTestNote("Testing connection…");
    setError("");
    try {
      const response = await fetch(apiBase + "/api/agent/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          base_url: config.baseUrl,
          api_key: config.apiKey,
          model: config.model,
          messages: [],
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.detail || "Connection failed");
      setTestNote(`Connected. Model replied: ${payload.reply || "ok"}`);
    } catch (reason) {
      setTestNote("");
      setError(String(reason));
    }
  };

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || busy || !ready) return;
    const nextTurns: ChatTurn[] = [...turns, { role: "user", content }];
    setTurns(nextTurns);
    setDraft("");
    setBusy(true);
    setError("");
    const assistant: ChatTurn = { role: "assistant", content: "", tools: [], status: "Starting…" };
    setTurns([...nextTurns, assistant]);
    try {
      const response = await fetch(apiBase + "/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          base_url: config.baseUrl,
          api_key: config.apiKey,
          model: config.model,
          session_id: sessionId.current,
          messages: nextTurns.map((turn) => ({ role: turn.role, content: turn.content })),
        }),
      });
      if (!response.ok || !response.body) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.detail || `HTTP ${response.status}`);
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      const apply = (event: { type?: string; text?: string; message?: string; name?: string; arguments?: unknown; result?: unknown; ok?: boolean; session_id?: string }) => {
        if (event.type === "session" && event.session_id) sessionId.current = event.session_id;
        if (event.type === "status") assistant.status = event.message;
        if (event.type === "text_delta") assistant.content += event.text || "";
        if (event.type === "tool_start") {
          assistant.tools = [...(assistant.tools || []), { name: event.name || "tool", arguments: event.arguments }];
          // A tool can run for minutes, so the status has to track it rather
          // than sit on the message the backend sent once at the start.
          assistant.status = `Running ${event.name || "tool"}`;
        }
        if (event.type === "tool_result") {
          const traces = assistant.tools || [];
          const last = [...traces].reverse().find((item) => item.name === event.name && item.ok === undefined);
          if (last) {
            last.ok = event.ok;
            last.result = event.result;
          } else {
            traces.push({ name: event.name || "tool", ok: event.ok, result: event.result });
          }
          assistant.tools = traces;
          assistant.status = "Helix is thinking";
        }
        if (event.type === "error") {
          assistant.status = "";
          setError(event.message || "Agent error");
        }
        if (event.type === "done") {
          assistant.status = "";
          // The text was already streamed as deltas; only fall back to the
          // closing payload when nothing at all made it through.
          if (event.text && !assistant.content) assistant.content = event.text;
          if (!assistant.content && !event.text) {
            assistant.content = "The run finished without a written answer. Re-send the question.";
          }
        }
        setTurns([...nextTurns, { ...assistant, tools: [...(assistant.tools || [])] }]);
      };
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() || "";
        for (const chunk of chunks) {
          const line = chunk.trim();
          if (!line.startsWith("data:")) continue;
          apply(JSON.parse(line.slice(5).trim()));
        }
      }
    } catch (reason) {
      setError(String(reason));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="portal-page agent-page">
      <header className="page-title">
        <div>
          <span>HELIX AGENT</span>
          <h1>Run the portal with Helix</h1>
          <p>Helix plans and executes study, data, benchmark, analysis, and job workflows through the portal&apos;s MCP tools.</p>
        </div>
      </header>
      <div className="agent-layout">
        <section className="agent-chat panel">
          <div className="agent-transcript" ref={scroller}>
            {turns.length === 0 && (
              <div className="agent-empty">
                <strong>Ask for a study, a published score, a query, or a full ingest-to-benchmark run.</strong>
                <div className="agent-prompts">
                  {PROMPTS.map((prompt) => (
                    <button key={prompt} onClick={() => void send(prompt)} disabled={!ready || busy}>
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {turns.map((turn, index) => (
              <article key={index} className={"agent-turn " + turn.role}>
                <span>
                  <i aria-hidden="true">{turn.role === "user" ? "U" : "H"}</i>
                  {turn.role === "user" ? "You" : "Helix"}
                </span>
                {/* Tools first: the written answer has to be the last thing in the
                    turn, or a long trace buries it and the run looks stalled. */}
                {turn.tools?.map((tool, toolIndex) => (
                  <details key={toolIndex} className={tool.ok === false ? "tool-fail" : ""}>
                    <summary>
                      {tool.name}
                      {tool.ok === true ? " · ok" : tool.ok === false ? " · failed" : " · running"}
                    </summary>
                    <pre>{summarize({ arguments: tool.arguments, result: tool.result })}</pre>
                  </details>
                ))}
                {turn.content &&
                  (turn.role === "assistant" ? (
                    <MarkdownText>{turn.content}</MarkdownText>
                  ) : (
                    <p>{turn.content}</p>
                  ))}
                {turn.status && (
                  <em>
                    <i aria-hidden="true" />
                    {turn.status}
                  </em>
                )}
              </article>
            ))}
          </div>
          {error && <p className="agent-error">{error}</p>}
          <form
            className="agent-composer"
            onSubmit={(event) => {
              event.preventDefault();
              void send(draft);
            }}
          >
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={ready ? "Ask Helix to inspect a study, query genes, or run a method…" : "Set a base URL, API key, and model first"}
              rows={3}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void send(draft);
                }
              }}
            />
            <button className="primary" type="submit" disabled={!ready || busy || !draft.trim()}>
              {busy ? "Running" : "Send"}
            </button>
          </form>
        </section>
        <aside className="agent-side">
          <section className="panel">
            <h2>Helix</h2>
            <p className="field-hint">Protocol: Anthropic Messages</p>
            <label>
              Base URL
              <input
                value={config.baseUrl}
                onChange={(event) => persist({ ...config, baseUrl: event.target.value })}
                placeholder={DEFAULTS.baseUrl}
              />
            </label>
            <label>
              API key
              <input
                type="password"
                value={config.apiKey}
                onChange={(event) => persist({ ...config, apiKey: event.target.value })}
                placeholder="Anthropic API key"
                autoComplete="off"
              />
            </label>
            <label>
              Model
              <input
                value={config.model}
                onChange={(event) => persist({ ...config, model: event.target.value })}
                placeholder={DEFAULTS.model}
              />
            </label>
            <p className="field-hint">
              The key stays in this browser and is sent with each turn. Any Anthropic-compatible endpoint is supported.
            </p>
            <div className="agent-side-actions">
              <button type="button" onClick={() => void testConnection()} disabled={!ready}>
                Test connection
              </button>
              <button
                type="button"
                onClick={() => {
                  persist(emptyConfig());
                  setTestNote("");
                }}
              >
                Clear key
              </button>
              <button
                type="button"
                onClick={() => {
                  sessionId.current = "";
                  setTurns([]);
                  setError("");
                }}
              >
                New conversation
              </button>
            </div>
            {testNote && <p className="agent-ok">{testNote}</p>}
          </section>
          <section className="panel">
            <h2>MCP tools · {tools.length}</h2>
            {Object.entries(grouped).map(([label, items]) =>
              items.length ? (
                <div key={label} className="agent-skill-group">
                  <strong>{label}</strong>
                  <ul>
                    {items.map((item) => (
                      <li key={item.name} title={item.description}>
                        {item.name}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null,
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
