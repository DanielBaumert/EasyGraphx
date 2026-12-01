/**
 * Live connection of the app to the EasyGraphx MCP server (mcp/server.ts). The server runs next to an
 * AI client (Claude Desktop, Claude Code, …) and listens on ws://127.0.0.1:<port>/easygraphx; the app
 * connects when the user switches it on, answers "getProject" and applies the changes the AI made.
 */

export const MCP_DEFAULT_PORT = 7310;
export const MCP_PROTOCOL = 1;

export type McpStatus = 'off' | 'connecting' | 'connected' | 'unreachable';

export type McpHandlers = {
  /** The project (serialized) and the measured node sizes of the open diagram. */
  getProject: () => { project: unknown; sizes: Record<string, [number, number]> };
  /** Applies a project the server changed; `changed` lists the diagrams it touched. */
  applyProject: (params: { project: unknown; changed: string[]; open?: string; tool?: string }) => void;
  onStatus: (s: McpStatus) => void;
};

export class McpLink {
  private ws?: WebSocket;
  private timer?: ReturnType<typeof setTimeout>;
  private stopped = true;
  private delay = 1000;
  private port = MCP_DEFAULT_PORT;
  private readonly handlers: McpHandlers;

  constructor(handlers: McpHandlers) {
    this.handlers = handlers;
  }

  start(port: number) {
    this.stop();
    this.stopped = false;
    this.port = port;
    this.delay = 1000;
    this.connect();
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    const ws = this.ws;
    this.ws = undefined;
    if (ws) { ws.onclose = null; ws.close(); }
    this.handlers.onStatus('off');
  }

  private connect() {
    if (this.stopped) return;
    this.handlers.onStatus('connecting');
    let ws: WebSocket;
    try { ws = new WebSocket(`ws://127.0.0.1:${this.port}/easygraphx`); } catch { return this.retry(); }
    this.ws = ws;
    let opened = false;
    ws.onopen = () => {
      opened = true;
      this.delay = 1000;
      ws.send(JSON.stringify({ type: 'hello', app: 'easygraphx', version: MCP_PROTOCOL }));
    };
    ws.onmessage = ev => this.message(ws, ev.data);
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = undefined;
      this.handlers.onStatus(opened ? 'connecting' : 'unreachable');
      this.retry();
    };
  }

  /** The server may start later (with the AI client): keep trying, more and more slowly. */
  private retry() {
    if (this.stopped) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.connect(), this.delay);
    this.delay = Math.min(10_000, this.delay * 1.6);
  }

  private message(ws: WebSocket, data: unknown) {
    if (typeof data !== 'string') return;
    let msg: { type?: string; id?: string; method?: string; params?: unknown };
    try { msg = JSON.parse(data); } catch { return; }
    if (msg.type === 'welcome') { this.handlers.onStatus('connected'); return; }
    if (msg.type !== 'request' || typeof msg.id !== 'string') return;
    const answer = (body: { result?: unknown; error?: string }) => ws.send(JSON.stringify({ type: 'response', id: msg.id, ...body }));
    try {
      if (msg.method === 'getProject') answer({ result: this.handlers.getProject() });
      else if (msg.method === 'applyProject') {
        const p = (msg.params ?? {}) as { project?: unknown; changed?: unknown; open?: unknown; tool?: unknown };
        this.handlers.applyProject({
          project: p.project,
          changed: Array.isArray(p.changed) ? p.changed.filter((x): x is string => typeof x === 'string') : [],
          open: typeof p.open === 'string' ? p.open : undefined,
          tool: typeof p.tool === 'string' ? p.tool : undefined,
        });
        answer({ result: { ok: true } });
      } else answer({ error: `Unknown method ${msg.method}` });
    } catch (err) {
      answer({ error: err instanceof Error ? err.message : String(err) });
    }
  }
}
