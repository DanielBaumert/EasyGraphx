import { useState, type ReactNode } from 'react';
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

export default function Toolbar(p: ToolbarProps) {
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
        <span className="text-sm font-semibold tracking-tight text-[var(--ui-text)]">EasyGraphx</span>
      </div>

      <Menu label="File">
        {close => (
          <>
            <MenuItem onClick={() => { close(); p.onNew(); }}>New diagram</MenuItem>
            <MenuItem onClick={() => { close(); p.onDemo(); }}>New diagram from example</MenuItem>
            <MenuItem onClick={() => { close(); p.onNewProject(); }}>New project…</MenuItem>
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
          </>
        )}
      </Menu>

      {p.classLevel && (
        <>
          <Divider />
          <div className="seg w-[7.5rem] shrink-0" role="group" aria-label="Class diagram level">
            <button type="button" className="seg-item" aria-pressed={p.classLevel === 'ooa'} onClick={() => p.onClassLevel('ooa')}
              title="OOA – object-oriented analysis: the domain (classes, attribute names, responsibilities, associations), without design details">OOA</button>
            <button type="button" className="seg-item" aria-pressed={p.classLevel === 'ood'} onClick={() => p.onClassLevel('ood')}
              title="OOD – object-oriented design: visibility, types, signatures, navigability, interfaces">OOD</button>
          </div>
        </>
      )}
      <Divider />
      <button type="button" className="icon-btn !h-[30px] !w-[30px]" onClick={p.onUndo} disabled={!p.canUndo} title="Undo (Ctrl+Z)"><UndoIcon /></button>
      <button type="button" className="icon-btn !h-[30px] !w-[30px]" onClick={p.onRedo} disabled={!p.canRedo} title="Redo (Ctrl+Shift+Z)"><RedoIcon /></button>
      <Divider />

      <div className="flex min-w-0 flex-row items-center gap-0.5 no-scrollbar overflow-x-auto">
        {p.palette.map((item, i) => {
          const label = paletteLabel(item);
          // Notes and packages are separated from the diagram's own elements.
          const other = item.node === 'note' || item.node === 'package';
          const prevOther = i > 0 && (p.palette[i - 1].node === 'note' || p.palette[i - 1].node === 'package');
          return (
            <div key={paletteKey(item)} className="flex flex-row items-center">
              {i > 0 && other && !prevOther && <Divider />}
              <button type="button" className="btn btn-ghost !px-2" title={`Add ${label.toLowerCase()}`} onClick={() => p.onAdd(item)}>
                <PaletteIcon item={item} />
                <span className={p.palette.length > 8 ? 'sr-only' : 'hidden 2xl:inline'}>{label}</span>
              </button>
            </div>
          );
        })}
      </div>
      <Divider />

      {p.relationshipKinds.length > 0 && <label className="flex shrink-0 flex-row items-center gap-1.5 pl-1 text-[var(--ui-muted)]" title="Relationship kind for new connections">
        <ConnectIcon />
        <select value={p.connectionKind} aria-label="Relationship kind for new connections"
          onChange={e => p.setConnectionKind(e.currentTarget.value as UMLRelationshipKind)}
          className="input !h-[30px] !w-[11.5rem] !border-transparent !bg-transparent pr-7 font-medium hover:!bg-[var(--ui-hover)]">
          {p.relationshipKinds.map(k => <option key={k} value={k}>{relationshipMeta(k).label}</option>)}
        </select>
      </label>}

      <div className="grow" />

      {p.onCode && (
        <button type="button" className="btn btn-ghost" onClick={p.onCode} title={p.codeLabel === 'SQL' ? 'Generate SQL tables' : 'Generate code'}>
          <CodeIcon /><span className="hidden lg:inline">{p.codeLabel}</span>
        </button>
      )}
      <button type="button" className="btn btn-ghost" onClick={p.onLayout} title="Arrange hierarchically">
        <LayoutIcon /><span className="hidden lg:inline">Auto layout</span>
      </button>
      <button type="button" className="btn btn-ghost" onClick={p.onFit} title="Fit diagram to screen">
        <FitIcon /><span className="hidden lg:inline">Fit</span>
      </button>
      <McpPanel mcp={p.mcp} />
      <button type="button" className="icon-btn !h-[30px] !w-[30px]" onClick={p.onHelp} title="Documentation (F1)" aria-label="Documentation"><HelpIcon /></button>
      <Divider />
      <button type="button" className="icon-btn !h-[30px] !w-[30px]" onClick={p.onToggleTheme} title={p.isDark ? 'Light theme' : 'Dark theme'}>
        {p.isDark ? <SunIcon /> : <MoonIcon />}
      </button>

      <div className="relative ml-1">
        <button type="button" className="btn btn-ghost" aria-expanded={showIssues} onClick={() => setShowIssues(s => !s)} title="UML 2.5 validation">
          <span style={{ color: status.color }}>{status.icon}</span>
          <span className="text-[var(--ui-text)]">{status.text}</span>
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
