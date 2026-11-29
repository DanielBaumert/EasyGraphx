import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CopyIcon, PencilIcon, PlusIcon, SidebarIcon, TrashIcon } from './basic/Icons';
import { DIAGRAM_KINDS, diagramMeta, type DiagramKind, type PaletteItem } from '../api/Diagrams';
import PaletteIcon from './PaletteIcon';

export type DiagramEntry = { id: string; name: string; kind: DiagramKind; count: number };

/** A representative element as the icon of each diagram type. */
const KIND_ICON: Record<DiagramKind, PaletteItem> = {
  class: { node: 'class', kind: 'class' }, package: { node: 'package' }, object: { node: 'element', kind: 'object' },
  component: { node: 'element', kind: 'component' }, deployment: { node: 'element', kind: 'node' },
  compositeStructure: { node: 'element', kind: 'part' }, profile: { node: 'element', kind: 'stereotype' },
  useCase: { node: 'element', kind: 'useCase' }, activity: { node: 'element', kind: 'action' }, stateMachine: { node: 'element', kind: 'state' },
  sequence: { node: 'element', kind: 'lifeline' }, communication: { node: 'element', kind: 'object' },
  timing: { node: 'element', kind: 'timingLifeline' }, interactionOverview: { node: 'element', kind: 'interactionUse' },
  flowchart: { node: 'element', kind: 'branch' }, structogram: { node: 'element', kind: 'structogram' }, er: { node: 'element', kind: 'entity' },
};

export const DiagramKindIcon = ({ kind, size = 15 }: { kind: DiagramKind; size?: number }) => <PaletteIcon item={KIND_ICON[kind]} size={size} />;

/** Menu with the 14 diagram types, grouped like the UML specification. */
const EDGE = 8;

/**
 * Menu with the 14 diagram types. `anchor` is the preferred top-left corner (default: centred under the
 * toolbar); after measuring, the menu is moved so it stays completely on screen, scrolling if it is taller.
 */
export function NewDiagramMenu({ onPick, onClose, anchor }: { onPick: (kind: DiagramKind) => void; onClose: () => void; anchor?: { left: number; top: number } }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>();
  useLayoutEffect(() => {
    const place = () => {
      const el = ref.current;
      if (!el) return;
      const w = el.offsetWidth;
      const h = Math.min(el.scrollHeight, window.innerHeight - 2 * EDGE);
      const want = anchor ?? { left: (window.innerWidth - w) / 2, top: 64 };
      setPos({
        left: Math.max(EDGE, Math.min(want.left, window.innerWidth - w - EDGE)),
        top: Math.max(EDGE, Math.min(want.top, window.innerHeight - h - EDGE)),
      });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [anchor]);
  useEffect(() => { ref.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus(); }, []);
  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div ref={ref} className="popover fixed z-50 flex w-72 flex-col overflow-y-auto overscroll-contain" role="menu"
        style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, maxHeight: `calc(100vh - ${2 * EDGE}px)`, visibility: pos ? 'visible' : 'hidden' }}
        onKeyDown={e => { if (e.key === 'Escape') onClose(); }}>
        {(['Structure', 'Behavior', 'Interaction', 'Programming'] as const).map((group, gi) => (
          <div key={group}>
            {gi > 0 && <div className="menu-sep" />}
            <div className="menu-heading">{group === 'Programming' ? 'Programming & data · not UML' : group}</div>
            {DIAGRAM_KINDS.filter(d => d.group === group).map(d => (
              <button key={d.kind} type="button" role="menuitem" className="menu-item !h-auto items-start py-1.5" title={d.description}
                onClick={() => { onPick(d.kind); onClose(); }}>
                <span className="mt-0.5 text-[var(--ui-muted)]"><DiagramKindIcon kind={d.kind} /></span>
                <span className="flex min-w-0 flex-col">
                  <span>{d.label}</span>
                  <span className="whitespace-normal text-[11.5px] leading-snug text-[var(--ui-muted)]">{d.description}</span>
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

type Props = {
  diagrams: DiagramEntry[];
  activeId: string;
  collapsed: boolean;
  onToggle: () => void;
  onSelect: (id: string) => void;
  onAdd: (kind: DiagramKind) => void;
  onRename: (id: string, name: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
};

function RenameInput({ initial, onDone }: { initial: string; onDone: (name?: string) => void }) {
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.select(); }, []);
  return (
    <input ref={ref} className="input !h-7 !px-1.5" value={value} aria-label="Diagram name" maxLength={200}
      onChange={e => setValue(e.currentTarget.value)}
      onBlur={() => onDone(value)}
      onKeyDown={e => {
        e.stopPropagation();
        if (e.key === 'Enter') onDone(value);
        else if (e.key === 'Escape') onDone(undefined);
      }} />
  );
}

/** Left sidebar: the diagrams of the project. Click to open, double-click or F2 to rename. */
export default function DiagramSidebar(p: Props) {
  const [renaming, setRenaming] = useState<string>();
  const [picker, setPicker] = useState<{ left: number; top: number }>();
  const openPicker = (e: React.MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    setPicker({ left: r.left, top: r.bottom + 4 });
  };
  const pickerMenu = picker && (
    <NewDiagramMenu anchor={picker} onPick={p.onAdd} onClose={() => setPicker(undefined)} />
  );

  if (p.collapsed) {
    return (
      <nav aria-label="Diagrams" className="flex w-11 shrink-0 flex-col items-center gap-1 border-r border-[var(--ui-border)] bg-[var(--ui-surface)] py-2">
        <button type="button" className="icon-btn" title="Show diagrams" onClick={p.onToggle}><SidebarIcon /></button>
        <button type="button" className="icon-btn" title="New diagram" onClick={openPicker}><PlusIcon /></button>
        <div className="my-1 h-px w-5 bg-[var(--ui-border)]" />
        {p.diagrams.map(d => (
          <button key={d.id} type="button" title={`${d.name} · ${diagramMeta(d.kind).label}`} aria-current={d.id === p.activeId ? 'page' : undefined}
            className={`side-rail-item inline-flex items-center justify-center ${d.id === p.activeId ? 'is-active' : ''}`} onClick={() => p.onSelect(d.id)}>
            <DiagramKindIcon kind={d.kind} />
          </button>
        ))}
        {pickerMenu}
      </nav>
    );
  }

  return (
    <nav aria-label="Diagrams" className="flex w-56 shrink-0 flex-col border-r border-[var(--ui-border)] bg-[var(--ui-surface)]">
      <div className="flex h-11 shrink-0 flex-row items-center gap-1 pl-4 pr-2">
        <span className="section-title grow">Diagrams <span className="font-normal tracking-normal">{p.diagrams.length}</span></span>
        <button type="button" className="icon-btn" title="New diagram" onClick={openPicker}><PlusIcon /></button>
        <button type="button" className="icon-btn" title="Hide sidebar" onClick={p.onToggle}><SidebarIcon /></button>
      </div>
      <ul className="flex min-h-0 grow flex-col gap-px overflow-y-auto px-2 pb-2">
        {p.diagrams.map(d => {
          const active = d.id === p.activeId;
          return (
            <li key={d.id} className={`side-item group ${active ? 'is-active' : ''}`}>
              {renaming === d.id ? (
                <div className="flex w-full flex-row items-center gap-2 px-1.5">
                  <span className="shrink-0 text-[var(--ui-muted)]"><DiagramKindIcon kind={d.kind} /></span>
                  <RenameInput initial={d.name} onDone={name => {
                    setRenaming(undefined);
                    if (name !== undefined && name.trim() && name.trim() !== d.name) p.onRename(d.id, name.trim());
                  }} />
                </div>
              ) : (
                <>
                  <button type="button" className="side-item-main" aria-current={active ? 'page' : undefined}
                    title={`${d.name} · ${diagramMeta(d.kind).label} · ${d.count} element${d.count === 1 ? '' : 's'}`}
                    onClick={() => p.onSelect(d.id)}
                    onDoubleClick={() => setRenaming(d.id)}
                    onKeyDown={e => { if (e.key === 'F2') { e.preventDefault(); setRenaming(d.id); } }}>
                    <span className="shrink-0 text-[var(--ui-muted)]"><DiagramKindIcon kind={d.kind} /></span>
                    <span className="min-w-0 grow truncate">{d.name}</span>
                    <span className="side-item-count">{d.count}</span>
                  </button>
                  <span className="side-item-actions">
                    <button type="button" className="icon-btn !h-6 !w-6" title="Rename (F2)" onClick={() => setRenaming(d.id)}><PencilIcon size={13} /></button>
                    <button type="button" className="icon-btn !h-6 !w-6" title="Duplicate" onClick={() => p.onDuplicate(d.id)}><CopyIcon size={13} /></button>
                    <button type="button" className="icon-btn danger !h-6 !w-6" title={p.diagrams.length < 2 ? 'Delete (replaced by an empty diagram)' : 'Delete'}
                      onClick={() => p.onDelete(d.id)}><TrashIcon size={13} /></button>
                  </span>
                </>
              )}
            </li>
          );
        })}
      </ul>
      <button type="button" className="mx-2 mb-2 flex h-8 shrink-0 flex-row items-center gap-2 rounded-md border border-dashed border-[var(--ui-border-strong)] px-2.5 text-[13px] text-[var(--ui-text-2)] cursor-pointer hover:border-[var(--ui-muted)] hover:text-[var(--ui-text)]"
        onClick={openPicker}>
        <PlusIcon size={14} />New diagram
      </button>
      {pickerMenu}
    </nav>
  );
}
