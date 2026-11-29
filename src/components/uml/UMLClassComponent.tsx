import { useState } from "react";
import {
  Button, CheckBox, Field, NavItem, Navbar, Select, UMLAccessModifiersContainer, UMLAttributeContainer, UMLMethodContainer,
} from "..";
import type { ClassNode, UMLFlowEdge, UMLFlowNode } from "../../api/Storage";
import {
  CLASSIFIER_KINDS, CLASS_STEREOTYPES, RELATIONSHIP_KINDS, createAttribute, createConstraint, createLiteral, createOperation, relationshipMeta,
  type UMLClass, type UMLClassifierKind, type UMLRelationshipKind,
} from "../../api/Uml";
import { ArrowDown, ArrowUp, CopyIcon, TrashIcon } from "../basic/Icons";
import StereotypeField from "../basic/StereotypeField";
import PanelShell from "./PanelShell";
import { move, tabBody } from "./panelUtils";
import { useAnalysis } from "../reactflow/DiagramContext";

type Tab = 'attributes' | 'operations' | 'literals' | 'constraints' | 'relationships';

type UMLClassComponentProps = {
  node: ClassNode;
  nodes: UMLFlowNode[];
  edges: UMLFlowEdge[];
  update: (patch: Partial<UMLClass>) => void;
  onClose: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onSelectEdge: (edgeId: string) => void;
  onSelectNode: (nodeId: string) => void;
  onAddRelationship: (targetId: string, kind: UMLRelationshipKind) => void;
  usedStereotypes?: string[];
  /** Relationship kinds of the diagram type. */
  relationshipKinds?: UMLRelationshipKind[];
};

function nodeName(n?: UMLFlowNode): string {
  if (!n) return '?';
  if (n.type === 'class' || n.type === 'package') return n.data.name || '(unnamed)';
  return 'Note';
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="hint-text rounded-lg border border-dashed border-[var(--ui-border-strong)] px-3 py-4 text-center">{children}</p>;
}

const UMLClassComponent = (props: UMLClassComponentProps) => {
  const c = props.node.data;
  const isEnum = c.kind === 'enumeration';
  const [tab, setTab] = useState<Tab>(isEnum ? 'literals' : 'attributes');
  const [newestId, setNewestId] = useState<string>();
  const [relKind, setRelKind] = useState<UMLRelationshipKind>(props.relationshipKinds?.find(k => k !== 'anchor') ?? 'association');
  const others = props.nodes.filter(n => n.id !== props.node.id && n.type !== 'note');
  const [relTarget, setRelTarget] = useState<string>(props.node.id);

  const constraints = c.constraints ?? [];
  const related = props.edges.filter(e => e.source === props.node.id || e.target === props.node.id);
  const byId = new Map(props.nodes.map(n => [n.id, n]));
  const kindLabel = CLASSIFIER_KINDS.find(k => k.kind === c.kind)?.label ?? 'Classifier';
  const analysis = useAnalysis();

  const actions = (
    <>
      <button type="button" className="icon-btn" title="Duplicate (Ctrl+D)" onClick={props.onDuplicate}><CopyIcon /></button>
      <button type="button" className="icon-btn danger" title="Delete (Del)" onClick={props.onDelete}><TrashIcon /></button>
    </>
  );

  const header = (
    <>
      <div className="grid grid-cols-[1fr_9rem] gap-2">
        <Field title="Name" value={c.name} invalid={!c.name.trim()} onChange={name => props.update({ name })} />
        <Select<UMLClassifierKind> title="Kind" value={c.kind}
          options={CLASSIFIER_KINDS.map(k => ({ value: k.kind, label: k.label }))}
          onChange={kind => props.update({ kind, ...(kind === 'enumeration' && c.literals.length === 0 ? { literals: [createLiteral('VALUE')] } : {}) })} />
      </div>
      {analysis && <p className="hint-text -mt-1">OOA: visibility, types and signatures are design details (OOD). They are kept but hidden here.</p>}
      <div className={analysis ? '' : 'grid grid-cols-2 gap-2'}>
        <StereotypeField value={c.stereotypes} catalogue={CLASS_STEREOTYPES} used={props.usedStereotypes}
          onChange={stereotypes => props.update({ stereotypes: stereotypes || undefined })} />
        {!analysis && <Field title="Template parameters" mono value={c.templateParameters} placeholder="T, K" onChange={templateParameters => props.update({ templateParameters })} />}
      </div>
      {!analysis && <UMLAccessModifiersContainer value={c.visibility} onChange={visibility => props.update({ visibility })} />}
      <div className="grid grid-cols-2 gap-x-3">
        <CheckBox title="Abstract" notation="{abstract}" hint="Name in italics + {abstract}" checked={!!c.isAbstract} onChange={isAbstract => props.update({ isAbstract })} />
        {!analysis && <CheckBox title="Leaf (final)" notation="{leaf}" hint="{leaf}: cannot be specialized" checked={!!c.isLeaf} onChange={isLeaf => props.update({ isLeaf })} />}
        <CheckBox title="Hide attributes" checked={!!c.hideAttributes} onChange={hideAttributes => props.update({ hideAttributes })} />
        <CheckBox title="Hide operations" checked={!!c.hideOperations} onChange={hideOperations => props.update({ hideOperations })} />
      </div>
    </>
  );

  return (
    <PanelShell title={kindLabel} subtitle={c.name} onClose={props.onClose} actions={actions} header={header}>
      <div className="sticky top-0 z-10 bg-[var(--ui-surface)]">
        <Navbar>
          {(isEnum || c.literals.length > 0) &&
            <NavItem title="Literals" count={c.literals.length} onClick={() => setTab('literals')} isActive={tab === 'literals'} />}
          <NavItem title="Attributes" count={c.attributes.length} onClick={() => setTab('attributes')} isActive={tab === 'attributes'} />
          <NavItem title="Operations" count={c.methods.length} onClick={() => setTab('operations')} isActive={tab === 'operations'} />
          <NavItem title="Constraints" count={constraints.length} onClick={() => setTab('constraints')} isActive={tab === 'constraints'} />
          <NavItem title="Links" count={related.length} onClick={() => setTab('relationships')} isActive={tab === 'relationships'} />
        </Navbar>
      </div>

      {tab === 'attributes' && (
        <div className={tabBody}>
          <Button title="Add attribute" onClick={() => {
            const attr = createAttribute({ name: `attribute${c.attributes.length + 1}` });
            setNewestId(attr.id);
            props.update({ attributes: [...c.attributes, attr] });
          }} />
          {c.attributes.length === 0 && <Empty>No attributes yet.</Empty>}
          {c.attributes.map((attr, i) => (
            <UMLAttributeContainer key={attr.id}
              attr={attr}
              defaultExpanded={attr.id === newestId}
              onChange={patch => props.update({ attributes: c.attributes.map(a => (a.id === attr.id ? { ...a, ...patch } : a)) })}
              onDelete={() => props.update({ attributes: c.attributes.filter(a => a.id !== attr.id) })}
              onMoveUp={i > 0 ? () => props.update({ attributes: move(c.attributes, i, -1) }) : undefined}
              onMoveDown={i < c.attributes.length - 1 ? () => props.update({ attributes: move(c.attributes, i, 1) }) : undefined} />
          ))}
        </div>
      )}

      {tab === 'operations' && (
        <div className={tabBody}>
          <Button title="Add operation" onClick={() => {
            const op = createOperation({ name: `operation${c.methods.length + 1}` });
            setNewestId(op.id);
            props.update({ methods: [...c.methods, op] });
          }} />
          {c.methods.length === 0 && <Empty>No operations yet.</Empty>}
          {c.methods.map((op, i) => (
            <UMLMethodContainer key={op.id}
              operation={op}
              ownerName={c.name}
              defaultExpanded={op.id === newestId}
              onChange={patch => props.update({ methods: c.methods.map(m => (m.id === op.id ? { ...m, ...patch } : m)) })}
              onDelete={() => props.update({ methods: c.methods.filter(m => m.id !== op.id) })}
              onMoveUp={i > 0 ? () => props.update({ methods: move(c.methods, i, -1) }) : undefined}
              onMoveDown={i < c.methods.length - 1 ? () => props.update({ methods: move(c.methods, i, 1) }) : undefined} />
          ))}
        </div>
      )}

      {tab === 'literals' && (
        <div className={tabBody}>
          <Button title="Add literal" onClick={() => props.update({ literals: [...c.literals, createLiteral(`LITERAL_${c.literals.length + 1}`)] })} />
          {c.literals.length === 0 && <Empty>No literals yet.</Empty>}
          {c.literals.map((lit, i) => (
            <div key={lit.id} className="flex flex-row items-center gap-1">
              <input className="input input-mono grow" aria-label={`Literal ${i + 1}`} value={lit.name} spellCheck={false}
                aria-invalid={!lit.name.trim() || undefined}
                onChange={e => props.update({ literals: c.literals.map(l => (l.id === lit.id ? { ...l, name: e.currentTarget.value } : l)) })} />
              <button type="button" className="icon-btn" title="Move up" disabled={i === 0}
                onClick={() => props.update({ literals: move(c.literals, i, -1) })}><ArrowUp size={14} /></button>
              <button type="button" className="icon-btn" title="Move down" disabled={i === c.literals.length - 1}
                onClick={() => props.update({ literals: move(c.literals, i, 1) })}><ArrowDown size={14} /></button>
              <button type="button" className="icon-btn danger" title="Delete literal"
                onClick={() => props.update({ literals: c.literals.filter(l => l.id !== lit.id) })}><TrashIcon size={14} /></button>
            </div>
          ))}
        </div>
      )}

      {tab === 'constraints' && (
        <div className={tabBody}>
          <p className="hint-text">
            Shown as <code>{'{name: expression}'}</code> in a “constraints” compartment, e.g. <code>{'{radius > 0}'}</code>. OCL or plain text.
          </p>
          <Button title="Add constraint" onClick={() => props.update({ constraints: [...constraints, createConstraint()] })} />
          {constraints.map(con => (
            <div key={con.id} className="row flex flex-col gap-2 p-3">
              <div className="flex flex-row items-end gap-2">
                <Field className="grow" title="Name (optional)" value={con.name}
                  onChange={v => props.update({ constraints: constraints.map(x => (x.id === con.id ? { ...x, name: v } : x)) })} />
                <button type="button" className="icon-btn danger mb-0.5" title="Delete constraint"
                  onClick={() => props.update({ constraints: constraints.filter(x => x.id !== con.id) })}><TrashIcon size={14} /></button>
              </div>
              <Field title="Expression" mono value={con.body} invalid={!con.body.trim()} placeholder="radius > 0"
                onChange={body => props.update({ constraints: constraints.map(x => (x.id === con.id ? { ...x, body } : x)) })} />
            </div>
          ))}
        </div>
      )}

      {tab === 'relationships' && (
        <div className={tabBody}>
          <div className="row flex flex-col gap-2 p-3">
            <div className="section-title">New relationship</div>
            <div className="grid grid-cols-2 gap-2">
              <Select<UMLRelationshipKind> title="Kind" value={relKind}
                options={(props.relationshipKinds ?? RELATIONSHIP_KINDS.map(k => k.kind)).filter(k => k !== 'anchor').map(k => ({ value: k, label: relationshipMeta(k).label }))}
                onChange={setRelKind} />
              <Select title="Target" value={relTarget}
                options={[{ value: props.node.id, label: `${c.name || 'this'} (self)` }, ...others.map(n => ({ value: n.id, label: nodeName(n) }))]}
                onChange={setRelTarget} />
            </div>
            <button type="button" className="btn btn-primary w-full" onClick={() => props.onAddRelationship(relTarget, relKind)}>Create relationship</button>
          </div>
          {related.length === 0 && <Empty>No relationships yet. Drag from a dot on the class border onto another element.</Empty>}
          {related.map(e => {
            const outgoing = e.source === props.node.id;
            const other = byId.get(outgoing ? e.target : e.source);
            const meta = relationshipMeta(e.data?.kind ?? 'association');
            return (
              <div key={e.id} className="row row-head !cursor-default gap-2 !pr-2 text-[13px]">
                <button type="button" className="min-w-0 grow truncate text-left cursor-pointer hover:underline" onClick={() => props.onSelectEdge(e.id)}>
                  <span className="font-medium text-[var(--ui-text)]">{meta.label}</span>
                  {e.data?.name ? <span className="text-[var(--ui-muted)]"> · {e.data.name}</span> : null}
                </button>
                <span className="text-[var(--ui-muted)]" title={outgoing ? 'Outgoing' : 'Incoming'}>{outgoing ? '→' : '←'}</span>
                <button type="button" className="max-w-[40%] truncate font-medium text-[var(--ui-accent)] cursor-pointer hover:underline"
                  onClick={() => other && props.onSelectNode(other.id)}>
                  {other?.id === props.node.id ? 'self' : nodeName(other)}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </PanelShell>
  );
};

export default UMLClassComponent;
