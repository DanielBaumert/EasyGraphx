import { CheckBox, Field, Select, TextArea } from "..";
import type { ElementNode, UMLFlowEdge, UMLFlowNode } from "../../api/Storage";
import {
  INTERACTION_OPERATORS, elementMeta, parseTimeline, relationshipMeta, bodyLines,
  type UMLElement, type UMLInteractionOperator,
} from "../../api/Uml";
import { isValidMultiplicity } from "../../api/Validation";
import { CopyIcon, TrashIcon } from "../basic/Icons";
import StereotypeField from "../basic/StereotypeField";
import StructogramEditor from "./StructogramEditor";
import { allBlocks } from "../../api/Structogram";
import PanelShell from "./PanelShell";

type Props = {
  node: ElementNode;
  nodes: UMLFlowNode[];
  edges: UMLFlowEdge[];
  update: (patch: Partial<UMLElement>) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onClose: () => void;
  onSelectEdge: (edgeId: string) => void;
  usedStereotypes?: string[];
  /** Structograms: selected block and focus requests (shared with the canvas). */
  nsSelectedId?: string;
  onNSSelect?: (id: string | undefined) => void;
  nsFocus?: number;
};

/** Program flowchart symbols carry their text as the element "name" (may span several lines). */
const FLOW_KINDS = new Set(['terminator', 'process', 'branch', 'io', 'subroutine', 'connector', 'loopStart', 'loopEnd']);

const ER_KINDS = new Set(['entity', 'erRelationship', 'erAttribute']);

const OPERATOR_HINTS: Record<UMLInteractionOperator, string> = {
  alt: 'alternatives', opt: 'optional', loop: 'repeated', par: 'in parallel', break: 'break out', critical: 'atomic',
  neg: 'invalid', strict: 'strict order', seq: 'weak order', ignore: 'ignore messages', consider: 'consider messages', assert: 'the only valid',
};

const STEREOTYPES: Partial<Record<UMLElement['kind'], { name: string; description: string }[]>> = {
  node: [
    { name: 'device', description: 'A physical computational resource' },
    { name: 'executionEnvironment', description: 'Software that hosts other artifacts (e.g. a JVM, a container)' },
  ],
  artifact: [
    { name: 'file', description: 'A physical file' }, { name: 'executable', description: 'A program file' },
    { name: 'library', description: 'A static or dynamic library' }, { name: 'script', description: 'A script file' },
    { name: 'document', description: 'A generic file that is not source or executable' },
  ],
  component: [
    { name: 'subsystem', description: 'A unit of hierarchical decomposition' },
    { name: 'service', description: 'A stateless, functional component' },
  ],
};

function edgeLabel(e: UMLFlowEdge) {
  const r = e.data;
  if (!r) return '?';
  return [relationshipMeta(r.kind).label, r.name?.trim()].filter(Boolean).join(' · ');
}

export default function UMLElementComponent(props: Props) {
  const d = props.node.data;
  const meta = elementMeta(d.kind);
  const related = props.edges.filter(e => e.source === props.node.id || e.target === props.node.id);
  const byId = new Map(props.nodes.map(n => [n.id, n]));
  const timelineStates = new Set(bodyLines(d.body));
  const unknownStates = parseTimeline(d.timeline).filter(s => !timelineStates.has(s.state)).map(s => s.state);

  const header = (
    <>
      <p className="hint-text -mt-1">{meta.description}</p>
      {FLOW_KINDS.has(d.kind) && d.kind !== 'connector' && (
        <TextArea title={d.kind === 'branch' ? 'Condition' : d.kind === 'loopStart' || d.kind === 'loopEnd' ? 'Loop name and condition' : 'Text'}
          value={d.name} rows={3} onChange={name => props.update({ name })} />
      )}
      {d.kind === 'branch' && <p className="hint-text -mt-2">Label the outgoing flow lines, e.g. “yes” and “no”.</p>}
      {(d.kind === 'loopStart' || d.kind === 'loopEnd') && <p className="hint-text -mt-2">Loop start and end carry the same name; the condition goes in the start (or the end for a post-test loop).</p>}
      {meta.named && (!FLOW_KINDS.has(d.kind) || d.kind === 'connector') && (
        <div className={meta.typed ? 'grid grid-cols-2 gap-2' : ''}>
          <Field title="Name" value={d.name} onChange={name => props.update({ name })} />
          {meta.typed && (d.kind === 'erAttribute'
            ? <Field title="SQL type" mono value={d.type} list="sql-types" placeholder="VARCHAR(100)" onChange={type => props.update({ type: type || undefined })} />
            : <Field title="Type" mono value={d.type} list="uml-types" placeholder="Class" onChange={type => props.update({ type: type || undefined })} />)}
        </div>
      )}
      {d.kind === 'part' && (
        <Field title="Multiplicity" mono value={d.multiplicity} list="uml-multiplicities" invalid={!isValidMultiplicity(d.multiplicity)}
          onChange={multiplicity => props.update({ multiplicity: multiplicity || undefined })} />
      )}
      {d.kind === 'fragment' && (
        <Select<UMLInteractionOperator> title="Operator" value={d.operator ?? 'alt'}
          options={INTERACTION_OPERATORS.map(o => ({ value: o, label: `${o} — ${OPERATOR_HINTS[o]}` }))}
          onChange={operator => props.update({ operator })} />
      )}
      {meta.named && d.kind !== 'partition' && d.kind !== 'subject' && d.kind !== 'structogram' && !FLOW_KINDS.has(d.kind) && !ER_KINDS.has(d.kind) && (
        <StereotypeField value={d.stereotype} catalogue={STEREOTYPES[d.kind] ?? []} used={props.usedStereotypes}
          onChange={stereotype => props.update({ stereotype: stereotype || undefined })} />
      )}
      {meta.bodyLabel && (
        <TextArea title={meta.bodyLabel} value={d.body ?? ''} rows={4} onChange={body => props.update({ body: body || undefined })} />
      )}
      {meta.bodyPlaceholder && !d.body && <p className="hint-text -mt-2">e.g. <code className="whitespace-pre-wrap">{meta.bodyPlaceholder}</code></p>}
      {d.kind === 'timingLifeline' && (
        <>
          <Field title="Timeline" mono value={d.timeline} placeholder="Idle 40, Busy 80, Idle 40" onChange={timeline => props.update({ timeline: timeline || undefined })}
            invalid={unknownStates.length > 0} />
          <p className="hint-text -mt-2">
            {unknownStates.length > 0 ? `Unknown state: ${unknownStates.join(', ')}. ` : ''}
            State and duration per segment, separated by commas.
          </p>
        </>
      )}
      {d.kind === 'entity' && (
        <CheckBox title="Weak entity" notation="double box" hint="Identified only together with its owner entity"
          checked={!!d.isWeak} onChange={isWeak => props.update({ isWeak: isWeak || undefined })} />
      )}
      {d.kind === 'erRelationship' && (
        <CheckBox title="Identifying relationship" notation="double diamond" hint="Connects a weak entity with its owner"
          checked={!!d.isWeak} onChange={isWeak => props.update({ isWeak: isWeak || undefined })} />
      )}
      {d.kind === 'erAttribute' && (
        <div className="grid grid-cols-2 gap-x-3">
          <CheckBox title="Key" notation={<u>key</u>} hint="Part of the primary key" checked={!!d.isKey} onChange={isKey => props.update({ isKey: isKey || undefined })} />
          <CheckBox title="Multi-valued" notation="double" hint="Several values per entity" checked={!!d.isMultivalued} onChange={isMultivalued => props.update({ isMultivalued: isMultivalued || undefined })} />
          <CheckBox title="Derived" notation="dashed" hint="Computed from other attributes" checked={!!d.isDerived} onChange={isDerived => props.update({ isDerived: isDerived || undefined })} />
        </div>
      )}
      {d.kind === 'erAttribute' && <p className="hint-text -mt-2">Connect it to its entity with an ER line. An attribute connected to another attribute is part of a composite attribute.</p>}
      {d.kind === 'history' && (
        <CheckBox title="Deep history" notation="H*" checked={!!d.isDeep} onChange={isDeep => props.update({ isDeep: isDeep || undefined })} />
      )}
      {(d.kind === 'actor' || d.kind === 'useCase' || d.kind === 'component') && (
        <CheckBox title="Abstract" notation="{abstract}" checked={!!d.isAbstract} onChange={isAbstract => props.update({ isAbstract: isAbstract || undefined })} />
      )}
      {meta.container && <p className="hint-text">Elements lying completely inside move together with it.</p>}
    </>
  );

  return (
    <PanelShell title={meta.label} subtitle={d.name || meta.label} onClose={props.onClose} header={header}
      actions={
        <>
          <button type="button" className="icon-btn" title="Duplicate (Ctrl+D)" onClick={props.onDuplicate}><CopyIcon /></button>
          <button type="button" className="icon-btn danger" title="Delete (Del)" onClick={props.onDelete}><TrashIcon /></button>
        </>
      }>
      {d.kind === 'structogram' && (
        <section className="flex flex-col gap-2 border-t border-[var(--ui-border)] px-4 py-4">
          <div className="section-title">Blocks <span className="font-normal tracking-normal">{allBlocks(d.blocks ?? []).length}</span></div>
          <p className="hint-text -mt-1">Click a block in the diagram to select it here; double-click to edit its text.</p>
          <StructogramEditor blocks={d.blocks ?? []} onChange={blocks => props.update({ blocks })}
            selectedId={props.nsSelectedId} onSelect={id => props.onNSSelect?.(id)} focusRequest={props.nsFocus ?? 0} />
        </section>
      )}
      {(d.kind !== 'structogram' || related.length > 0) && <section className="flex flex-col gap-2 border-t border-[var(--ui-border)] px-4 py-4">
        <div className="section-title">Relationships <span className="font-normal tracking-normal">{related.length}</span></div>
        {related.length === 0 && <p className="hint-text">Drag from a dot on the border onto another element to connect it.</p>}
        {related.map(e => {
          const outgoing = e.source === props.node.id;
          const other = byId.get(outgoing ? e.target : e.source);
          const otherName = other ? (other.type === 'note' ? 'Note' : other.data.name || (other.type === 'element' ? elementMeta(other.data.kind).label : '?')) : '?';
          return (
            <button key={e.id} type="button" className="row row-head gap-2 !pr-2 text-left text-[13px]" onClick={() => props.onSelectEdge(e.id)}>
              <span className="min-w-0 grow truncate font-medium text-[var(--ui-text)]">{edgeLabel(e)}</span>
              <span className="text-[var(--ui-muted)]">{outgoing ? '→' : '←'}</span>
              <span className="max-w-[40%] truncate text-[var(--ui-text-2)]">{other?.id === props.node.id ? 'self' : otherName}</span>
            </button>
          );
        })}
      </section>}
    </PanelShell>
  );
}
