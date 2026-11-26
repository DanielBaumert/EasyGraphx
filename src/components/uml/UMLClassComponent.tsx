import { useState } from "react";
import {
  Button, CheckBox, Field, IconCrossDelete, LabelSmall, NavItem, Navbar, Select, UMLAccessModifiersContainer,
  UMLAttributeContainer, UMLMethodContainer,
} from "..";
import type { ClassNode, UMLFlowEdge, UMLFlowNode } from "../../api/Storage";
import {
  CLASSIFIER_KINDS, RELATIONSHIP_KINDS, createAttribute, createConstraint, createLiteral, createOperation, relationshipMeta,
  type UMLClass, type UMLClassifierKind, type UMLRelationshipKind,
} from "../../api/Uml";
import PanelShell from "./PanelShell";
import { dangerBtn, move, smallBtn } from "./panelUtils";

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
};

const tabContent = "flex flex-col overflow-hidden min-h-0 bg-white dark:bg-[#3e3e3e] rounded-b border-2 border-t-0 border-sky-400 p-2 shadow";

function nodeName(n?: UMLFlowNode): string {
  if (!n) return '?';
  if (n.type === 'class' || n.type === 'package') return n.data.name || '(unnamed)';
  return 'Note';
}

const UMLClassComponent = (props: UMLClassComponentProps) => {
  const c = props.node.data;
  const isEnum = c.kind === 'enumeration';
  const [tab, setTab] = useState<Tab>(isEnum ? 'literals' : 'attributes');
  const [newestId, setNewestId] = useState<string>();
  const [relKind, setRelKind] = useState<UMLRelationshipKind>('association');
  const others = props.nodes.filter(n => n.id !== props.node.id && n.type !== 'note');
  const [relTarget, setRelTarget] = useState<string>(props.node.id);

  const constraints = c.constraints ?? [];
  const related = props.edges.filter(e => e.source === props.node.id || e.target === props.node.id);
  const byId = new Map(props.nodes.map(n => [n.id, n]));

  const header = (
    <>
      <Select<UMLClassifierKind> title="Kind" value={c.kind}
        options={CLASSIFIER_KINDS.map(k => ({ value: k.kind, label: k.label }))}
        onChange={kind => props.update({ kind, ...(kind === 'enumeration' && c.literals.length === 0 ? { literals: [createLiteral('VALUE')] } : {}) })} />
      <Field title="Name" value={c.name} invalid={!c.name.trim()} onChange={name => props.update({ name })} />
      <Field title="Stereotypes (comma separated)" value={c.stereotypes} list="uml-stereotypes" onChange={stereotypes => props.update({ stereotypes })} />
      <Field title="Template parameters (e.g. T, K)" value={c.templateParameters} onChange={templateParameters => props.update({ templateParameters })} />
      <div className="grid grid-cols-2 mt-1">
        <CheckBox title="Abstract" hint="Name in italics + {abstract}" checked={!!c.isAbstract} onChange={isAbstract => props.update({ isAbstract })} />
        <CheckBox title="Leaf (final)" hint="{leaf}: cannot be specialized" checked={!!c.isLeaf} onChange={isLeaf => props.update({ isLeaf })} />
        <CheckBox title="Hide attributes" checked={!!c.hideAttributes} onChange={hideAttributes => props.update({ hideAttributes })} />
        <CheckBox title="Hide operations" checked={!!c.hideOperations} onChange={hideOperations => props.update({ hideOperations })} />
      </div>
      <UMLAccessModifiersContainer value={c.visibility} onChange={visibility => props.update({ visibility })} />
      <div className="flex flex-row gap-2 mt-2 mb-1">
        <button type="button" className={`${smallBtn} grow`} onClick={props.onDuplicate}>Duplicate</button>
        <button type="button" className={`${dangerBtn} grow`} onClick={props.onDelete}>Delete classifier</button>
      </div>
    </>
  );

  return (
    <PanelShell title="Classifier" onClose={props.onClose} header={header}>
      <div className="relative flex flex-col overflow-hidden min-h-0">
        <Navbar>
          {(isEnum || c.literals.length > 0) &&
            <NavItem title={`Literals (${c.literals.length})`} onClick={() => setTab('literals')} isActive={tab === 'literals'} />}
          <NavItem title={`Attrib. (${c.attributes.length})`} onClick={() => setTab('attributes')} isActive={tab === 'attributes'} />
          <NavItem title={`Ops (${c.methods.length})`} onClick={() => setTab('operations')} isActive={tab === 'operations'} />
          <NavItem title={`Constraints (${constraints.length})`} onClick={() => setTab('constraints')} isActive={tab === 'constraints'} />
          <NavItem title={`Relations (${related.length})`} onClick={() => setTab('relationships')} isActive={tab === 'relationships'} />
        </Navbar>

        {tab === 'attributes' && (
          <div className={tabContent}>
            <div className="pb-2">
              <Button title="Add attribute" onClick={() => {
                const attr = createAttribute({ name: `attribute${c.attributes.length + 1}` });
                setNewestId(attr.id);
                props.update({ attributes: [...c.attributes, attr] });
              }} />
            </div>
            <div className="overflow-y-auto flex flex-col gap-1">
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
          </div>
        )}

        {tab === 'operations' && (
          <div className={tabContent}>
            <div className="pb-2">
              <Button title="Add operation" onClick={() => {
                const op = createOperation({ name: `operation${c.methods.length + 1}` });
                setNewestId(op.id);
                props.update({ methods: [...c.methods, op] });
              }} />
            </div>
            <div className="overflow-y-auto flex flex-col gap-1">
              {c.methods.map((op, i) => (
                <UMLMethodContainer key={op.id}
                  operation={op}
                  defaultExpanded={op.id === newestId}
                  onChange={patch => props.update({ methods: c.methods.map(m => (m.id === op.id ? { ...m, ...patch } : m)) })}
                  onDelete={() => props.update({ methods: c.methods.filter(m => m.id !== op.id) })}
                  onMoveUp={i > 0 ? () => props.update({ methods: move(c.methods, i, -1) }) : undefined}
                  onMoveDown={i < c.methods.length - 1 ? () => props.update({ methods: move(c.methods, i, 1) }) : undefined} />
              ))}
            </div>
          </div>
        )}

        {tab === 'literals' && (
          <div className={tabContent}>
            <div className="pb-2">
              <Button title="Add literal" onClick={() => props.update({ literals: [...c.literals, createLiteral(`LITERAL_${c.literals.length + 1}`)] })} />
            </div>
            <div className="overflow-y-auto flex flex-col gap-1 pr-1">
              {c.literals.map((lit, i) => (
                <div key={lit.id} className="flex flex-row items-end gap-1">
                  <Field title={`Literal ${i + 1}`} value={lit.name} invalid={!lit.name.trim()}
                    onChange={name => props.update({ literals: c.literals.map(l => (l.id === lit.id ? { ...l, name } : l)) })} />
                  <button type="button" className={smallBtn} title="Move up" disabled={i === 0}
                    onClick={() => props.update({ literals: move(c.literals, i, -1) })}>↑</button>
                  <button type="button" className="group p-1 cursor-pointer" title="Delete literal"
                    onClick={() => props.update({ literals: c.literals.filter(l => l.id !== lit.id) })}>
                    <IconCrossDelete />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'constraints' && (
          <div className={tabContent}>
            <p className="text-xs text-gray-500 dark:text-gray-400 pb-2">
              Shown as <code>{'{name: expression}'}</code> in a “constraints” compartment, e.g. <code>{'{radius > 0}'}</code> (OCL or plain text).
            </p>
            <div className="pb-2">
              <Button title="Add constraint" onClick={() => props.update({ constraints: [...constraints, createConstraint()] })} />
            </div>
            <div className="overflow-y-auto flex flex-col gap-1 pr-1">
              {constraints.map(con => (
                <div key={con.id} className="flex flex-row items-end gap-2">
                  <div className="w-1/3">
                    <Field title="Name (optional)" value={con.name}
                      onChange={v => props.update({ constraints: constraints.map(x => (x.id === con.id ? { ...x, name: v } : x)) })} />
                  </div>
                  <Field title="Expression" value={con.body} invalid={!con.body.trim()}
                    onChange={body => props.update({ constraints: constraints.map(x => (x.id === con.id ? { ...x, body } : x)) })} />
                  <button type="button" className="group p-1 cursor-pointer" title="Delete constraint"
                    onClick={() => props.update({ constraints: constraints.filter(x => x.id !== con.id) })}>
                    <IconCrossDelete />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'relationships' && (
          <div className={tabContent}>
            <LabelSmall title="New relationship from this classifier" />
            <div className="grid grid-cols-2 gap-x-2">
              <Select<UMLRelationshipKind> title="Kind" value={relKind}
                options={RELATIONSHIP_KINDS.filter(k => k.kind !== 'anchor').map(k => ({ value: k.kind, label: k.label }))}
                onChange={setRelKind} />
              <Select title="Target" value={relTarget}
                options={[{ value: props.node.id, label: `${c.name || 'this'} (self)` }, ...others.map(n => ({ value: n.id, label: nodeName(n) }))]}
                onChange={setRelTarget} />
            </div>
            <div className="py-2">
              <Button title="Add relationship" onClick={() => props.onAddRelationship(relTarget, relKind)} />
            </div>
            <div className="overflow-y-auto flex flex-col gap-1">
              {related.length === 0 && <span className="text-xs text-gray-500 dark:text-gray-400">No relationships yet. Drag from a dot on the class border onto another element, or add one above.</span>}
              {related.map(e => {
                const outgoing = e.source === props.node.id;
                const other = byId.get(outgoing ? e.target : e.source);
                const meta = relationshipMeta(e.data?.kind ?? 'association');
                return (
                  <div key={e.id} className="flex flex-row items-center gap-2 rounded border border-gray-300 dark:border-gray-500 px-2 py-1 text-sm text-gray-800 dark:text-gray-100">
                    <button type="button" className="grow text-left cursor-pointer hover:text-sky-500" onClick={() => props.onSelectEdge(e.id)}>
                      <span className="font-medium">{meta.label}</span>{' '}
                      <span className="text-gray-500 dark:text-gray-400">{outgoing ? '→' : '←'}</span>{' '}
                      {e.data?.name ? <em>{e.data.name} </em> : null}
                    </button>
                    <button type="button" className="text-xs underline cursor-pointer hover:text-sky-500" onClick={() => other && props.onSelectNode(other.id)}>
                      {other?.id === props.node.id ? 'self' : nodeName(other)}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </PanelShell>
  );
};

export default UMLClassComponent;
