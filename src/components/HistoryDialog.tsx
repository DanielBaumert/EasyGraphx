import { useEffect, useState } from 'react';
import { deleteVersion, listVersions, renameVersion, type VersionMeta } from '../api/Versions';
import { CloseIcon, PencilIcon, TrashIcon } from './basic/Icons';

type Props = {
  onSave: (name: string) => Promise<boolean>;
  onCompare: (v: VersionMeta) => void;
  onRestore: (v: VersionMeta) => void;
  onClose: () => void;
};

function ago(t: number): string {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function HistoryDialog(p: Props) {
  const [versions, setVersions] = useState(listVersions);
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string }>();
  const [msg, setMsg] = useState<string>();
  const reload = () => setVersions(listVersions());
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') p.onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [p]);

  const save = async () => {
    const ok = await p.onSave(name || `Version ${versions.filter(v => !v.auto).length + 1}`);
    setMsg(ok ? undefined : 'The browser storage is full: delete older versions.');
    setName('');
    reload();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={e => { if (e.target === e.currentTarget) p.onClose(); }}
      onKeyDown={e => { e.stopPropagation(); if (e.key === 'Escape') p.onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Version history" className="popover flex max-h-[min(40rem,calc(100vh-2rem))] w-[min(36rem,calc(100vw-2rem))] flex-col !p-0">
        <div className="flex flex-row items-center justify-between border-b border-[var(--ui-border)] py-2.5 pl-4 pr-2">
          <div>
            <div className="text-[14px] font-semibold text-[var(--ui-text)]">Version history</div>
            <div className="hint-text">Saved states of this project, kept in this browser.</div>
          </div>
          <button type="button" className="icon-btn" title="Close (Esc)" onClick={p.onClose}><CloseIcon /></button>
        </div>
        <div className="flex flex-row gap-2 border-b border-[var(--ui-border)] px-4 py-3">
          <input className="input !h-8 grow" placeholder="Name of the version, e.g. “before refactoring”" value={name} maxLength={80} autoFocus
            aria-label="Name of the new version" onChange={e => setName(e.currentTarget.value)} onKeyDown={e => { if (e.key === 'Enter') void save(); }} />
          <button type="button" className="btn btn-primary" onClick={() => void save()}>Save version</button>
        </div>
        {msg && <div className="border-b border-[var(--ui-border)] px-4 py-2 text-[12.5px] text-[var(--ui-danger)]">{msg}</div>}
        <div className="min-h-0 grow overflow-y-auto p-2">
          {versions.length === 0 && <p className="hint-text px-2 py-4">No versions yet. Save one now – automatic versions are added every 10 minutes while you work and before a file is opened or a version restored.</p>}
          {versions.map(v => (
            <div key={v.id} className="flex flex-row items-center gap-3 rounded-md px-2 py-2 hover:bg-[var(--ui-hover)]">
              <div className="min-w-0 grow">
                {editing?.id === v.id ? (
                  <input className="input !h-7" autoFocus value={editing.name} aria-label="Rename the version"
                    onChange={e => setEditing({ ...editing, name: e.currentTarget.value })}
                    onBlur={() => { renameVersion(v.id, editing.name); setEditing(undefined); reload(); }}
                    onKeyDown={e => { if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur(); if (e.key === 'Escape') { e.stopPropagation(); setEditing(undefined); } }} />
                ) : (
                  <div className="truncate text-[13px] font-medium text-[var(--ui-text)]">
                    {v.name}{v.auto && <span className="ml-1.5 rounded bg-[var(--ui-surface-2)] px-1.5 py-px text-[10.5px] font-normal text-[var(--ui-muted)]">auto</span>}
                  </div>
                )}
                <div className="text-[12px] text-[var(--ui-muted)]" title={new Date(v.at).toLocaleString()}>
                  {ago(v.at)} · {v.diagrams} diagram{v.diagrams === 1 ? '' : 's'}, {v.elements} element{v.elements === 1 ? '' : 's'}
                </div>
              </div>
              <button type="button" className="btn btn-secondary !h-7 shrink-0 !px-2.5 text-[12px]" onClick={() => p.onCompare(v)}>Compare</button>
              <button type="button" className="btn btn-secondary !h-7 shrink-0 !px-2.5 text-[12px]" onClick={() => p.onRestore(v)}>Restore</button>
              <button type="button" className="icon-btn shrink-0" title="Rename" onClick={() => setEditing({ id: v.id, name: v.name })}><PencilIcon size={14} /></button>
              <button type="button" className="icon-btn shrink-0" title="Delete" onClick={() => { deleteVersion(v.id); reload(); }}><TrashIcon size={14} /></button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
