import { CheckBox, Field, LabelSmall, Radio, Select } from "..";
import type { UMLFlowEdge, UMLFlowNode } from "../../api/Storage";
import {
  RELATIONSHIP_KINDS, VISIBILITY_LABELS, relationshipMeta,
  type UMLAssociationEnd, type UMLGeneralizationSet, type UMLNavigability, type UMLRelationship, type UMLVisibility,
} from "../../api/Uml";
import { isValidMultiplicity } from "../../api/Validation";
import PanelShell from "./PanelShell";
import { dangerBtn, smallBtn } from "./panelUtils";

type Props = {
  edge: UMLFlowEdge;
  nodes: UMLFlowNode[];
  update: (patch: Partial<UMLRelationship>) => void;
  /** Updates the generalization set of this edge and keeps the other members of the set consistent. */
  onUpdateGeneralizationSet: (gs: UMLGeneralizationSet | undefined) => void;
  onSwap: () => void;
  onDelete: () => void;
  onClose: () => void;
  onSelectNode: (id: string) => void;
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
  return n.type === 'note' ? 'Note' : n.data.name || '(unnamed)';
}

function EndEditor({ title, end, onChange, onSelect, ownerHint, oppositeName }: {
  title: string; end: UMLAssociationEnd; onChange: (e: UMLAssociationEnd) => void; onSelect: () => void; ownerHint?: string; oppositeName: string;
}) {
  return (
    <div className="flex flex-col rounded border border-gray-300 dark:border-gray-500 p-2">
      <button type="button" className="text-left text-sm font-medium text-gray-800 dark:text-gray-100 hover:text-sky-500 cursor-pointer" onClick={onSelect}>
        {title}
      </button>
      {ownerHint && <span className="text-xs text-gray-500 dark:text-gray-400">{ownerHint}</span>}
      <div className="grid grid-cols-2 gap-x-2">
        <Field title="Role name" value={end.role} onChange={role => onChange({ ...end, role })} />
        <Field title="Multiplicity" value={end.multiplicity} list="uml-multiplicities"
          invalid={!isValidMultiplicity(end.multiplicity)} onChange={multiplicity => onChange({ ...end, multiplicity })} />
        <Select<UMLNavigability> title="Navigability" value={end.navigability ?? 'unspecified'} options={NAV}
          onChange={navigability => onChange({ ...end, navigability })} />
        <Select<UMLVisibility | ''> title="Role visibility" value={end.visibility ?? ''} options={VIS}
          onChange={v => onChange({ ...end, visibility: v || undefined })} />
      </div>
      <Field title="Properties (ordered, unique, subsets x, …)" value={end.properties} list="uml-end-properties"
        onChange={properties => onChange({ ...end, properties })} />
      <CheckBox title={`Owned by ${oppositeName} (• dot)`}
        hint="Ownership dot: this end is an attribute of the classifier at the other end"
        checked={!!end.ownedByOpposite} onChange={ownedByOpposite => onChange({ ...end, ownedByOpposite })} />
    </div>
  );
}

export default function UMLRelationshipComponent(props: Props) {
  const r = props.edge.data;
  if (!r) return null;
  const meta = relationshipMeta(r.kind);
  const source = props.nodes.find(n => n.id === props.edge.source);
  const target = props.nodes.find(n => n.id === props.edge.target);
  const isDependency = r.kind === 'dependency' || r.kind === 'usage';
  const classes = props.nodes.filter(n => n.type === 'class' && n.data.kind === 'class');
  const gs = r.generalizationSet;
  const setGs = (patch: Partial<UMLGeneralizationSet>) => {
    const next = { name: '', ...gs, ...patch };
    props.onUpdateGeneralizationSet(next.name.trim() || next.powertype?.trim() || next.isCovering || next.isDisjoint ? next : undefined);
  };

  const header = (
    <>
      <div className="mt-1 text-sm text-gray-700 dark:text-gray-200">
        <button type="button" className="underline cursor-pointer hover:text-sky-500" onClick={() => props.onSelectNode(props.edge.source)}>{name(source)}</button>
        <span className="px-2">→</span>
        <button type="button" className="underline cursor-pointer hover:text-sky-500" onClick={() => props.onSelectNode(props.edge.target)}>{name(target)}</button>
      </div>
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{meta.description}</p>
      <div className="flex flex-row gap-2 my-2">
        <button type="button" className={`${smallBtn} grow`} onClick={props.onSwap}>Swap direction</button>
        <button type="button" className={`${dangerBtn} grow`} onClick={props.onDelete}>Delete relationship</button>
      </div>
    </>
  );

  return (
    <PanelShell title="Relationship" onClose={props.onClose} header={header}>
      <div className="flex flex-col gap-2 overflow-y-auto min-h-0 bg-white dark:bg-[#3e3e3e] rounded border-2 border-sky-400 p-3 shadow">
        <LabelSmall title="Kind" />
        <div className="grid grid-cols-2">
          {RELATIONSHIP_KINDS.map(k => (
            <Radio key={k.kind} groupName={`kind-${props.edge.id}`} title={k.label} hint={k.description}
              checked={r.kind === k.kind} onChange={() => props.update({ kind: k.kind })} />
          ))}
        </div>
        {r.kind !== 'anchor' && (
          <>
            <Field title={meta.hasEnds ? 'Association name' : 'Name'} value={r.name} onChange={v => props.update({ name: v })} />
            <Field title={isDependency ? `Stereotype (default «${meta.keyword ?? 'none'}»)` : 'Stereotype'}
              value={r.stereotype} list="uml-dependency-stereotypes" onChange={stereotype => props.update({ stereotype })} />
            <Field title="Constraint (shown as {…}, e.g. xor, ordered)" value={r.constraint} onChange={constraint => props.update({ constraint })} />
          </>
        )}
        {r.kind === 'generalization' && (
          <div className="flex flex-col rounded border border-gray-300 dark:border-gray-500 p-2">
            <LabelSmall title="Generalization set (shared by generalizations with the same name and general classifier)" />
            <div className="grid grid-cols-2 gap-x-2">
              <Field title="Set name" value={gs?.name} list="uml-generalization-sets" onChange={name => setGs({ name })} />
              <Field title="Powertype" value={gs?.powertype} list="uml-types" onChange={powertype => setGs({ powertype })} />
              <CheckBox title="Complete" hint="{complete}: every instance of the general classifier is an instance of one of the specifics; otherwise {incomplete}"
                checked={!!gs?.isCovering} onChange={isCovering => setGs({ isCovering })} />
              <CheckBox title="Disjoint" hint="{disjoint}: an instance belongs to at most one specific; otherwise {overlapping}"
                checked={!!gs?.isDisjoint} onChange={isDisjoint => setGs({ isDisjoint })} />
            </div>
          </div>
        )}
        {meta.hasEnds && (
          <>
            <div className="grid grid-cols-2">
              <CheckBox title="Reading direction (▶)" checked={!!r.showReadingDirection}
                onChange={showReadingDirection => props.update({ showReadingDirection })} />
              <CheckBox title="Derived (/name)" checked={!!r.isDerived} onChange={isDerived => props.update({ isDerived })} />
            </div>
            <Select title="Association class (dashed line)" value={r.associationClassId ?? ''}
              options={[{ value: '', label: 'None' }, ...classes.map(c => ({ value: c.id, label: name(c) }))]}
              onChange={v => props.update({ associationClassId: v || undefined })} />
            <EndEditor title={`Source end: ${name(source)}`} end={r.source} oppositeName={name(target)}
              onSelect={() => props.onSelectNode(props.edge.source)}
              onChange={sourceEnd => props.update({ source: sourceEnd })} />
            <EndEditor title={`Target end: ${name(target)}`} end={r.target} oppositeName={name(source)}
              ownerHint={r.kind === 'composition' ? 'Owner (whole) — upper bound of the multiplicity must be ≤ 1.' : r.kind === 'aggregation' ? 'Aggregate (whole).' : undefined}
              onSelect={() => props.onSelectNode(props.edge.target)}
              onChange={targetEnd => props.update({ target: targetEnd })} />
          </>
        )}
      </div>
    </PanelShell>
  );
}
