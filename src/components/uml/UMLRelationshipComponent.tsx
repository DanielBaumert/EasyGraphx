import type { ReactNode } from "react";
import { CheckBox, Field, Radio, Select } from "..";
import type { UMLFlowEdge, UMLFlowNode } from "../../api/Storage";
import StereotypeField from "../basic/StereotypeField";
import {
  DEPENDENCY_STEREOTYPE_INFO, MESSAGE_SORTS, VISIBILITY_LABELS, isAssociationLike, relationshipMeta,
  type UMLAssociationEnd, type UMLMessageSort, type UMLNavigability, type UMLRelationship, type UMLVisibility,
} from "../../api/Uml";
import { allowedRelationshipKinds, diagramTools, type DiagramKind } from "../../api/Diagrams";
import { useAnalysis } from "../reactflow/DiagramContext";
import { isValidMultiplicity } from "../../api/Validation";
import { SwapIcon, TrashIcon } from "../basic/Icons";
import PanelShell from "./PanelShell";

type Props = {
  edge: UMLFlowEdge;
  nodes: UMLFlowNode[];
  update: (patch: Partial<UMLRelationship>) => void;
  onSwap: () => void;
  onDelete: () => void;
  onClose: () => void;
  onSelectNode: (id: string) => void;
  usedStereotypes?: string[];
  diagramKind: DiagramKind;
  /** Moves a message one step earlier (-1) or later (+1) in the interaction. */
  onMoveMessage?: (delta: -1 | 1) => void;
};

const NAV: { value: UMLNavigability; label: string }[] = [
  { value: 'unspecified', label: 'Unspecified' },
  { value: 'navigable', label: 'Navigable (arrow)' },
  { value: 'nonNavigable', label: 'Not navigable (×)' },
];

const VIS: { value: UMLVisibility | ''; label: string }[] = [
  { value: '', label: 'Unspecified' },
  ...(Object.entries(VISIBILITY_LABELS) as [UMLVisibility, string][]).map(([value, label]) => ({ value, label })),
];

function name(n?: UMLFlowNode) {
  if (!n) return '?';
  if (n.type === 'note') return 'Note';
  return n.data.name || (n.type === 'element' ? n.data.kind : '') || '(unnamed)';
}

function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-[var(--ui-border)] px-4 py-4">
      <div className="flex flex-row items-baseline justify-between gap-2">
        <div className="section-title min-w-0 truncate" title={title}>{title}</div>
        {aside}
      </div>
      {children}
    </section>
  );
}

function EndEditor({ title, end, onChange, onSelect, ownerHint, oppositeName }: {
  title: string; end: UMLAssociationEnd; onChange: (e: UMLAssociationEnd) => void; onSelect: () => void; ownerHint?: string; oppositeName: string;
}) {
  // OOA: navigability, role visibility and ownership are design decisions.
  const analysis = useAnalysis();
  return (
    <Section title={title} aside={
      <button type="button" className="text-xs text-[var(--ui-accent)] cursor-pointer hover:underline" onClick={onSelect}>Select element</button>
    }>
      {ownerHint && <p className="hint-text -mt-1">{ownerHint}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Field title="Role name" value={end.role} onChange={role => onChange({ ...end, role })} />
        <Field title="Multiplicity" mono value={end.multiplicity} list="uml-multiplicities"
          invalid={!isValidMultiplicity(end.multiplicity)} onChange={multiplicity => onChange({ ...end, multiplicity })} />
        {!analysis && <Select<UMLNavigability> title="Navigability" value={end.navigability ?? 'unspecified'} options={NAV}
          onChange={navigability => onChange({ ...end, navigability })} />}
        {!analysis && <Select<UMLVisibility | ''> title="Role visibility" value={end.visibility ?? ''} options={VIS}
          onChange={v => onChange({ ...end, visibility: v || undefined })} />}
      </div>
      {analysis ? (
        <div className="grid grid-cols-2 gap-x-3">
          <CheckBox title="Ordered" notation="{ordered}" checked={!!end.isOrdered} onChange={isOrdered => onChange({ ...end, isOrdered })} />
          <CheckBox title="Unique" notation="{unique}" checked={!!end.isUnique} onChange={isUnique => onChange({ ...end, isUnique })} />
        </div>
      ) : <>
      <div className="grid grid-cols-2 gap-x-3">
        <CheckBox title="Ordered" notation="{ordered}" checked={!!end.isOrdered} onChange={isOrdered => onChange({ ...end, isOrdered })} />
        <CheckBox title="Unique" notation="{unique}" checked={!!end.isUnique} onChange={isUnique => onChange({ ...end, isUnique })} />
        <CheckBox title="Read only" notation="{readOnly}" checked={!!end.isReadOnly} onChange={isReadOnly => onChange({ ...end, isReadOnly })} />
        <CheckBox title="ID" notation="{id}" checked={!!end.isID} onChange={isID => onChange({ ...end, isID })} />
      </div>
      <CheckBox title={`Owned by ${oppositeName}`} notation="• dot"
        hint="Ownership dot: this end is an attribute of the classifier at the other end"
        checked={!!end.ownedByOpposite} onChange={ownedByOpposite => onChange({ ...end, ownedByOpposite })} />
      </>}
    </Section>
  );
}

export default function UMLRelationshipComponent(props: Props) {
  const analysis = useAnalysis();
  const r = props.edge.data;
  if (!r) return null;
  const meta = relationshipMeta(r.kind);
  const source = props.nodes.find(n => n.id === props.edge.source);
  const target = props.nodes.find(n => n.id === props.edge.target);
  const isDependency = r.kind === 'dependency' || r.kind === 'usage';
  const classes = props.nodes.filter(n => n.type === 'class' && n.data.kind === 'class');
  const allowed = allowedRelationshipKinds(props.diagramKind, { type: source?.type, data: source?.data }, { type: target?.type, data: target?.data });
  // Kinds offered: those of the diagram type (plus the current one, e.g. of an imported file).
  const kinds = [...new Set([...diagramTools(props.diagramKind, analysis ? 'ooa' : 'ood').relationships, ...(r.kind === 'anchor' ? ['anchor' as const] : []), r.kind])].map(relationshipMeta);
  const assocLike = isAssociationLike(r.kind);
  const isFlow = r.kind === 'controlFlow' || r.kind === 'objectFlow';
  const elKind = (n?: UMLFlowNode) => (n?.type === 'element' ? n.data.kind : undefined);
  const entityEnd = elKind(target) === 'entity' ? target : elKind(source) === 'entity' ? source : undefined;
  const erEntityLine = !!entityEnd && (elKind(source) === 'erRelationship' || elKind(target) === 'erRelationship');

  const endChip = (id: string, n?: UMLFlowNode) => (
    <button type="button" className="min-w-0 truncate rounded-md border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-2 py-1 text-left text-[13px] font-medium text-[var(--ui-text)] cursor-pointer hover:border-[var(--ui-border-strong)]"
      title="Select element" onClick={() => props.onSelectNode(id)}>
      {name(n)}
    </button>
  );

  const header = (
    <>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        {endChip(props.edge.source, source)}
        <span className="text-[var(--ui-muted)]">→</span>
        {endChip(props.edge.target, target)}
      </div>
      <p className="hint-text">{meta.description}</p>
    </>
  );

  return (
    <PanelShell title="Relationship" subtitle={r.name?.trim() || meta.label} onClose={props.onClose} header={header}
      actions={
        <>
          <button type="button" className="icon-btn" title="Swap direction" onClick={props.onSwap}><SwapIcon /></button>
          <button type="button" className="icon-btn danger" title="Delete (Del)" onClick={props.onDelete}><TrashIcon /></button>
        </>
      }>
      <Section title="Kind">
        <div className="grid grid-cols-2 gap-x-3">
          {kinds.map(k => (
            <Radio key={k.kind} groupName={`kind-${props.edge.id}`} title={k.label}
              hint={allowed.includes(k.kind) ? k.description : `${k.description} Not possible between these elements in StarUML.`}
              disabled={!allowed.includes(k.kind) && r.kind !== k.kind}
              checked={r.kind === k.kind} onChange={() => props.update({ kind: k.kind })} />
          ))}
        </div>
      </Section>

      {r.kind !== 'anchor' && (
        <Section title="Labels">
          {r.kind === 'transition' ? (
            <>
              <Field title="Trigger" mono value={r.trigger} placeholder="click" onChange={trigger => props.update({ trigger })} />
              <div className="grid grid-cols-2 gap-2">
                <Field title="Guard" mono value={r.guard} placeholder="valid" onChange={guard => props.update({ guard })} />
                <Field title="Effect" mono value={r.effect} placeholder="save()" onChange={effect => props.update({ effect })} />
              </div>
              <p className="hint-text -mt-1">Shown as <code>trigger [guard] / effect</code>.</p>
            </>
          ) : r.kind === 'erLink' ? (
            erEntityLine ? (
              <>
                <Field title="Cardinality" mono value={r.name} placeholder="1, n, m or (min,max)" list="er-cardinalities"
                  onChange={v => props.update({ name: v || undefined })} />
                <datalist id="er-cardinalities">{['1', 'n', 'm', 'c', '(0,1)', '(1,1)', '(0,n)', '(1,n)'].map(c => <option key={c} value={c} />)}</datalist>
                <p className="hint-text -mt-1">How many entities of “{name(entityEnd)}” take part: write 1 / n / m (Chen) or (min,max).</p>
                <CheckBox title="Total participation" notation="══" hint="Every entity must take part (double line)" checked={!!r.isTotal}
                  onChange={isTotal => props.update({ isTotal: isTotal || undefined })} />
              </>
            ) : <p className="hint-text">Connects an attribute with its entity or relationship.</p>
          ) : r.kind === 'message' ? (
            <>
              <Field title="Message" mono value={r.name} placeholder="login(user, password)" onChange={v => props.update({ name: v })} />
              <div className="grid grid-cols-[1fr_auto] items-end gap-2">
                <Select<UMLMessageSort> title="Kind" value={r.messageSort ?? 'synchCall'} options={MESSAGE_SORTS}
                  onChange={messageSort => props.update({ messageSort })} />
                {props.onMoveMessage && (
                  <div className="flex flex-row gap-1 pb-px">
                    <button type="button" className="btn btn-secondary btn-sm" title="Earlier" onClick={() => props.onMoveMessage!(-1)}>Earlier</button>
                    <button type="button" className="btn btn-secondary btn-sm" title="Later" onClick={() => props.onMoveMessage!(1)}>Later</button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Field title={assocLike ? 'Association name' : 'Name'} value={r.name} onChange={v => props.update({ name: v })} />
              {(isFlow || r.kind === 'extend') && (
                <Field title={r.kind === 'extend' ? 'Condition' : 'Guard'} mono value={r.guard} placeholder={r.kind === 'extend' ? 'cart not empty' : 'else'}
                  onChange={guard => props.update({ guard })} />
              )}
            </>
          )}
          {r.kind !== 'message' && r.kind !== 'transition' && r.kind !== 'erLink' && r.kind !== 'flow' && <div className="grid grid-cols-2 gap-2">
            <StereotypeField value={r.stereotype} catalogue={isDependency ? DEPENDENCY_STEREOTYPE_INFO : []} used={props.usedStereotypes}
              placeholder={isDependency && meta.keyword ? meta.keyword : undefined}
              onChange={stereotype => props.update({ stereotype: stereotype || undefined })} />
            <Field title="Constraint" mono value={r.constraint} placeholder="xor" onChange={constraint => props.update({ constraint })} />
          </div>}
          {assocLike && (
            <CheckBox title="Derived" notation="/name" checked={!!r.isDerived} onChange={isDerived => props.update({ isDerived })} />
          )}
        </Section>
      )}

      {meta.hasEnds && (
        <>
          {assocLike && (
            <Section title="Association class">
              <Select title="Class (dashed line)" value={r.associationClassId ?? ''}
                options={[{ value: '', label: 'None' }, ...classes.map(c => ({ value: c.id, label: name(c) }))]}
                onChange={v => props.update({ associationClassId: v || undefined })} />
            </Section>
          )}
          <EndEditor title={`Source end · ${name(source)}`} end={r.source} oppositeName={name(target)}
            onSelect={() => props.onSelectNode(props.edge.source)}
            onChange={sourceEnd => props.update({ source: sourceEnd })} />
          <EndEditor title={`Target end · ${name(target)}`} end={r.target} oppositeName={name(source)}
            ownerHint={r.kind === 'composition' ? 'Owner (whole). The upper bound of the multiplicity must be ≤ 1.' : r.kind === 'aggregation' ? 'Aggregate (whole).' : undefined}
            onSelect={() => props.onSelectNode(props.edge.target)}
            onChange={targetEnd => props.update({ target: targetEnd })} />
        </>
      )}
    </PanelShell>
  );
}
