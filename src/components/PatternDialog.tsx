import { useEffect, useState } from 'react';
import { PATTERNS, PATTERN_CATEGORIES, type Pattern } from '../api/Patterns';
import { CloseIcon } from './basic/Icons';
import PatternPreview from './PatternPreview';

type Props = {
  /** False in an OOA model: patterns are a design topic. */
  canInsert: boolean;
  onInsert: (p: Pattern) => void;
  /** Opens the documentation page of a pattern. */
  onDocs?: (id: string) => void;
  onClose: () => void;
};

export default function PatternDialog({ canInsert, onInsert, onClose, onDocs }: Props) {
  const [id, setId] = useState(PATTERNS[0].id);
  const p = PATTERNS.find(x => x.id === id) ?? PATTERNS[0];
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const classes = p.elements.filter(e => e.note === undefined);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}
      onKeyDown={e => { e.stopPropagation(); if (e.key === 'Escape') onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Design patterns" className="popover flex h-[min(38rem,calc(100vh-2rem))] w-[min(56rem,calc(100vw-2rem))] flex-row overflow-hidden !p-0">
        <nav className="flex w-56 shrink-0 flex-col overflow-y-auto border-r border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-2 pb-3 pt-3" aria-label="Patterns">
          <div className="px-2 pb-1 text-[14px] font-semibold text-[var(--ui-text)]">Design patterns</div>
          {PATTERN_CATEGORIES.map(cat => (
            <div key={cat} className="pt-2">
              <div className="menu-heading">{cat}</div>
              {PATTERNS.filter(x => x.category === cat).map(x => (
                <button key={x.id} type="button" aria-current={x.id === p.id ? 'true' : undefined} onClick={() => setId(x.id)}
                  className={`menu-item !h-8 w-full ${x.id === p.id ? '!bg-[var(--ui-accent-soft)] font-medium !text-[var(--ui-text)]' : ''}`}>{x.name}</button>
              ))}
            </div>
          ))}
        </nav>
        <div className="flex min-w-0 grow flex-col">
          <header className="flex flex-row items-start gap-3 border-b border-[var(--ui-border)] py-4 pl-6 pr-3">
            <div className="min-w-0 grow">
              <div className="flex flex-row items-center gap-2">
                <h2 className="text-[19px] font-semibold text-[var(--ui-text)]">{p.name}</h2>
                <span className="rounded-full bg-[var(--ui-surface-2)] px-2 py-0.5 text-[11px] font-medium text-[var(--ui-muted)]">{p.category}</span>
              </div>
              <p className="mt-1 text-[13.5px] leading-relaxed text-[var(--ui-text-2)]">{p.intent}</p>
            </div>
            <button type="button" className="icon-btn shrink-0" title="Close (Esc)" onClick={onClose}><CloseIcon /></button>
          </header>
          <div className="flex min-h-0 grow flex-col gap-4 overflow-y-auto px-6 py-4 text-[13px] text-[var(--ui-text-2)]">
            <div className="flex justify-center rounded-lg border border-[var(--ui-border)] bg-[var(--ui-canvas)] p-3"><PatternPreview p={p} /></div>
            <p><span className="font-semibold text-[var(--ui-text)]">Use it for: </span>{p.use}</p>
            <p><span className="font-semibold text-[var(--ui-text)]">Participants: </span>{classes.map(c => c.name).join(', ')}</p>
            {onDocs && <button type="button" className="doc-link self-start" onClick={() => onDocs(p.id)}>Read more: problem, solution, roles, pros and cons, code example →</button>}
          </div>
          <footer className="flex flex-row items-center gap-3 border-t border-[var(--ui-border)] px-6 py-3">
            <span className="hint-text grow">
              {canInsert ? 'The classes are inserted in the middle of the view; rename them to your domain (e.g. Strategy → PaymentMethod).' : 'Patterns are a design topic: switch the class diagram to OOD to insert one.'}
            </span>
            <button type="button" className="btn btn-primary" disabled={!canInsert} onClick={() => onInsert(p)}>Insert {p.name}</button>
          </footer>
        </div>
      </div>
    </div>
  );
}
