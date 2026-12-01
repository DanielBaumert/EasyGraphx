import { useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { canInstall, install, onInstallChange } from '../api/Pwa';
import { relationshipMeta, type ClassLevel, type UMLRelationshipKind } from '../api/Uml';
import { paletteKey, paletteLabel, type PaletteItem } from '../api/Diagrams';
import PaletteIcon from './PaletteIcon';
import type { Issue } from '../api/Validation';
import McpPanel, { type McpState } from './McpPanel';
import {
  AlertCircle, AlertTriangle, CheckCircle, ChevronDown, ClassGlyph, CloseIcon, ConnectIcon, FitIcon, LayoutIcon, MoonIcon,
  CodeIcon, HelpIcon, RedoIcon, SunIcon, UndoIcon,
} from './basic/Icons';

type ToolbarProps = {
  connectionKind: UMLRelationshipKind;
  setConnectionKind: (k: UMLRelationshipKind) => void;
  palette: PaletteItem[];
  relationshipKinds: UMLRelationshipKind[];
  onAdd: (item: PaletteItem) => void;
  onLayout: () => void;
  onFit: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onNew: () => void;
  onNewProject: () => void;
  onDemo: () => void;
  onImport: () => void;
  onExportJson: () => void;
  onExportPng: () => void;
  onExportSvg: () => void;
  onExportStarUml: () => void;
  onExportPdf: () => void;
  onExportPdfAll: () => void;
  /** Opens the generated code (undefined: the diagram type generates none). */
  onCode?: () => void;
  codeLabel: string;
  /** Class diagrams: analysis (OOA) or design (OOD); undefined for other diagram types. */
  classLevel?: ClassLevel;
  onClassLevel: (level: ClassLevel) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  issues: Issue[];
  onIssueClick: (issue: Issue) => void;
  mcp: McpState;
  /** Co-work panel (WebRTC). */
  collab?: ReactNode;
  /** Opens the version history. */
  onHistory: () => void;
  /** Opens the search over all diagrams. */
  onSearch: () => void;
  /** Class diagrams: opens the design pattern library. */
  onPattern?: () => void;
  /** Opens the documentation. */
  onHelp: () => void;
};

const Divider = () => <div className="mx-1.5 h-5 w-px shrink-0 bg-[var(--ui-border)]" />;

function Menu({ label, children }: { label: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" className="btn btn-ghost" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-haspopup="menu">
        {label}<ChevronDown size={13} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
          <div className="popover absolute left-0 top-[calc(100%+6px)] z-30 flex min-w-60 flex-col" role="menu">
            {children(() => setOpen(false))}
          </div>
        </>
      )}
    </div>
  );
}

function MenuItem({ onClick, children, hint }: { onClick: () => void; children: ReactNode; hint?: string }) {
  return (
    <button type="button" role="menuitem" className="menu-item" onClick={onClick}>
      {children}{hint && <span className="hint">{hint}</span>}
    </button>
  );
}

/** The palette buttons; notes and packages are separated from the diagram's own elements by a divider. */
function paletteButtons(items: PaletteItem[], labels: boolean, onAdd?: (item: PaletteItem) => void) {
  return items.map((item, i) => {
    const label = paletteLabel(item);
    const other = item.node === 'note' || item.node === 'package';
    const prevOther = i > 0 && (items[i - 1].node === 'note' || items[i - 1].node === 'package');
    return (
      <div key={paletteKey(item)} className="flex shrink-0 flex-row items-center">
        {i > 0 && other && !prevOther && <Divider />}
        <button type="button" className="btn btn-ghost !px-2" title={`Add ${label.toLowerCase()}`} tabIndex={onAdd ? undefined : -1}
          onClick={onAdd ? () => onAdd(item) : undefined}>
          <PaletteIcon item={item} />
          {labels ? <span>{label}</span> : <span className="sr-only">{label}</span>}
        </button>
      </div>
    );
  });
}

const MORE_WIDTH = 40;

/**
 * The element palette fills the free space of the toolbar: with labels when everything fits, otherwise icons
 * only, and what still does not fit goes into a "more" menu (instead of being cut off). `tail` (the relationship
 * picker) follows the palette.
 */
function Palette({ items, onAdd, tail }: { items: PaletteItem[]; onAdd: (item: PaletteItem) => void; tail: ReactNode }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const tailRef = useRef<HTMLDivElement>(null);
  const labeledRef = useRef<HTMLDivElement>(null);
  const iconsRef = useRef<HTMLDivElement>(null);
  /** Invisible copy of the picker: its natural width, even while the visible one is squeezed. */
  const tailCopyRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState({ labels: false, count: items.length });
  const [more, setMore] = useState(false);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => {
      const avail = box.clientWidth - (tailCopyRef.current?.offsetWidth ?? tailRef.current?.offsetWidth ?? 0);
      const ends = (row: HTMLDivElement | null) => [...(row?.children ?? [])].map(c => (c as HTMLElement).offsetLeft + (c as HTMLElement).offsetWidth);
      const labeled = ends(labeledRef.current);
      const icons = ends(iconsRef.current);
      const next = labeled.length && labeled[labeled.length - 1] <= avail ? { labels: true, count: items.length }
        : icons.length && icons[icons.length - 1] <= avail ? { labels: false, count: items.length }
          : { labels: false, count: Math.max(0, icons.findIndex(end => end > avail - MORE_WIDTH)) };
      setLayout(l => (l.labels === next.labels && l.count === next.count ? l : next));
    };
    measure();
    // Measure in the next frame: changing the layout inside the observer callback would trigger it again at once.
    let frame = 0;
    const ro = new ResizeObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); });
    ro.observe(box);
    return () => { ro.disconnect(); cancelAnimationFrame(frame); };
  }, [items]);

  const hidden = items.slice(layout.count);
  return (
    <div ref={boxRef} className="relative flex min-w-0 grow flex-row items-center">
      {/* Invisible copies to measure both variants. */}
      <div aria-hidden="true" className="pointer-events-none invisible absolute left-0 top-0 h-0 w-0 overflow-hidden">
        <div ref={labeledRef} className="flex w-max flex-row items-center gap-0.5 whitespace-nowrap">{items.length <= 8 && paletteButtons(items, true)}</div>
        <div ref={iconsRef} className="flex w-max flex-row items-center gap-0.5 whitespace-nowrap">{paletteButtons(items, false)}</div>
        <div ref={tailCopyRef} className="flex w-max flex-row items-center"><Divider />{tail}</div>
      </div>

      <div className="flex min-w-0 flex-row items-center gap-0.5">{paletteButtons(items.slice(0, layout.count), layout.labels, onAdd)}</div>
      {hidden.length > 0 && (
        <div className="relative shrink-0">
          <button type="button" className="btn btn-ghost !px-2" aria-haspopup="menu" aria-expanded={more} onClick={() => setMore(m => !m)}
            title={`${hidden.length} more element${hidden.length > 1 ? 's' : ''}`}>
            <span className="text-[15px] leading-none">⋯</span>
          </button>
          {more && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setMore(false)} />
              <div className="popover absolute left-0 top-[calc(100%+6px)] z-30 flex min-w-52 flex-col" role="menu">
                {hidden.map(item => (
                  <button key={paletteKey(item)} type="button" role="menuitem" className="menu-item" onClick={() => { setMore(false); onAdd(item); }}>
                    <span className="text-[var(--ui-muted)]"><PaletteIcon item={item} /></span>{paletteLabel(item)}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
      {/* The relationship picker may shrink (its text is cut) rather than overlap the buttons on the right. */}
      <div ref={tailRef} className="flex min-w-0 shrink flex-row items-center">
        <Divider />
        {tail}
      </div>
    </div>
  );
}

export default function Toolbar(p: ToolbarProps) {
  const installable = useSyncExternalStore(onInstallChange, canInstall);
  const [showIssues, setShowIssues] = useState(false);
  const errors = p.issues.filter(i => i.severity === 'error').length;
  const warnings = p.issues.length - errors;
  const status = errors
    ? { icon: <AlertCircle />, text: `${errors} error${errors > 1 ? 's' : ''}${warnings ? ` · ${warnings}` : ''}`, color: 'var(--ui-danger)' }
    : warnings
      ? { icon: <AlertTriangle />, text: `${warnings} warning${warnings > 1 ? 's' : ''}`, color: 'var(--ui-warning)' }
      : { icon: <CheckCircle />, text: 'Valid', color: 'var(--ui-success)' };

  return (
    <header className="relative z-20 flex h-12 shrink-0 flex-row items-center gap-0.5 border-b border-[var(--ui-border)] bg-[var(--ui-surface)] px-2"
      onKeyDown={e => e.stopPropagation()}>
      <div className="flex flex-row items-center gap-2 pl-1 pr-2 select-none">
        <span className="text-[var(--ui-accent)]"><ClassGlyph size={18} /></span>
        <span className="hidden text-sm font-semibold tracking-tight text-[var(--ui-text)] lg:inline">EasyGraphx</span>
      </div>

      <Menu label="File">
        {close => (
          <>
            <MenuItem onClick={() => { close(); p.onNew(); }}>New diagram</MenuItem>
            <MenuItem onClick={() => { close(); p.onDemo(); }}>New diagram from example</MenuItem>
            {p.onPattern && <MenuItem onClick={() => { close(); p.onPattern!(); }}>Insert design pattern…</MenuItem>}
            <MenuItem onClick={() => { close(); p.onNewProject(); }}>New project…</MenuItem>
            <MenuItem onClick={() => { close(); p.onSearch(); }} hint="Ctrl+F">Find and rename…</MenuItem>
            <MenuItem onClick={() => { close(); p.onHistory(); }}>Version history…</MenuItem>
            <div className="menu-sep" />
            <MenuItem onClick={() => { close(); p.onImport(); }}>Open… (JSON, StarUML .mdj)</MenuItem>
            <MenuItem onClick={() => { close(); p.onExportJson(); }} hint="Ctrl+S">Save project as JSON</MenuItem>
            <div className="menu-sep" />
            <div className="menu-heading">Export</div>
            <MenuItem onClick={() => { close(); p.onExportPng(); }}>PNG image</MenuItem>
            <MenuItem onClick={() => { close(); p.onExportSvg(); }}>SVG image</MenuItem>
            <MenuItem onClick={() => { close(); p.onExportPdf(); }} hint="A4">PDF (this diagram)</MenuItem>
            <MenuItem onClick={() => { close(); p.onExportPdfAll(); }} hint="A4">PDF (all diagrams)</MenuItem>
            <MenuItem onClick={() => { close(); p.onExportStarUml(); }} hint=".mdj">StarUML project (all diagrams)</MenuItem>
            {installable && (
              <>
                <div className="menu-sep" />
                <MenuItem onClick={() => { close(); void install(); }} hint="offline">Install as app…</MenuItem>
              </>
            )}
          </>
        )}
      </Menu>

      {p.classLevel && (
        <>
          <Divider />
          <div className="seg w-[6rem] shrink-0 md:w-[7.5rem]" role="group" aria-label="Class diagram level">
            <button type="button" className="seg-item" aria-pressed={p.classLevel === 'ooa'} onClick={() => p.onClassLevel('ooa')}
              title="OOA – object-oriented analysis: the domain (classes, attribute names, responsibilities, associations), without design details">OOA</button>
            <button type="button" className="seg-item" aria-pressed={p.classLevel === 'ood'} onClick={() => p.onClassLevel('ood')}
              title="OOD – object-oriented design: visibility, types, signatures, navigability, interfaces">OOD</button>
          </div>
        </>
      )}
      <Divider />
      {/* Narrow windows: undo / redo stay on Ctrl+Z / Ctrl+Y. */}
      <div className="hidden shrink-0 flex-row items-center md:flex">
        <button type="button" className="icon-btn !h-[30px] !w-[30px]" onClick={p.onUndo} disabled={!p.canUndo} title="Undo (Ctrl+Z)"><UndoIcon /></button>
        <button type="button" className="icon-btn !h-[30px] !w-[30px]" onClick={p.onRedo} disabled={!p.canRedo} title="Redo (Ctrl+Shift+Z)"><RedoIcon /></button>
        <Divider />
      </div>

      <Palette items={p.palette} onAdd={p.onAdd} tail={p.relationshipKinds.length > 0 && (
        <label className="flex min-w-0 shrink flex-row items-center gap-1.5 pl-1 text-[var(--ui-muted)]" title="Relationship kind for new connections">
          <span className="hidden lg:inline"><ConnectIcon /></span>
          <select value={p.connectionKind} aria-label="Relationship kind for new connections"
            onChange={e => p.setConnectionKind(e.currentTarget.value as UMLRelationshipKind)}
            className="input !h-[30px] !w-[8rem] min-w-[4.5rem] shrink !border-transparent !bg-transparent pr-7 font-medium hover:!bg-[var(--ui-hover)] lg:!w-[9.5rem] xl:!w-[11.5rem]">
            {p.relationshipKinds.map(k => <option key={k} value={k}>{relationshipMeta(k).label}</option>)}
          </select>
        </label>
      )} />

      {p.onCode && (
        <button type="button" className="btn btn-ghost" onClick={p.onCode} title={p.codeLabel === 'SQL' ? 'Generate SQL tables' : 'Generate code'}>
          <CodeIcon /><span className="hidden xl:inline">{p.codeLabel}</span>
        </button>
      )}
      <button type="button" className="btn btn-ghost" onClick={p.onLayout} title="Arrange hierarchically">
        <LayoutIcon /><span className="hidden xl:inline">Auto layout</span>
      </button>
      <button type="button" className="btn btn-ghost" onClick={p.onFit} title="Fit diagram to screen">
        <FitIcon /><span className="hidden xl:inline">Fit</span>
      </button>
      {p.collab}
      <McpPanel mcp={p.mcp} />
      <button type="button" className="icon-btn !h-[30px] !w-[30px]" onClick={p.onHelp} title="Documentation (F1)" aria-label="Documentation"><HelpIcon /></button>
      <Divider />
      <button type="button" className="icon-btn !h-[30px] !w-[30px]" onClick={p.onToggleTheme} title={p.isDark ? 'Light theme' : 'Dark theme'}>
        {p.isDark ? <SunIcon /> : <MoonIcon />}
      </button>

      <div className="relative ml-1">
        <button type="button" className="btn btn-ghost" aria-expanded={showIssues} onClick={() => setShowIssues(s => !s)} title="UML 2.5 validation">
          <span style={{ color: status.color }}>{status.icon}</span>
          <span className="hidden text-[var(--ui-text)] md:inline">{status.text}</span>
        </button>
        {showIssues && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setShowIssues(false)} />
            <div className="popover absolute right-0 top-[calc(100%+6px)] z-30 flex w-[26rem] max-w-[calc(100vw-1rem)] flex-col !p-0">
              <div className="flex flex-row items-center justify-between border-b border-[var(--ui-border)] py-2 pl-3 pr-2">
                <span className="text-[13px] font-semibold text-[var(--ui-text)]">UML 2.5 checks</span>
                <button type="button" className="icon-btn" title="Close" onClick={() => setShowIssues(false)}><CloseIcon size={14} /></button>
              </div>
              <div className="max-h-80 overflow-y-auto p-1">
                {p.issues.length === 0 && (
                  <p className="flex flex-row items-center gap-2 px-2 py-3 text-[13px] text-[var(--ui-text-2)]">
                    <span style={{ color: 'var(--ui-success)' }}><CheckCircle /></span>No problems found.
                  </p>
                )}
                {p.issues.map((issue, i) => (
                  <button type="button" key={i} onClick={() => p.onIssueClick(issue)}
                    className="menu-item !h-auto items-start !whitespace-normal py-1.5">
                    <span className="mt-px shrink-0" style={{ color: issue.severity === 'error' ? 'var(--ui-danger)' : 'var(--ui-warning)' }}>
                      {issue.severity === 'error' ? <AlertCircle size={15} /> : <AlertTriangle size={15} />}
                    </span>
                    <span className="leading-snug">{issue.message}</span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </header>
  );
}
