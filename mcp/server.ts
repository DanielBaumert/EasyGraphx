/**
 * EasyGraphx MCP server (Model Context Protocol, stdio transport).
 *
 *   node dist-mcp/easygraphx-mcp.mjs [--file project.json] [--port 7310] [--allow-origin https://example.org]
 *
 * The tools work on the project open in the EasyGraphx app (live, when the app's MCP connection is on)
 * or else on the project file given with --file (created on first change).
 */
import { readFile, rename, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { parseProject, serializeProject, type Project } from '../src/api/Storage';
import { AppBridge } from './bridge';
import { TOOLS, ToolError, type Changes } from './tools';

const VERSION = '1.0.0';
const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const DEFAULT_PORT = 7310;

// ---------------------------------------------------------------------------- options

function option(name: string): string[] {
  const out: string[] = [];
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === `--${name}` && argv[i + 1] !== undefined) out.push(argv[++i]);
    else if (argv[i].startsWith(`--${name}=`)) out.push(argv[i].slice(name.length + 3));
  }
  return out;
}

if (process.argv.includes('--help') || process.argv.includes('-h')) {
  process.stderr.write(`EasyGraphx MCP server ${VERSION}

Usage: node easygraphx-mcp.mjs [options]   (speaks MCP over stdin/stdout)

  --file <path>          project file to use when the app is not connected (default: none)
  --port <n>             port for the live connection to the app (default ${DEFAULT_PORT}, 0 = off)
  --allow-origin <url>   also accept the app from this origin (e.g. where you host it); repeatable

Environment: EASYGRAPHX_FILE, EASYGRAPHX_PORT, EASYGRAPHX_ORIGINS (comma separated)
`);
  process.exit(0);
}

const filePath = (option('file')[0] ?? process.env.EASYGRAPHX_FILE)?.trim();
const file = filePath ? resolve(filePath) : undefined;
const port = Number(option('port')[0] ?? process.env.EASYGRAPHX_PORT ?? DEFAULT_PORT);
const origins = [...option('allow-origin'), ...(process.env.EASYGRAPHX_ORIGINS ?? '').split(',')].map(s => s.trim().replace(/\/$/, '')).filter(Boolean);

/** stdout carries the protocol: everything else goes to stderr. */
const log = (msg: string) => process.stderr.write(`[easygraphx-mcp] ${msg}\n`);

const bridge = new AppBridge(log, origins);
if (Number.isInteger(port) && port > 0 && port < 65536) void bridge.start(port);

// ---------------------------------------------------------------------------- project access

type Backend = {
  where: string;
  load: () => Promise<Project>;
  save: (p: Project, changes: Changes, tool: string) => Promise<void>;
};

const emptyProject = (): Project => ({ format: 'easygraphx', version: 3, activeId: '', diagrams: [] });

const fileBackend = (path: string): Backend => ({
  where: `file ${path}`,
  load: async () => {
    let text: string;
    try { text = await readFile(path, 'utf8'); } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return emptyProject();
      throw err;
    }
    return parseProject(text);
  },
  save: async p => {
    const tmp = `${path}.${process.pid}.tmp`;
    await writeFile(tmp, `${JSON.stringify(serializeProject(p), null, 2)}\n`, 'utf8');
    await rename(tmp, path);
  },
});

type Sizes = Record<string, [number, number]>;

const appBackend: Backend = {
  where: 'the open EasyGraphx app',
  load: async () => {
    const r = await bridge.request('getProject') as { project?: unknown; sizes?: Sizes } | undefined;
    if (!r?.project) throw new Error('The app sent no project.');
    const project = parseProject(JSON.stringify(r.project));
    // Measured sizes of the open diagram make the auto layout exact.
    const sizes = r.sizes ?? {};
    for (const d of project.diagrams) {
      for (const n of d.nodes) {
        const s = sizes[n.id];
        if (d.id === project.activeId && Array.isArray(s) && s.every(v => typeof v === 'number' && v > 0)) n.measured = { width: s[0], height: s[1] };
      }
    }
    return project;
  },
  save: async (p, changes, tool) => {
    await bridge.request('applyProject', { project: serializeProject(p), changed: [...changes.changed], open: changes.open, tool });
  },
};

function backend(): Backend {
  if (bridge.connected) return appBackend;
  if (file) return fileBackend(file);
  throw new ToolError(
    `No project available. Open EasyGraphx and switch on "Live connection" in its MCP panel (port ${port}), ` +
    'or start the MCP server with --file <project.json>.');
}

// ---------------------------------------------------------------------------- tool calls

/** Tool calls run one after another: each loads, changes and writes back the project. */
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const next = queue.then(fn, fn);
  queue = next.catch(() => undefined);
  return next;
}

async function callTool(name: string, args: Record<string, unknown>) {
  const tool = TOOLS.find(t => t.name === name);
  if (!tool) return { content: [{ type: 'text', text: `Unknown tool "${name}".` }], isError: true };
  return serial(async () => {
    try {
      const b = backend();
      const project = await b.load();
      const changes: Changes = { changed: new Set() };
      const result = tool.run(args, { project, changes });
      if (!tool.readOnly && (changes.changed.size || changes.open)) {
        if (!project.diagrams.some(d => d.id === project.activeId)) project.activeId = project.diagrams[0]?.id ?? '';
        await b.save(project, changes, name);
      }
      const text = JSON.stringify(name === 'list_diagrams' ? { source: b.where, ...(result as object) } : result, null, 1);
      return { content: [{ type: 'text', text }] };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (!(err instanceof ToolError)) log(`${name} failed: ${err instanceof Error ? err.stack ?? message : message}`);
      return { content: [{ type: 'text', text: message }], isError: true };
    }
  });
}

const INSTRUCTIONS = `EasyGraphx is a diagram editor: the 14 UML 2.5 diagram types, program flowcharts (DIN 66001), Nassi-Shneiderman structograms (DIN 66261) and ER models (Chen).
- Start with list_diagrams; describe_kinds tells which element types and relationship kinds a diagram type allows.
- Build a diagram in one call with create_diagram (elements + relationships, laid out automatically), then refine with add_elements, update_element, add_relationships, auto_layout.
- Attributes and operations are written in UML notation ("- name : String [0..1]", "+ total() : Real {query}").
- Decorations sit at the TARGET: generalization source = subclass, composition target = whole.
- Run validate after changes and fix the reported problems. generate_code turns class diagrams, structograms, flowcharts (and ER models into SQL) into code.
- Changes appear immediately in the open app (the user can undo them there) or are saved to the project file.`;

// ---------------------------------------------------------------------------- JSON-RPC over stdio

type Rpc = { jsonrpc: '2.0'; id?: string | number | null; method?: string; params?: Record<string, unknown> };

const send = (msg: unknown) => process.stdout.write(`${JSON.stringify(msg)}\n`);
const reply = (id: Rpc['id'], result: unknown) => send({ jsonrpc: '2.0', id, result });
const fail = (id: Rpc['id'], code: number, message: string) => send({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

async function handle(msg: Rpc) {
  const { id, method, params = {} } = msg;
  const isRequest = id !== undefined && id !== null;
  if (!method) return; // a response to something we never send
  switch (method) {
    case 'initialize': {
      const asked = typeof params.protocolVersion === 'string' ? params.protocolVersion : PROTOCOL_VERSIONS[0];
      return reply(id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'easygraphx', title: 'EasyGraphx', version: VERSION },
        instructions: INSTRUCTIONS,
      });
    }
    case 'ping': return reply(id, {});
    case 'tools/list':
      return reply(id, {
        tools: TOOLS.map(t => ({
          name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema,
          annotations: { title: t.title, readOnlyHint: !!t.readOnly, destructiveHint: t.name.startsWith('delete') || t.name.startsWith('remove'), openWorldHint: false },
        })),
      });
    case 'tools/call': {
      const name = typeof params.name === 'string' ? params.name : '';
      const args = params.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments) ? params.arguments as Record<string, unknown> : {};
      const r = await callTool(name, args);
      return reply(id, { content: r.content, ...(r.isError ? { isError: true } : {}) });
    }
    case 'resources/list': return reply(id, { resources: [] });
    case 'prompts/list': return reply(id, { prompts: [] });
    default:
      if (method.startsWith('notifications/')) return;
      if (isRequest) fail(id, -32601, `Method not found: ${method}`);
  }
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', line => {
  if (!line.trim()) return;
  let msg: Rpc | Rpc[];
  try { msg = JSON.parse(line); } catch { return fail(null, -32700, 'Parse error'); }
  for (const m of Array.isArray(msg) ? msg : [msg]) {
    if (!m || typeof m !== 'object') { fail(null, -32600, 'Invalid request'); continue; }
    handle(m).catch(err => { if (m.id !== undefined) fail(m.id, -32603, err instanceof Error ? err.message : String(err)); });
  }
});
rl.on('close', () => { bridge.stop(); process.exit(0); });

log(`EasyGraphx MCP server ${VERSION}${file ? ` · project file ${file}` : ''}`);
