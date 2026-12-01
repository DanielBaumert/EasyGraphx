import { useEffect, useRef, useState } from 'react';
import { renameType, searchProject, type SearchHit } from '../api/Refactor';
import type { Project } from '../api/Storage';
import { DiagramKindIcon } from './DiagramSidebar';
import { CloseIcon, PencilIcon } from './basic/Icons';

type Props = {
  project: () => Project;
  onGo: (hit: SearchHit) => void;
  /** Applies a renamed project (the diagrams in `changed` were changed). */
  onApply: (project: Project, changed: string[]) => void;
  onClose: () => void;
};

export default function SearchDialog(p: Props) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [rename, setRename] = useState<{ from: string; to: string }>();
  const [done, setDone] = useState<string>();
  const listRef = useRef<HTMLDivElement>(null);
  const hits = searchProject(p.project(), query);

  useEffect(() => setActive(0), [query]);
  useEffect(() => { listRef.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }); }, [active]);

  const doRename = () => {
    if (!rename) return;
    const r = renameType(p.project(), rename.from, rename.to);
    if (r.count === 0) { setDone('Nothing to rename.'); return; }
    p.onApply(r.project, r.changed);
    setDone(`Renamed “${rename.from}” to “${rename.to}”: ${r.count} place${r.count === 1 ? '' : 's'} in ${r.changed.length} diagram${r.changed.length === 1 ? '' : 's'}.`);
    setQuery(rename.to.trim());
    setRename(undefined);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 p-4 pt-[12vh]" onMouseDown={e => { if (e.target === e.currentTarget) p.onClose(); }}
      onKeyDown={e => { e.stopPropagation(); if (e.key === 'Escape') { if (rename) setRename(undefined); else p.onClose(); } }}>
      <div role="dialog" aria-modal="true" aria-label="Search" className="popover flex max-h-[70vh] w-[min(40rem,calc(100vw-2rem))] flex-col !p-0">
        <div className="flex flex-row items-center gap-2 border-b border-[var(--ui-border)] px-3 py-2">
          <input className="input !h-9 grow !text-[14px]" autoFocus placeholder="Search all diagrams: classes, attributes, operations, messages, notes…" value={query}
            aria-label="Search all diagrams"
            onChange={e => { setQuery(e.currentTarget.value); setDone(undefined); }}
            onKeyDown={e => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(hits.length - 1, a + 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)); }
              else if (e.key === 'Enter' && hits[active]) p.onGo(hits[active]);
            }} />
          <button type="button" className="icon-btn" title="Close (Esc)" onClick={p.onClose}><CloseIcon /></button>
        </div>

        {rename && (
          <div className="flex flex-col gap-2 border-b border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-3 py-2.5 text-[12.5px] text-[var(--ui-text-2)]">
            <span>Rename the class <strong className="text-[var(--ui-text)]">{rename.from}</strong> in all diagrams – also where it is used as a type (attributes, parameters, lifelines, objects, …):</span>
            <div className="flex flex-row gap-2">
              <input className="input !h-8 grow" autoFocus value={rename.to} aria-label="New name"
                onChange={e => setRename({ ...rename, to: e.currentTarget.value })}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); doRename(); } }} />
              <button type="button" className="btn btn-primary" disabled={!rename.to.trim() || rename.to.trim() === rename.from} onClick={doRename}>Rename everywhere</button>
              <button type="button" className="btn btn-ghost" onClick={() => setRename(undefined)}>Cancel</button>
            </div>
          </div>
        )}
        {done && <div className="border-b border-[var(--ui-border)] px-3 py-2 text-[12.5px] text-[var(--ui-text)]">{done}</div>}

        <div ref={listRef} className="min-h-0 grow overflow-y-auto p-1" role="listbox" aria-label="Results">
          {query.trim() && hits.length === 0 && <p className="hint-text px-3 py-4">Nothing found.</p>}
          {!query.trim() && <p className="hint-text px-3 py-4">Type to search. ↑ ↓ to choose, Enter to go there. Classes can be renamed everywhere.</p>}
          {hits.map((h, i) => (
            <div key={`${h.page.id}-${h.nodeId ?? h.edgeId}-${i}`} role="option" aria-selected={i === active}
              className={`flex cursor-pointer flex-row items-center gap-2.5 rounded-md px-2.5 py-1.5 ${i === active ? 'bg-[var(--ui-accent-soft)]' : 'hover:bg-[var(--ui-hover)]'}`}
              onMouseEnter={() => setActive(i)} onClick={() => p.onGo(h)}>
              <span className="shrink-0 text-[var(--ui-muted)]"><DiagramKindIcon kind={h.page.kind} /></span>
              <span className="min-w-0 grow truncate">
                <span className="font-medium text-[var(--ui-text)]">{h.text}</span>
                <span className="text-[12px] text-[var(--ui-muted)]"> – {h.where} · {h.page.name}</span>
              </span>
              {h.typeName && (
                <button type="button" className="btn btn-ghost shrink-0 !h-7 !px-2 text-[12px]" title="Rename this class in all diagrams"
                  onClick={e => { e.stopPropagation(); setDone(undefined); setRename({ from: h.typeName!, to: h.typeName! }); }}>
                  <PencilIcon size={13} />Rename everywhere
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
