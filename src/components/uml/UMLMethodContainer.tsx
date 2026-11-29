import { useContext, useState } from "react";
import { BehaviourContext, useAnalysis } from "../reactflow/DiagramContext";
import { CheckBox, Field, TabContainer, UMLAccessModifiersContainer, UMLParameterContainer } from "..";
import { createParameter, operationToString, type UMLOperation, type UMLParameter } from "../../api/Uml";
import { isValidMultiplicity } from "../../api/Validation";
import { PlusIcon } from "../basic/Icons";
import ItemActions from "./ItemActions";

type UMLMethodContainerProps = {
  operation: UMLOperation;
  onChange: (patch: Partial<UMLOperation>) => void;
  onDelete: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  defaultExpanded?: boolean;
  /** Name of the owning classifier (title of a new structogram / flowchart). */
  ownerName?: string;
};

/** Links the operation to a structogram or flowchart that implements it (used by the code generator). */
function ImplementationField({ operation: o, ownerName, onChange }: { operation: UMLOperation; ownerName?: string; onChange: (patch: Partial<UMLOperation>) => void }) {
  const link = useContext(BehaviourContext);
  const current = link.behaviours.find(b => b.id === o.implementation);
  const missing = !!o.implementation && !current;
  const title = `${ownerName?.trim() || 'Class'}.${o.name.trim() || 'operation'}`;
  const signature = `${o.name.trim() || 'operation'}(${o.parameters.filter(p => p.direction !== 'return').map(p => p.name).join(', ')})`;
  return (
    <div className="flex flex-col gap-1.5">
      <span className="field-label !mb-0">Implementation</span>
      <div className="flex flex-row items-center gap-1.5">
        <select className="input min-w-0 grow" value={missing ? '#missing' : o.implementation ?? ''} aria-label="Implementation"
          onChange={e => {
            const v = e.currentTarget.value;
            if (v === '#structogram' || v === '#flowchart') onChange({ implementation: link.create(v === '#structogram' ? 'structogram' : 'flowchart', title, signature) || undefined });
            else if (v !== '#missing') onChange({ implementation: v || undefined });
          }}>
          <option value="">None (empty body)</option>
          {missing && <option value="#missing">Missing (deleted)</option>}
          {link.behaviours.some(b => b.kind === 'structogram') && (
            <optgroup label="Structograms">
              {link.behaviours.filter(b => b.kind === 'structogram').map(b => <option key={b.id} value={b.id}>{b.label}</option>)}
            </optgroup>
          )}
          {link.behaviours.some(b => b.kind === 'flowchart') && (
            <optgroup label="Program flowcharts">
              {link.behaviours.filter(b => b.kind === 'flowchart').map(b => <option key={b.id} value={b.id}>{b.label}</option>)}
            </optgroup>
          )}
          <optgroup label="Create">
            <option value="#structogram">+ New structogram…</option>
            <option value="#flowchart">+ New program flowchart…</option>
          </optgroup>
        </select>
        {current && <button type="button" className="btn btn-secondary btn-sm" title="Open the diagram" onClick={() => link.open(current.id)}>Open</button>}
      </div>
      <p className="hint-text">{missing ? 'The linked diagram was deleted.' : 'Generated code takes the method body from it (Code button in the toolbar).'}</p>
    </div>
  );
}

const UMLMethodContainer = (props: UMLMethodContainerProps) => {
  const [isExpanded, setExpanded] = useState<boolean>(props.defaultExpanded ?? false);
  const [newParamId, setNewParamId] = useState<string>();
  const o = props.operation;
  // OOA: an operation is a responsibility (its name); signature and implementation belong to the design.
  const analysis = useAnalysis();

  const updateParam = (id: string, patch: Partial<UMLParameter>) =>
    props.onChange({ parameters: o.parameters.map(p => (p.id === id ? { ...p, ...patch } : p)) });

  return (
    <TabContainer isExpanded={isExpanded} onToggleExpand={setExpanded}
      actions={<ItemActions onDelete={props.onDelete} onMoveUp={props.onMoveUp} onMoveDown={props.onMoveDown} />}
      summary={o.name.trim()
        ? <span className={`${o.isStatic ? 'underline' : ''} ${o.isAbstract ? 'italic' : ''}`}>{operationToString(o, analysis)}</span>
        : <span className="text-[var(--ui-danger)]">unnamed operation</span>}>
      <Field title="Name" value={o.name} invalid={!o.name.trim()} autoFocus={props.defaultExpanded} onChange={name => props.onChange({ name })} />
      {!analysis && <div className="grid grid-cols-2 gap-2">
        <Field title="Return type" mono value={o.returnType} list="uml-types" onChange={returnType => props.onChange({ returnType })} />
        <Field title="Return multiplicity" mono value={o.returnMultiplicity} list="uml-multiplicities"
          invalid={!isValidMultiplicity(o.returnMultiplicity)} onChange={returnMultiplicity => props.onChange({ returnMultiplicity })} />
      </div>}
      {!analysis && <UMLAccessModifiersContainer value={o.visibility} onChange={visibility => props.onChange({ visibility })} />}
      <div className="grid grid-cols-2 gap-x-3">
        <CheckBox title="Static" notation={<u>op()</u>} hint="Shown underlined" checked={!!o.isStatic} onChange={isStatic => props.onChange({ isStatic })} />
        <CheckBox title="Abstract" notation={<i>op()</i>} hint="Shown in italics" checked={!!o.isAbstract} onChange={isAbstract => props.onChange({ isAbstract })} />
        {!analysis && <CheckBox title="Query" notation="{query}" hint="Adds {query}: no side effects" checked={!!o.isQuery} onChange={isQuery => props.onChange({ isQuery })} />}
      </div>
      {!analysis && !o.isAbstract && <ImplementationField operation={o} ownerName={props.ownerName} onChange={props.onChange} />}
      {!analysis && <div className="flex flex-col gap-1.5">
        <div className="flex flex-row items-center justify-between">
          <span className="field-label !mb-0">Parameters</span>
          <button type="button" className="btn btn-ghost btn-sm"
            onClick={() => {
              const param = createParameter({ name: `param${o.parameters.length + 1}` });
              setNewParamId(param.id);
              props.onChange({ parameters: [...o.parameters, param] });
            }}>
            <PlusIcon size={13} />Add
          </button>
        </div>
        {o.parameters.length === 0 && <p className="hint-text">No parameters.</p>}
        {o.parameters.map(param => (
          <UMLParameterContainer key={param.id}
            parameter={param}
            defaultExpanded={param.id === newParamId}
            onChange={patch => updateParam(param.id, patch)}
            onDelete={() => props.onChange({ parameters: o.parameters.filter(p => p.id !== param.id) })} />
        ))}
      </div>}
    </TabContainer>
  );
};

export default UMLMethodContainer;
