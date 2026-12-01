import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DOCS, DOC_GROUPS, docPage, type DocBlock, type DocPage, type DocSection } from '../api/Docs';
import { diagramMeta, paletteKey, paletteLabel, type DiagramKind, type PaletteItem } from '../api/Diagrams';
import { elementMeta, relationshipMeta } from '../api/Uml';
import PaletteIcon from './PaletteIcon';
import { DiagramKindIcon } from './DiagramSidebar';
import { AlertTriangle, CheckIcon, ChevronDown, ChevronRight, CloseIcon, CodeIcon, CopyIcon } from './basic/Icons';
import { CODE_EXAMPLES, ELEMENT_CODE, RELATIONSHIP_CODE, SNIPPET_LABELS, type SnippetLang } from '../api/DocExamples';
import { LANGS, diagramCode, type Lang } from '../api/CodeGen';
import { exampleDiagram } from '../api/Examples';
import { PATTERNS } from '../api/Patterns';
import { PATTERN_DOCS } from '../api/PatternDocs';
import PatternPreview from './PatternPreview';
import CodeView from './CodeView';
import { tidyCode } from '../api/Highlight';

type Props = {
  /** Page to show first (e.g. the open diagram type); otherwise the last page read. */
  initialId?: string;
  onClose: () => void;
  onOpenExample: (kind: DiagramKind) => void;
  onNewDiagram: (kind: DiagramKind) => void;
  /** Design pattern pages: inserting into the open diagram (`canInsert` false: not a class diagram at OOD level). */
  onInsertPattern?: (id: string) => void;
  canInsertPattern?: boolean;
};

const LAST_KEY = 'easygraphx.docsPage';
/** Shared with the code dialog. */
const LANG_KEY = 'easygraphx.codeLang';
const SNIPPET_ORDER: SnippetLang[] = ['java', 'csharp', 'python', 'typescript', 'rust', 'sql', 'yaml'];

/** Code with a tab per language (the preferred one if present) and a copy button. */
function CodeTabs({ code, lang, setLang, compact }: {
  code: Partial<Record<SnippetLang, string>>; lang: SnippetLang; setLang: (l: SnippetLang) => void;
  /** Short example under an element or relationship: slimmer, no height limit. */
  compact?: boolean;
}) {
  const langs = SNIPPET_ORDER.filter(l => code[l] !== undefined);
  const shown = langs.includes(lang) ? lang : langs[0];
  const [copied, setCopied] = useState(false);
  if (!shown) return null;
  // Tidied (aligned comments, no trailing spaces) – also what is copied.
  const text = tidyCode(code[shown]!, shown);
  return (
    <figure className="m-0 flex flex-col overflow-hidden rounded-lg border border-[var(--ui-border)]">
      <div className={`flex flex-row items-center gap-2 border-b border-[var(--ui-border)] bg-[var(--ui-surface-2)] pl-3 pr-1 ${compact ? 'py-0.5' : 'py-1'}`}>
        {langs.length > 1 ? (
          <div className="flex min-w-0 grow flex-row flex-wrap gap-0.5" role="tablist" aria-label="Language">
            {langs.map(l => (
              <button key={l} type="button" role="tab" aria-selected={l === shown} onClick={() => setLang(l)}
                className={`rounded px-2 py-0.5 text-[12px] ${l === shown ? 'bg-[var(--ui-accent-soft)] font-semibold text-[var(--ui-text)]' : 'text-[var(--ui-muted)] hover:bg-[var(--ui-hover)]'}`}>
                {SNIPPET_LABELS[l]}
              </button>
            ))}
          </div>
        ) : <span className="grow px-2 text-[12px] text-[var(--ui-muted)]">{SNIPPET_LABELS[shown]}</span>}
        <button type="button" className="icon-btn shrink-0" title="Copy" onClick={() => {
          navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1200); }, () => undefined);
        }}>{copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}</button>
      </div>
      <CodeView code={text} lang={shown} raw lineNumbers={!compact && text.split('\n').length > 6}
        className={`bg-[var(--ui-canvas)] leading-[1.6] text-[var(--ui-text)] ${compact ? 'px-3 py-2 text-[12px]' : 'max-h-[28rem] px-4 py-3 text-[12.5px]'}`} />
    </figure>
  );
}

/** A row with its text on the left and a "Show code" toggle on the right; the code opens below the row. */
function Foldable({ head, code, c, compact }: {
  head: ReactNode; code?: Partial<Record<SnippetLang, string>>; c: CodeProps; compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <span className="flex min-w-0 grow flex-col gap-2">
      <span className="flex flex-row items-start gap-3">
        <span className="min-w-0 grow">{head}</span>
        {code ? (
          <button type="button" className="code-toggle shrink-0" aria-expanded={open} onClick={() => setOpen(o => !o)}
            title={open ? 'Hide the code example' : 'Show a code example'}>
            {open ? <ChevronDown size={14} /> : <CodeIcon size={14} />}{open ? 'Hide code' : 'Show code'}
          </button>
        ) : <NoCode />}
      </span>
      {open && code && <CodeTabs code={code} lang={c.lang} setLang={c.setLang} compact={compact} />}
    </span>
  );
}

/** The code the generator makes from the example diagram of a type, in every language (or SQL). */
function generatedExample(kind: DiagramKind): Partial<Record<SnippetLang, string>> {
  const ex = exampleDiagram(kind);
  const join = (files: { name: string; code: string }[], comment: string) =>
    files.length === 1 ? files[0].code : files.map(f => `${comment} ── ${f.name} ──\n${f.code.trimEnd()}`).join('\n\n');
  if (kind === 'er') {
    const r = diagramCode(kind, ex.nodes, ex.edges, 'java', 'Example');
    return r ? { sql: join(r.files, '--') } : {};
  }
  const out: Partial<Record<SnippetLang, string>> = {};
  for (const l of LANGS) {
    const r = diagramCode(kind, ex.nodes, ex.edges, l.value, 'Example');
    if (r?.files.length) out[l.value] = join(r.files, l.value === 'python' ? '#' : '//');
  }
  return out;
}

const CLASSIFIER_TEXT: Record<string, string> = {
  class: 'Objects with the same attributes, operations and relationships.',
  interface: 'A contract: operations that realizing classes must provide. Shown with «interface».',
  enumeration: 'A type with a fixed set of values (literals).',
  dataType: 'A type whose instances are identified only by their value, e.g. Address or Money.',
  primitiveType: 'A predefined basic type such as Integer or Boolean.',
};

function itemText(item: PaletteItem): string {
  switch (item.node) {
    case 'class': return CLASSIFIER_TEXT[item.kind] ?? '';
    case 'element': return elementMeta(item.kind).description;
    case 'note': return 'A comment; attach it to an element with a note anchor (dashed line).';
    case 'package': return 'Groups elements: everything lying inside it belongs to it and moves with it.';
  }
}

/** The generated "Elements" and "Relationships" sections of a diagram page. */
/** Elements such as initial nodes or flowchart connectors exist only in the drawing. */
const NoCode = () => <span className="mt-0.5 shrink-0 text-[12px] italic text-[var(--ui-muted)]" title="This element exists only in the drawing">no code</span>;

type CodeProps = { lang: SnippetLang; setLang: (l: SnippetLang) => void; go: (id: string) => void };

/** The languages that fit a diagram type: SQL for ER models, YAML for deployment, otherwise programming languages. */
function forKind(code: Partial<Record<SnippetLang, string>> | undefined, kind: DiagramKind) {
  if (!code) return undefined;
  const only = kind === 'er' ? 'sql' : kind === 'deployment' ? 'yaml' : undefined;
  if (only && code[only]) return { [only]: code[only] };
  const { sql: _sql, yaml: _yaml, ...programs } = code;
  void _sql; void _yaml;
  return Object.keys(programs).length ? programs : code;
}

function generatedSections(kind: DiagramKind, c: CodeProps): { title: string; node: ReactNode }[] {
  const elementCode = (item: PaletteItem) => {
    const key = item.node === 'class' || item.node === 'element' ? item.kind : item.node;
    const entry = key ? ELEMENT_CODE[`${key}@${kind}`] ?? ELEMENT_CODE[key] : undefined;
    return entry && entry.kinds.includes(kind) ? forKind(entry.code, kind) : undefined;
  };
  const relationCode = (k: string) => {
    // A diagram-specific example (association@useCase) wins over the general one.
    const entry = RELATIONSHIP_CODE[`${k}@${kind}`] ?? RELATIONSHIP_CODE[k];
    return entry && entry.kinds.includes(kind) ? forKind(entry.code, kind) : undefined;
  };
  const meta = diagramMeta(kind);
  const out: { title: string; node: ReactNode }[] = [{
    title: 'Elements in the toolbar',
    node: (
      <div className="flex flex-col gap-1">
        {meta.palette.map(item => {
          const code = elementCode(item);
          return (
            <div key={paletteKey(item)} className="flex flex-row items-start gap-3 rounded-md px-2 py-1.5">
              <span className="mt-0.5 shrink-0 text-[var(--ui-accent)]"><PaletteIcon item={item} size={17} /></span>
              <Foldable c={c} code={code} compact head={<>
                <span className="font-medium text-[var(--ui-text)]">{paletteLabel(item)}</span>
                <span className="text-[var(--ui-text-2)]"> – {itemText(item)}</span>
              </>} />
            </div>
          );
        })}
      </div>
    ),
  }];
  if (meta.relationships.length) {
    out.push({
      title: 'Relationship kinds in this diagram',
      node: (
        <div className="flex flex-col gap-1">
          {meta.relationships.map(k => {
            const r = relationshipMeta(k);
            const code = relationCode(k);
            return (
              <div key={k} className="flex flex-row items-start gap-3 rounded-md px-2 py-1.5">
                <svg width="34" height="14" viewBox="0 0 34 14" className="mt-1 shrink-0 text-[var(--ui-muted)]" aria-hidden="true">
                  <line x1="1" y1="7" x2="31" y2="7" stroke="currentColor" strokeWidth="1.4" strokeDasharray={r.dashed ? '4 3' : undefined} />
                  <path d="M26 3 L32 7 L26 11" fill="none" stroke="currentColor" strokeWidth="1.4" />
                </svg>
                <Foldable c={c} code={code} compact head={<>
                  <span className="font-medium text-[var(--ui-text)]">{r.label}</span>
                  {r.keyword && <span className="font-mono text-[12px] text-[var(--ui-muted)]"> «{r.keyword}»</span>}
                  <span className="text-[var(--ui-text-2)]"> – {r.description}</span>
                </>} />
              </div>
            );
          })}
        </div>
      ),
    });
  }
  return out;
}

/** `code`, **bold** and [[page|text]] links. */
function Inline({ text, go }: { text: string; go: (id: string) => void }) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[\[[^\]]+\]\]|\*[^*\s][^*]*\*)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (!part) return null;
        if (part.startsWith('`') && part.endsWith('`') && part.length > 1) return <code key={i} className="doc-code">{part.slice(1, -1)}</code>;
        if (part.startsWith('**') && part.endsWith('**')) return <strong key={i} className="font-semibold text-[var(--ui-text)]">{part.slice(2, -2)}</strong>;
        if (part.startsWith('[[')) {
          const [id, label] = part.slice(2, -2).split('|');
          const target = docPage(id);
          return target
            ? <button key={i} type="button" className="doc-link" onClick={() => go(id)}>{label ?? target.title}</button>
            : <span key={i}>{label ?? id}</span>;
        }
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) return <em key={i}>{part.slice(1, -1)}</em>;
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}

function Block({ b, go, c }: { b: DocBlock; go: (id: string) => void; c: CodeProps }) {
  if ('snippet' in b) return <Foldable c={c} code={b.snippet.code} head={<span className="font-medium text-[var(--ui-text)]"><Inline text={b.snippet.caption} go={go} /></span>} />;
  if ('p' in b) return <p className="leading-relaxed"><Inline text={b.p} go={go} /></p>;
  if ('list' in b) return <ul className="flex list-disc flex-col gap-1 pl-5 leading-relaxed">{b.list.map((t, i) => <li key={i}><Inline text={t} go={go} /></li>)}</ul>;
  if ('steps' in b) {
    return (
      <ol className="flex flex-col gap-2">
        {b.steps.map((t, i) => (
          <li key={i} className="flex flex-row gap-3 leading-relaxed">
            <span className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--ui-accent)] text-[11px] font-semibold text-white">{i + 1}</span>
            <span><Inline text={t} go={go} /></span>
          </li>
        ))}
      </ol>
    );
  }
  if ('table' in b) {
    return (
      <div className="overflow-x-auto rounded-lg border border-[var(--ui-border)]">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead><tr className="bg-[var(--ui-surface-2)]">{b.table.head.map((h, i) => <th key={i} className="px-3 py-2 font-semibold text-[var(--ui-text)]">{h}</th>)}</tr></thead>
          <tbody>
            {b.table.rows.map((r, i) => (
              <tr key={i} className="border-t border-[var(--ui-border)] align-top">
                {r.map((c, j) => <td key={j} className="px-3 py-2"><Inline text={c} go={go} /></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if ('code' in b) return <CodeView code={b.code} lineNumbers={false} className="rounded-lg bg-[var(--ui-surface-2)] px-4 py-3 text-[12.5px] leading-relaxed text-[var(--ui-text)]" />;
  if ('tip' in b) {
    return (
      <div className="rounded-lg border border-[color-mix(in_srgb,var(--ui-accent)_35%,transparent)] bg-[color-mix(in_srgb,var(--ui-accent)_9%,transparent)] px-3.5 py-2.5 leading-relaxed">
        <span className="mr-1.5 font-semibold text-[var(--ui-accent)]">Tip</span><Inline text={b.tip} go={go} />
      </div>
    );
  }
  return (
    <div className="flex flex-row gap-2.5 rounded-lg border border-[color-mix(in_srgb,var(--ui-warning)_35%,transparent)] bg-[color-mix(in_srgb,var(--ui-warning)_9%,transparent)] px-3.5 py-2.5 leading-relaxed">
      <span className="mt-0.5 shrink-0 text-[var(--ui-warning)]"><AlertTriangle size={15} /></span>
      <span><Inline text={b.warn} go={go} /></span>
    </div>
  );
}

/** Plain text of a page for the search. */
function pageText(p: DocPage): string {
  const block = (b: DocBlock) => ('p' in b ? b.p : 'list' in b ? b.list.join(' ') : 'steps' in b ? b.steps.join(' ')
    : 'table' in b ? [...b.table.head, ...b.table.rows.flat()].join(' ') : 'code' in b ? b.code : 'tip' in b ? b.tip : 'snippet' in b ? b.snippet.caption : b.warn);
  const ex = p.kind ? CODE_EXAMPLES[p.kind] : undefined;
  const extra = [p.kind ? diagramMeta(p.kind).palette.map(paletteLabel).join(' ') : '', ex ? `code ${ex.intro} ${ex.snippets.map(x => x.caption).join(' ')}` : ''].join(' ');
  return [p.title, p.summary, p.keywords ?? '', extra, ...p.sections.flatMap((s: DocSection) => [s.title, ...s.blocks.map(block)])].join(' ').toLowerCase();
}

export default function DocsDialog(p: Props) {
  const [id, setId] = useState(() => (p.initialId && docPage(p.initialId) ? p.initialId : docPage(localStorage.getItem(LAST_KEY) ?? '')?.id ?? DOCS[0].id));
  const [query, setQuery] = useState('');
  const [lang, setLang] = useState<SnippetLang>(() => {
    const stored = localStorage.getItem(LANG_KEY);
    return LANGS.some(l => l.value === stored) ? stored as Lang : 'java';
  });
  const chooseLang = (l: SnippetLang) => {
    setLang(l);
    if (LANGS.some(x => x.value === l)) localStorage.setItem(LANG_KEY, l);
  };
  // Generated once per diagram type while the dialog is open.
  const cache = useRef(new Map<DiagramKind, Partial<Record<SnippetLang, string>>>());
  const generated = (kind: DiagramKind) => {
    if (!cache.current.has(kind)) cache.current.set(kind, generatedExample(kind));
    return cache.current.get(kind)!;
  };
  const contentRef = useRef<HTMLDivElement>(null);
  const page = docPage(id) ?? DOCS[0];
  const navRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    localStorage.setItem(LAST_KEY, id);
    contentRef.current?.scrollTo({ top: 0 });
    navRef.current?.querySelector('[aria-current=page]')?.scrollIntoView({ block: 'nearest' });
  }, [id]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') p.onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [p]);

  const texts = useMemo(() => new Map(DOCS.map(d => [d.id, pageText(d)])), []);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const visible = DOCS.filter(d => words.every(w => texts.get(d.id)!.includes(w)));
  const index = DOCS.indexOf(page);
  const prev = DOCS[index - 1], next = DOCS[index + 1];

  const codeProps: CodeProps = { lang, setLang: chooseLang, go: setId };
  const sections: { title: string; node: ReactNode }[] = page.sections.map(s => ({
    title: s.title,
    node: <div className="flex flex-col gap-3">{s.blocks.map((b, i) => <Block key={i} b={b} go={setId} c={codeProps} />)}</div>,
  }));
  if (page.kind) sections.splice(Math.min(1, sections.length), 0, ...generatedSections(page.kind, codeProps));
  // Design patterns: the structure (with an insert button) after the solution, and the code.
  const pattern = page.pattern ? PATTERNS.find(x => x.id === page.pattern) : undefined;
  if (pattern) {
    const at = sections.findIndex(x => x.title === 'Solution');
    sections.splice(at < 0 ? sections.length : at + 1, 0, {
      title: 'Structure',
      node: (
        <div className="flex flex-col gap-2">
          <div className="flex justify-center rounded-lg border border-[var(--ui-border)] bg-[var(--ui-canvas)] p-3"><PatternPreview p={pattern} /></div>
          <div className="flex flex-row items-center gap-3">
            <button type="button" className="btn btn-primary" disabled={!p.canInsertPattern} onClick={() => p.onInsertPattern?.(pattern.id)}>Insert {pattern.name} into the diagram</button>
            <span className="hint-text">{p.canInsertPattern ? 'Inserted into the open class diagram – then rename the classes to your domain.' : 'Open a class diagram at the design level (OOD) to insert it.'}</span>
          </div>
        </div>
      ),
    });
    const code = PATTERN_DOCS[pattern.id]?.code;
    if (code) {
      const rel = sections.findIndex(x => x.title === 'Related');
      sections.splice(rel < 0 ? sections.length : rel, 0, {
        title: 'In code',
        node: <Foldable c={codeProps} code={code} head={<span className="font-medium text-[var(--ui-text)]">A typical implementation of {pattern.name}</span>} />,
      });
    }
  }
  const examples = page.kind ? CODE_EXAMPLES[page.kind] : undefined;
  if (page.kind && examples) {
    const kind = page.kind;
    const node = (
      <div className="flex flex-col gap-3">
        <p className="leading-relaxed"><Inline text={examples.intro} go={setId} /></p>
        {examples.generated && (
          <Foldable c={codeProps} code={generated(kind)} head={<>
            <span className="font-medium text-[var(--ui-text)]">{kind === 'er' ? 'Generated from the example model' : 'Generated from the example diagram'}</span>
            <span className="text-[var(--ui-text-2)]"> – exactly what <strong>{kind === 'er' ? 'SQL' : 'Code'}</strong> in the toolbar produces; open it with <em>Open example</em> and change it to see the code change.</span>
          </>} />
        )}
        {examples.snippets.map(sn => (
          <Foldable key={sn.caption} c={codeProps} code={sn.code}
            head={<span className="font-medium text-[var(--ui-text)]"><Inline text={sn.caption} go={setId} /></span>} />
        ))}
      </div>
    );
    // Before the pitfalls, otherwise at the end.
    const at = sections.findIndex(x => x.title === 'Common mistakes');
    sections.splice(at < 0 ? sections.length : at, 0, { title: 'In code', node });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={e => { if (e.target === e.currentTarget) p.onClose(); }}
      onKeyDown={e => { e.stopPropagation(); if (e.key === 'Escape') p.onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Documentation"
        className="popover flex h-[min(52rem,calc(100vh-2rem))] w-[min(74rem,calc(100vw-2rem))] flex-row overflow-hidden !p-0">
        <nav className="flex w-64 shrink-0 flex-col border-r border-[var(--ui-border)] bg-[var(--ui-surface-2)]" aria-label="Topics">
          <div className="flex flex-col gap-2 px-3 pb-2 pt-3">
            <div className="text-[14px] font-semibold text-[var(--ui-text)]">Documentation</div>
            <input className="input !h-8" type="search" placeholder="Search…" value={query} aria-label="Search the documentation"
              onChange={e => setQuery(e.currentTarget.value)}
              onKeyDown={e => { if (e.key === 'Enter' && visible[0]) setId(visible[0].id); }} autoFocus />
          </div>
          <div ref={navRef} className="min-h-0 grow overflow-y-auto px-2 pb-3">
            {visible.length === 0 && <p className="hint-text px-2 py-3">Nothing found.</p>}
            {DOC_GROUPS.map(group => {
              const items = visible.filter(d => d.group === group);
              if (!items.length) return null;
              return (
                <div key={group} className="pt-2">
                  <div className="menu-heading">{group}</div>
                  {items.map(d => (
                    <button key={d.id} type="button" aria-current={d.id === page.id ? 'page' : undefined}
                      className={`menu-item !h-8 w-full ${d.id === page.id ? '!bg-[var(--ui-accent-soft)] font-medium !text-[var(--ui-text)]' : ''}`}
                      onClick={() => setId(d.id)}>
                      <span className="shrink-0 text-[var(--ui-muted)]">{d.kind ? <DiagramKindIcon kind={d.kind} /> : <ChevronRight size={14} />}</span>
                      <span className="truncate">{d.title}</span>
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </nav>

        <div className="flex min-w-0 grow flex-col">
          <header className="flex flex-row items-start gap-4 border-b border-[var(--ui-border)] py-4 pl-7 pr-3">
            <div className="min-w-0 grow">
              <div className="flex flex-row items-center gap-2.5">
                {page.kind && <span className="text-[var(--ui-accent)]"><DiagramKindIcon kind={page.kind} size={20} /></span>}
                <h2 className="text-[20px] font-semibold tracking-tight text-[var(--ui-text)]">{page.title}</h2>
                <span className="rounded-full bg-[var(--ui-surface-2)] px-2 py-0.5 text-[11px] font-medium text-[var(--ui-muted)]">{page.group}</span>
              </div>
              <p className="mt-1 text-[14px] leading-relaxed text-[var(--ui-text-2)]"><Inline text={page.summary} go={setId} /></p>
            </div>
            {page.kind && (
              <div className="flex shrink-0 flex-row gap-2 pt-0.5">
                <button type="button" className="btn btn-secondary" onClick={() => p.onOpenExample(page.kind!)}>Open example</button>
                <button type="button" className="btn btn-primary" onClick={() => p.onNewDiagram(page.kind!)}>New diagram</button>
              </div>
            )}
            <button type="button" className="icon-btn shrink-0" title="Close (Esc)" onClick={p.onClose}><CloseIcon /></button>
          </header>

          <div ref={contentRef} className="min-h-0 grow overflow-y-auto px-7 py-5 text-[13.5px] text-[var(--ui-text-2)] select-text">
            <div key={page.id} className="flex max-w-[52rem] flex-col gap-7">
              {sections.map(s => (
                <section key={s.title} className="flex flex-col gap-3">
                  <h3 className="text-[15px] font-semibold text-[var(--ui-text)]">{s.title}</h3>
                  {s.node}
                </section>
              ))}
              <div className="flex flex-row justify-between gap-3 border-t border-[var(--ui-border)] pt-4">
                {prev ? <button type="button" className="btn btn-ghost" onClick={() => setId(prev.id)}>← {prev.title}</button> : <span />}
                {next ? <button type="button" className="btn btn-ghost" onClick={() => setId(next.id)}>{next.title} →</button> : <span />}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
