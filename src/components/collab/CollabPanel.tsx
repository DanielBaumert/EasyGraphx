import { useState } from 'react';
import { COLLAB_COLORS, loadTurn, saveTurn } from '../../api/Collab';
import { CheckIcon, CloseIcon, CopyIcon, UsersIcon } from '../basic/Icons';
import type { Collab } from './useCollab';

type Props = {
  collab: Collab;
  /** Name of a diagram by id (where the others are). */
  diagramName: (id: string) => string | undefined;
  onGoTo: (id: string) => void;
};

function CodeBox({ code, label }: { code: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[12px] font-medium text-[var(--ui-text)]">{label}</span>
      <div className="flex flex-row items-start gap-1 rounded-md bg-[var(--ui-surface-2)] py-1 pl-2 pr-1">
        <code className="max-h-20 min-w-0 grow overflow-y-auto break-all py-0.5 font-mono text-[10.5px] leading-4 text-[var(--ui-text-2)] select-all">{code}</code>
        <button type="button" className="btn btn-secondary shrink-0 !h-7 !px-2" onClick={() => {
          navigator.clipboard.writeText(code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => undefined);
        }}>{copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}{copied ? 'Copied' : 'Copy'}</button>
      </div>
    </div>
  );
}

/** Optional TURN server, for networks that allow no direct connection. */
function NetworkSettings({ disabled }: { disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [turn, setTurn] = useState(() => loadTurn() ?? { url: '', username: '', credential: '' });
  const [msg, setMsg] = useState<string>();
  const active = !!loadTurn();
  return (
    <div className="flex flex-col gap-2">
      <button type="button" className="doc-link self-start text-[12px]" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        Network settings{active ? ' · TURN server set' : ''}
      </button>
      {open && (
        <div className="flex flex-col gap-2 rounded-md border border-[var(--ui-border)] p-2.5">
          <p className="hint-text">If the connection fails (strict company or mobile networks), a TURN server relays the encrypted data. Enter the same server on both sides – e.g. your own coturn server or one from a provider.</p>
          <input className="input !h-8" placeholder="turn:turn.example.org:3478" value={turn.url} disabled={disabled} aria-label="TURN server URL"
            onChange={e => setTurn({ ...turn, url: e.currentTarget.value })} />
          <div className="flex flex-row gap-2">
            <input className="input !h-8 min-w-0 grow" placeholder="Username" value={turn.username} disabled={disabled} aria-label="TURN username" autoComplete="off"
              onChange={e => setTurn({ ...turn, username: e.currentTarget.value })} />
            <input className="input !h-8 min-w-0 grow" type="password" placeholder="Password" value={turn.credential} disabled={disabled} aria-label="TURN password" autoComplete="off"
              onChange={e => setTurn({ ...turn, credential: e.currentTarget.value })} />
          </div>
          <div className="flex flex-row items-center gap-2">
            <button type="button" className="btn btn-secondary !h-7 text-[12px]" disabled={disabled}
              onClick={() => { const err = saveTurn(turn); setMsg(err ?? (turn.url.trim() ? 'Saved – used for the next connection.' : 'Removed – only STUN is used.')); }}>Save</button>
            {msg && <span className="text-[12px] text-[var(--ui-text-2)]">{msg}</span>}
          </div>
          {disabled && <span className="hint-text">Change it before you start or join a session.</span>}
        </div>
      )}
    </div>
  );
}

const Step = ({ n, children }: { n: number; children: React.ReactNode }) => (
  <div className="flex flex-row gap-2.5">
    <span className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--ui-accent)] text-[11px] font-semibold text-white">{n}</span>
    <div className="flex min-w-0 grow flex-col gap-2">{children}</div>
  </div>
);

export default function CollabPanel({ collab, diagramName, onGoTo }: Props) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'idle' | 'join'>('idle');
  const [invite, setInvite] = useState<string>();
  const [answerIn, setAnswerIn] = useState('');
  const [inviteIn, setInviteIn] = useState('');
  const [answerOut, setAnswerOut] = useState<string>();
  const [busy, setBusy] = useState(false);
  const st = collab.state;
  const others = st.participants.filter(p => p.id !== st.self.id);

  const run = async <T,>(f: () => Promise<T>) => { setBusy(true); try { return await f(); } finally { setBusy(false); } };
  const newInvite = async () => { setAnswerIn(''); setInvite(await run(collab.createInvite)); };
  const connect = async () => { if (await run(() => collab.acceptAnswer(answerIn))) { setInvite(undefined); setAnswerIn(''); } };
  const join = async () => { setAnswerOut(await run(() => collab.join(inviteIn))); };
  const leave = () => { collab.leave(); setMode('idle'); setInvite(undefined); setAnswerOut(undefined); setInviteIn(''); setAnswerIn(''); };

  const dot = st.live ? 'var(--ui-success)' : st.role ? 'var(--ui-warning)' : undefined;

  return (
    <div className="relative">
      <button type="button" className="btn btn-ghost" aria-expanded={open} onClick={() => setOpen(o => !o)}
        title={st.live ? `Co-working with ${others.map(o => o.name).join(', ') || '…'}` : 'Co-work: edit this project together with others'}>
        <span className="relative">
          <UsersIcon />
          {dot && <span className="absolute -right-0.5 -top-0.5 h-[7px] w-[7px] rounded-full border border-[var(--ui-surface)]" style={{ background: dot }} />}
        </span>
        {st.live && others.length > 0 ? <span className="text-[12px] font-semibold">{others.length + 1}</span> : <span className="hidden xl:inline">Co-work</span>}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
          <div className="popover absolute right-0 top-[calc(100%+6px)] z-30 flex w-[25rem] max-w-[calc(100vw-1rem)] flex-col !p-0" role="dialog" aria-label="Co-work"
            onKeyDown={e => e.stopPropagation()}>
            <div className="flex flex-row items-center justify-between border-b border-[var(--ui-border)] py-2 pl-3 pr-2">
              <span className="text-[13px] font-semibold text-[var(--ui-text)]">Co-work {st.role === 'host' ? '· you are the host' : st.role === 'guest' ? '· guest' : ''}</span>
              <button type="button" className="icon-btn" title="Close" onClick={() => setOpen(false)}><CloseIcon size={14} /></button>
            </div>

            <div className="flex max-h-[calc(100vh-7rem)] flex-col gap-3 overflow-y-auto p-3 text-[12.5px] text-[var(--ui-text-2)]">
              {/* who am I */}
              <div className="flex flex-row items-center gap-2">
                <input className="input !h-8 grow" value={st.self.name} maxLength={40} aria-label="Your name" disabled={!!st.role}
                  onChange={e => collab.setName(e.currentTarget.value)} placeholder="Your name" />
                <div className="flex flex-row gap-1" role="radiogroup" aria-label="Your color">
                  {COLLAB_COLORS.map(c => (
                    <button key={c} type="button" role="radio" aria-checked={st.self.color === c} disabled={!!st.role} onClick={() => collab.setColor(c)}
                      className="h-4 w-4 rounded-full disabled:opacity-40" style={{ background: c, outline: st.self.color === c ? '2px solid var(--ui-text)' : 'none', outlineOffset: 1 }} />
                  ))}
                </div>
              </div>

              {st.error && <div className="rounded-md border border-[color-mix(in_srgb,var(--ui-danger)_40%,transparent)] bg-[color-mix(in_srgb,var(--ui-danger)_10%,transparent)] px-2.5 py-2 text-[var(--ui-text)]">{st.error}</div>}
              {st.notice && <div className="rounded-md bg-[var(--ui-surface-2)] px-2.5 py-2 text-[var(--ui-text)]">{st.notice}</div>}

              {/* participants */}
              {st.role && st.participants.length > 0 && (
                <div className="flex flex-col gap-1">
                  <div className="section-title">In this session</div>
                  {st.participants.map(p => {
                    const page = p.id === st.self.id ? undefined : collab.pageOf(p.id);
                    const name = page ? diagramName(page) : undefined;
                    return (
                      <div key={p.id} className="flex flex-row items-center gap-2 py-0.5">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
                        <span className="text-[var(--ui-text)]">{p.name}{p.id === st.self.id ? ' (you)' : ''}</span>
                        {name && <button type="button" className="doc-link ml-auto truncate text-[12px]" title="Open this diagram" onClick={() => onGoTo(page!)}>on {name}</button>}
                        {p.id !== st.self.id && st.live && (
                          <button type="button" className={`btn !h-6 shrink-0 !px-2 text-[11.5px] ${collab.following === p.id ? 'btn-primary' : 'btn-secondary'} ${name ? '' : 'ml-auto'}`}
                            title={collab.following === p.id ? 'Stop following' : `See what ${p.name} sees`} onClick={() => collab.follow(collab.following === p.id ? undefined : p.id)}>
                            {collab.following === p.id ? 'Following' : 'Follow'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {st.live && (
                <button type="button" className={`btn ${collab.presenting ? 'btn-primary' : 'btn-secondary'} justify-center`} onClick={() => collab.present(!collab.presenting)}
                  title="Everybody else follows your view: your diagram, scroll position and zoom">
                  {collab.presenting ? 'Stop presenting' : 'Present – the others follow my view'}
                </button>
              )}

              {/* not in a session */}
              {!st.role && mode === 'idle' && (
                <>
                  <p className="leading-relaxed">Edit this project together, live: everybody sees the changes and the mouse pointers of the others. Browsers connect directly (WebRTC, no camera or microphone).</p>
                  <div className="flex flex-row gap-2">
                    <button type="button" className="btn btn-primary grow justify-center" disabled={busy} onClick={() => void newInvite()}>Invite someone</button>
                    <button type="button" className="btn btn-secondary grow justify-center" onClick={() => setMode('join')}>Join a session</button>
                  </div>
                </>
              )}

              {/* host: invite flow */}
              {st.role === 'host' && (
                invite ? (
                  <div className="flex flex-col gap-3">
                    <Step n={1}><CodeBox code={invite} label="Send this invite code to your guest (e.g. in a chat)" /></Step>
                    <Step n={2}>
                      <span className="text-[12px] font-medium text-[var(--ui-text)]">Paste the answer code your guest sends back</span>
                      <textarea className="input !h-16 font-mono !text-[10.5px]" value={answerIn} onChange={e => setAnswerIn(e.currentTarget.value)} placeholder="EGX1.…" />
                      <div className="flex flex-row gap-2">
                        <button type="button" className="btn btn-primary" disabled={busy || !answerIn.trim()} onClick={() => void connect()}>Connect</button>
                        <button type="button" className="btn btn-ghost" onClick={() => setInvite(undefined)}>Cancel</button>
                      </div>
                    </Step>
                  </div>
                ) : (
                  <div className="flex flex-row gap-2">
                    <button type="button" className="btn btn-secondary grow justify-center" disabled={busy} onClick={() => void newInvite()}>{busy ? 'Preparing…' : 'Invite another person'}</button>
                    <button type="button" className="btn btn-ghost" onClick={leave}>End session</button>
                  </div>
                )
              )}
              {st.role === 'host' && busy && !invite && <p className="hint-text">Finding your network address (STUN)…</p>}

              {/* guest: join flow */}
              {!st.role && mode === 'join' && (
                <Step n={1}>
                  <span className="text-[12px] font-medium text-[var(--ui-text)]">Paste the invite code of the host</span>
                  <textarea className="input !h-16 font-mono !text-[10.5px]" value={inviteIn} onChange={e => setInviteIn(e.currentTarget.value)} placeholder="EGX1.…" autoFocus />
                  <p className="hint-text">Joining replaces the project open here with the host&apos;s – save it first if you need it.</p>
                  <div className="flex flex-row gap-2">
                    <button type="button" className="btn btn-primary" disabled={busy || !inviteIn.trim()} onClick={() => void join()}>{busy ? 'Preparing…' : 'Join'}</button>
                    <button type="button" className="btn btn-ghost" onClick={() => setMode('idle')}>Back</button>
                  </div>
                </Step>
              )}
              {st.role === 'guest' && !st.live && answerOut && !st.notice && (
                <Step n={2}>
                  <CodeBox code={answerOut} label="Send this answer code back to the host" />
                  <p className="hint-text">Waiting for the host to connect…</p>
                </Step>
              )}
              {st.role === 'guest' && (
                <button type="button" className="btn btn-ghost self-start" onClick={leave}>{st.live ? 'Leave session' : 'Cancel'}</button>
              )}

              <NetworkSettings disabled={!!st.role} />

              <p className="hint-text border-t border-[var(--ui-border)] pt-2">
                The diagrams go directly from browser to browser, encrypted. Google&apos;s STUN servers only help the browsers find each other (they see your IP address).
                Very strict networks (some company or mobile networks) can block direct connections.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
