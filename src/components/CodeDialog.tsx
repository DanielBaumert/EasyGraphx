import { useEffect, useMemo, useState } from 'react';
import type { DiagramKind } from '../api/Diagrams';
import { LANGS, codeMode, generateClassCode, generateProgramCode, type CodeResult, type Lang } from '../api/CodeGen';
import { erSchema, schemaToSql } from '../api/ErSql';
import { flowchartStarts, flowchartToBlocks } from '../api/Flowchart';
import { downloadBlob, safeFileName, type DiagramPage, type UMLFlowEdge, type UMLFlowNode } from '../api/Storage';
import type { NSBlock } from '../api/Uml';
import { zip } from '../api/Zip';
import { langOfFile } from '../api/Highlight';
import CodeView from './CodeView';
import { AlertTriangle, CheckIcon, CloseIcon, CopyIcon } from './basic/Icons';

type Props = {
  kind: DiagramKind;
  name: string;
  nodes: UMLFlowNode[];
  edges: UMLFlowEdge[];
  /** All diagrams with the open one's live content (operations may be implemented elsewhere). */
  pages: DiagramPage[];
  /** The class diagram is an OOA model (types and signatures are not part of it). */
  analysis?: boolean;
  onClose: () => void;
  /** Flowcharts: open the converted program as a new structogram diagram. */
  onCreateStructogram?: (programs: { name: string; blocks: NSBlock[] }[]) => void;
};

const LANG_KEY = 'easygraphx.codeLang';

export default function CodeDialog(p: Props) {
  const mode = codeMode(p.kind, p.nodes);
  const [lang, setLang] = useState<Lang>(() => (LANGS.find(l => l.value === localStorage.getItem(LANG_KEY))?.value ?? 'java'));
  const [fileIndex, setFileIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  useEffect(() => localStorage.setItem(LANG_KEY, lang), [lang]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') p.onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [p]);

  const programs = useMemo(() => {
    if (mode !== 'programs') return { list: [], warnings: [] as string[] };
    if (p.kind === 'structogram') {
      return {
        list: p.nodes.flatMap(n => (n.type === 'element' && n.data.kind === 'structogram' ? [{ name: n.data.name.trim() || 'Program', blocks: n.data.blocks ?? [] }] : [])),
        warnings: [],
      };
    }
    const warnings: string[] = [];
    const list = flowchartStarts(p.nodes, p.edges).map(s => {
      const r = flowchartToBlocks(p.nodes, p.edges, s.id);
      warnings.push(...r.warnings);
      // "Start" names nothing: use the diagram name instead.
      return { name: /^(start|begin|anfang|beginn)$/i.test(s.name) ? p.name : s.name.replace(/^(start|begin|anfang|beginn)\s*:?\s*/i, ''), blocks: r.blocks };
    });
    return { list, warnings: [...new Set(warnings)] };
  }, [mode, p.kind, p.nodes, p.edges, p.name]);

  const result: CodeResult = useMemo(() => {
    if (mode === 'sql') {
      const schema = erSchema(p.nodes, p.edges);
      return { files: [{ name: safeFileName(p.name, 'sql'), code: schemaToSql(schema) }], warnings: schema.warnings };
    }
    if (mode === 'programs') {
      const r = generateProgramCode(programs.list, lang, p.name);
      return { ...r, warnings: [...programs.warnings, ...r.warnings] };
    }
    if (mode === 'classes') {
      const r = generateClassCode(p.nodes, p.edges, lang, p.pages);
      return p.analysis ? { ...r, warnings: ['This is an OOA (analysis) model: switch the diagram to OOD and add types and signatures for usable code.', ...r.warnings] } : r;
    }
    return { files: [], warnings: ['This diagram type does not generate code.'] };
  }, [mode, p.nodes, p.edges, p.pages, p.name, p.analysis, lang, programs]);
  const schema = mode === 'sql' ? erSchema(p.nodes, p.edges) : undefined;

  const file = result.files[Math.min(fileIndex, result.files.length - 1)];
  const copy = async () => {
    if (!file) return;
    try { await navigator.clipboard.writeText(file.code); setCopied(true); setTimeout(() => setCopied(false), 1200); } catch { /* clipboard blocked */ }
  };
  const download = () => {
    if (!result.files.length) return;
    if (result.files.length === 1) downloadBlob(new Blob([result.files[0].code], { type: 'text/plain;charset=utf-8' }), result.files[0].name);
    else downloadBlob(zip(result.files.map(f => ({ name: f.name, text: f.code }))), safeFileName(`${p.name}-${lang}`, 'zip'));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={e => { if (e.target === e.currentTarget) p.onClose(); }}
      onKeyDown={e => { e.stopPropagation(); if (e.key === 'Escape') p.onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Generated code"
        className="popover flex h-[min(46rem,calc(100vh-2rem))] w-[min(60rem,calc(100vw-2rem))] flex-col !p-0">
        <div className="flex flex-row items-center gap-3 border-b border-[var(--ui-border)] py-2 pl-4 pr-2">
          <div className="min-w-0 grow">
            <div className="text-[14px] font-semibold text-[var(--ui-text)]">
              {mode === 'sql' ? 'SQL from the ER model' : mode === 'programs' ? 'Code from the program' : 'Code from the classes'}
            </div>
            <div className="hint-text truncate">{p.name}</div>
          </div>
          {mode !== 'sql' && (
            <div className="seg w-[25rem]" role="group" aria-label="Language">
              {LANGS.map(l => (
                <button key={l.value} type="button" className="seg-item" aria-pressed={lang === l.value} onClick={() => { setLang(l.value); setFileIndex(0); }}>{l.label}</button>
              ))}
            </div>
          )}
          <button type="button" className="icon-btn" title="Close (Esc)" onClick={p.onClose}><CloseIcon /></button>
        </div>

        {result.files.length > 1 && (
          <div className="tabs shrink-0" role="tablist">
            {result.files.map((f, i) => (
              <button key={f.name} type="button" role="tab" className="tab font-mono !text-[12px]" aria-selected={f === file} onClick={() => setFileIndex(i)}>{f.name}</button>
            ))}
          </div>
        )}

        <div className="flex min-h-0 grow flex-row">
          <div className="flex min-w-0 grow" tabIndex={0}>
            <CodeView code={file?.code ?? ''} lang={file ? langOfFile(file.name) : undefined} raw lineNumbers
              className="min-w-0 grow bg-[var(--ui-surface-2)] px-4 py-3 text-[12.5px] leading-[1.55] text-[var(--ui-text)]" />
          </div>
          {schema && (
            <div className="flex w-72 shrink-0 flex-col gap-2 overflow-y-auto border-l border-[var(--ui-border)] px-4 py-3">
              <div className="section-title">Relational schema</div>
              {schema.tables.length === 0 && <p className="hint-text">No entities yet.</p>}
              {schema.tables.map(t => (
                <div key={t.name} className="font-mono text-[12px] leading-5 text-[var(--ui-text)]">
                  <span className="font-semibold">{t.name}</span> (
                  {t.columns.map((c, i) => (
                    <span key={c.name}>{i > 0 && ', '}<span className={c.pk ? 'underline underline-offset-2' : ''}>{c.name}</span>{c.fk && <span className="text-[var(--ui-muted)]" title={`references ${c.fk.table}`}>↑</span>}</span>
                  ))})
                </div>
              ))}
              <p className="hint-text pt-1">Primary keys are underlined, foreign keys marked with ↑.</p>
            </div>
          )}
        </div>

        {result.warnings.length > 0 && (
          <div className="flex max-h-28 shrink-0 flex-col gap-1 overflow-y-auto border-t border-[var(--ui-border)] px-4 py-2">
            {result.warnings.map((w, i) => (
              <div key={i} className="flex flex-row items-start gap-2 text-[12.5px] text-[var(--ui-text-2)]">
                <span className="mt-px shrink-0 text-[var(--ui-warning)]"><AlertTriangle size={14} /></span>{w}
              </div>
            ))}
          </div>
        )}

        <div className="flex shrink-0 flex-row items-center gap-2 border-t border-[var(--ui-border)] px-4 py-2.5">
          <span className="hint-text grow">
            {mode === 'classes' && 'Link an operation to a structogram or flowchart (class inspector → operation → Implementation) to generate its body.'}
            {mode === 'programs' && 'Pseudo code such as “x := x + 1”, “input n”, “output sum”, “for i := 1 to n” is translated.'}
            {mode === 'sql' && 'Cardinalities 1 / n / m (Chen) or (min,max) on the lines between entity and relationship.'}
          </span>
          {mode === 'programs' && p.kind === 'flowchart' && p.onCreateStructogram && programs.list.length > 0 && (
            <button type="button" className="btn btn-secondary" onClick={() => p.onCreateStructogram!(programs.list)}>Convert to structogram</button>
          )}
          <button type="button" className="btn btn-secondary" disabled={!file} onClick={copy}>{copied ? <CheckIcon /> : <CopyIcon />}{copied ? 'Copied' : 'Copy'}</button>
          <button type="button" className="btn btn-primary" disabled={!result.files.length} onClick={download}>
            Download{result.files.length > 1 ? ' (.zip)' : ''}
          </button>
        </div>
      </div>
    </div>
  );
}
