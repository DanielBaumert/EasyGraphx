import { useEffect, useState } from 'react';
import { MCP_DEFAULT_PORT, type McpStatus } from '../api/McpLink';
import CheckBox from './basic/CheckBox';
import { CheckIcon, CloseIcon, CopyIcon, PlugIcon } from './basic/Icons';

export type McpState = {
  enabled: boolean;
  status: McpStatus;
  port: number;
  /** Last tool the AI ran on the project. */
  activity?: { tool: string; at: number };
  setEnabled: (on: boolean) => void;
  setPort: (port: number) => void;
};

const SERVER = '/path/to/EasyGraphx/dist-mcp/easygraphx-mcp.mjs';

function CopyLine({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-row items-start gap-1 rounded-md bg-[var(--ui-surface-2)] py-1 pl-2 pr-1">
      <pre className="m-0 min-w-0 grow whitespace-pre-wrap break-all py-0.5 font-mono text-[11px] leading-4 text-[var(--ui-text)] select-text">{text}</pre>
      <button type="button" className="icon-btn shrink-0" title="Copy" onClick={() => {
        navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1200); }, () => undefined);
      }}>{copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}</button>
    </div>
  );
}

function ago(at: number, now: number): string {
  const s = Math.max(0, Math.round((now - at) / 1000));
  return s < 60 ? `${s}s ago` : `${Math.round(s / 60)} min ago`;
}

export default function McpPanel({ mcp }: { mcp: McpState }) {
  const [open, setOpen] = useState(false);
  const [portText, setPortText] = useState(String(mcp.port));
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => setPortText(String(mcp.port)), [mcp.port]);
  useEffect(() => {
    if (!open || !mcp.activity) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [open, mcp.activity]);

  const color = mcp.status === 'connected' ? 'var(--ui-success)' : mcp.status === 'off' ? 'var(--ui-muted)' : 'var(--ui-warning)';
  const statusText = {
    off: 'Off',
    connecting: `Looking for the MCP server on port ${mcp.port}…`,
    unreachable: `No MCP server on port ${mcp.port} yet. It starts with your AI client; retrying…`,
    connected: 'Connected. The AI works on this project.',
  }[mcp.status];
  const commitPort = () => {
    const v = Number(portText);
    if (Number.isInteger(v) && v > 0 && v < 65536) mcp.setPort(v); else setPortText(String(mcp.port));
  };
  const portArg = mcp.port === MCP_DEFAULT_PORT ? '' : ` --port ${mcp.port}`;
  const desktop = JSON.stringify({ mcpServers: { easygraphx: { command: 'node', args: [SERVER, ...(portArg ? ['--port', String(mcp.port)] : [])] } } }, null, 2);

  return (
    <div className="relative">
      <button type="button" className="btn btn-ghost" aria-expanded={open} onClick={() => setOpen(o => !o)}
        title={`MCP: let an AI assistant edit the diagrams (${statusText})`}>
        <span className="relative">
          <PlugIcon />
          {mcp.enabled && <span className="absolute -right-0.5 -top-0.5 h-[7px] w-[7px] rounded-full border border-[var(--ui-surface)]" style={{ background: color }} />}
        </span>
        <span className="hidden xl:inline">MCP</span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
          <div className="popover absolute right-0 top-[calc(100%+6px)] z-30 flex w-[27rem] max-w-[calc(100vw-1rem)] flex-col gap-3 !p-0" role="dialog" aria-label="MCP connection">
            <div className="flex flex-row items-center justify-between border-b border-[var(--ui-border)] py-2 pl-3 pr-2">
              <span className="text-[13px] font-semibold text-[var(--ui-text)]">AI assistant (MCP)</span>
              <button type="button" className="icon-btn" title="Close" onClick={() => setOpen(false)}><CloseIcon size={14} /></button>
            </div>
            <div className="flex flex-col gap-3 px-3 pb-3">
              <p className="hint-text">
                The EasyGraphx MCP server lets an AI assistant such as Claude Desktop or Claude Code create, change, check and generate code from your diagrams.
                With the live connection on, it works on the project open here, and you can undo every change with Ctrl+Z.
              </p>
              <div className="flex flex-row items-center gap-3">
                <div className="grow"><CheckBox title="Live connection" checked={mcp.enabled} onChange={mcp.setEnabled} hint="Connect to the MCP server on this computer" /></div>
                <label className="flex flex-row items-center gap-1.5 text-[12px] text-[var(--ui-muted)]">
                  Port
                  <input className="input !h-7 !w-20" inputMode="numeric" value={portText} aria-label="MCP port"
                    onChange={e => setPortText(e.currentTarget.value.replace(/\D/g, '').slice(0, 5))}
                    onBlur={commitPort} onKeyDown={e => { if (e.key === 'Enter') commitPort(); }} />
                </label>
              </div>
              <div className="flex flex-row items-start gap-2 text-[12.5px] text-[var(--ui-text-2)]" role="status">
                <span className="mt-[5px] h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
                <span>
                  {statusText}
                  {mcp.status === 'connected' && mcp.activity && <span className="text-[var(--ui-muted)]"> Last change: <code>{mcp.activity.tool}</code> {ago(mcp.activity.at, now)}.</span>}
                </span>
              </div>
              <div className="section-title !pt-1">Setup</div>
              <p className="hint-text">1. Build the server once: <code>npm run build:mcp</code></p>
              <p className="hint-text">2. Claude Code:</p>
              <CopyLine text={`claude mcp add easygraphx -- node ${SERVER}${portArg}`} />
              <p className="hint-text">or Claude Desktop (<code>claude_desktop_config.json</code>) and other MCP clients:</p>
              <CopyLine text={desktop} />
              <p className="hint-text">
                Without the live connection the server works on a project file: add <code>--file project.json</code>.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
