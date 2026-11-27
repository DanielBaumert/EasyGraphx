import { useState, type ReactNode } from 'react';
import { RELATIONSHIP_KINDS, type UMLRelationshipKind } from '../api/Uml';
import { ADD_ITEMS, type AddKind } from './toolbarItems';
import type { Issue } from '../api/Validation';


type ToolbarProps = {
  connectionKind: UMLRelationshipKind;
  setConnectionKind: (k: UMLRelationshipKind) => void;
  onAdd: (kind: AddKind) => void;
  onLayout: () => void;
  onFit: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onNew: () => void;
  onDemo: () => void;
  onImport: () => void;
  onExportJson: () => void;
  onExportPng: () => void;
  onExportSvg: () => void;
  onExportStarUml: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  issues: Issue[];
  onIssueClick: (issue: Issue) => void;
};

const btn = 'h-8 px-2.5 rounded text-sm font-medium text-gray-700 dark:text-gray-100 hover:bg-sky-500 hover:text-white disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-gray-700 dark:disabled:hover:text-gray-100 cursor-pointer disabled:cursor-default whitespace-nowrap';
const group = 'flex flex-row items-center gap-0.5 rounded border-2 border-sky-400 bg-white dark:bg-[#3e3e3e] p-0.5 shadow';

const Chevron = () => (
  <svg className="inline ml-1 w-3 h-3" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
    <path d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4z" />
  </svg>
);

const UndoIcon = ({ flip }: { flip?: boolean }) => (
  <svg className={`inline w-4 h-4 mr-1 ${flip ? '-scale-x-100' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </svg>
);

function Menu({ label, children }: { label: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" className={btn} onClick={() => setOpen(o => !o)} aria-expanded={open}>{label}<Chevron /></button>
      {open && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-9 z-30 flex min-w-44 flex-col rounded border-2 border-sky-400 bg-white dark:bg-[#3e3e3e] p-1 shadow-lg">
            {children(() => setOpen(false))}
          </div>
        </>
      )}
    </div>
  );
}

export default function Toolbar(p: ToolbarProps) {
  const [showIssues, setShowIssues] = useState(false);
  const errors = p.issues.filter(i => i.severity === 'error').length;
  const warnings = p.issues.length - errors;

  return (
    <div className="fixed left-4 top-4 z-10 flex max-w-[calc(100vw-28rem)] flex-col gap-2" onKeyDown={e => e.stopPropagation()}>
      <div className="flex flex-row flex-wrap items-center gap-2">
        <div className={group}>
          <span className="px-2 text-sm font-bold text-sky-500 select-none">EasyGraphx</span>
          <Menu label="File">
            {close => (
              <>
                <button type="button" className={`${btn} text-left`} onClick={() => { close(); p.onNew(); }}>New empty diagram</button>
                <button type="button" className={`${btn} text-left`} onClick={() => { close(); p.onDemo(); }}>Load example</button>
                <hr className="my-1 border-gray-300 dark:border-gray-500" />
                <button type="button" className={`${btn} text-left`} onClick={() => { close(); p.onImport(); }}>Open JSON…</button>
                <button type="button" className={`${btn} text-left`} onClick={() => { close(); p.onExportJson(); }}>Save as JSON</button>
                <hr className="my-1 border-gray-300 dark:border-gray-500" />
                <button type="button" className={`${btn} text-left`} onClick={() => { close(); p.onExportPng(); }}>Export PNG</button>
                <button type="button" className={`${btn} text-left`} onClick={() => { close(); p.onExportSvg(); }}>Export SVG</button>
                <button type="button" className={`${btn} text-left`} onClick={() => { close(); p.onExportStarUml(); }}>Export StarUML (.mdj)</button>
              </>
            )}
          </Menu>
          <button type="button" className={btn} onClick={p.onUndo} disabled={!p.canUndo} title="Undo (Ctrl+Z)"><UndoIcon />Undo</button>
          <button type="button" className={btn} onClick={p.onRedo} disabled={!p.canRedo} title="Redo (Ctrl+Shift+Z)"><UndoIcon flip />Redo</button>
        </div>

        <div className={group}>
          {ADD_ITEMS.map(item => (
            <button key={item.kind} type="button" className={btn} title={`Add ${item.label}`} onClick={() => p.onAdd(item.kind)}>
              {item.icon && <span className="font-mono text-xs mr-1">{item.icon}</span>}{item.label}
            </button>
          ))}
        </div>

        <div className={group}>
          <label className="pl-2 text-xs text-gray-500 dark:text-gray-300 select-none" htmlFor="connection-kind">Connect as</label>
          <select id="connection-kind" value={p.connectionKind}
            onChange={e => p.setConnectionKind(e.currentTarget.value as UMLRelationshipKind)}
            className="h-8 rounded bg-transparent px-1 text-sm text-gray-800 dark:text-gray-100 focus:outline-none cursor-pointer">
            {RELATIONSHIP_KINDS.filter(k => k.kind !== 'anchor').map(k => (
              <option key={k.kind} value={k.kind} className="text-black">{k.label}</option>
            ))}
          </select>
        </div>

        <div className={group}>
          <button type="button" className={btn} onClick={p.onLayout} title="Arrange hierarchically">Auto layout</button>
          <button type="button" className={btn} onClick={p.onFit} title="Fit diagram to screen">Fit</button>
          <button type="button" className={btn} onClick={p.onToggleTheme} title="Toggle theme">{p.isDark ? 'Light' : 'Dark'}</button>
          <button type="button" className={`${btn} ${errors ? 'text-red-500' : warnings ? 'text-amber-500' : 'text-green-600'}`}
            onClick={() => setShowIssues(s => !s)} title="UML validation">
            {p.issues.length === 0 ? '✓ Valid' : `${errors ? `${errors} ✕ ` : ''}${warnings ? `${warnings} ⚠` : ''}`}
          </button>
        </div>
      </div>

      {showIssues && (
        <div className="max-h-72 w-[30rem] max-w-full overflow-y-auto rounded border-2 border-sky-400 bg-white dark:bg-[#3e3e3e] p-2 shadow">
          <div className="flex flex-row justify-between pb-1">
            <span className="text-sm font-medium text-gray-700 dark:text-white">UML 2.5 checks</span>
            <button type="button" className="text-gray-500 hover:text-red-500 cursor-pointer" onClick={() => setShowIssues(false)}>×</button>
          </div>
          {p.issues.length === 0 && <p className="text-sm text-gray-600 dark:text-gray-300">No problems found.</p>}
          {p.issues.map((issue, i) => (
            <button type="button" key={i} onClick={() => p.onIssueClick(issue)}
              className="flex w-full flex-row gap-2 rounded px-1 py-0.5 text-left text-sm text-gray-800 dark:text-gray-100 hover:bg-sky-100 dark:hover:bg-[#333] cursor-pointer">
              <span className={issue.severity === 'error' ? 'text-red-500' : 'text-amber-500'}>{issue.severity === 'error' ? '✕' : '⚠'}</span>
              <span>{issue.message}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
