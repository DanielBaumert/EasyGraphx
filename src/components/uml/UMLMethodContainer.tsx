import { useState } from "react";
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
};

const UMLMethodContainer = (props: UMLMethodContainerProps) => {
  const [isExpanded, setExpanded] = useState<boolean>(props.defaultExpanded ?? false);
  const [newParamId, setNewParamId] = useState<string>();
  const o = props.operation;

  const updateParam = (id: string, patch: Partial<UMLParameter>) =>
    props.onChange({ parameters: o.parameters.map(p => (p.id === id ? { ...p, ...patch } : p)) });

  return (
    <TabContainer isExpanded={isExpanded} onToggleExpand={setExpanded}
      actions={<ItemActions onDelete={props.onDelete} onMoveUp={props.onMoveUp} onMoveDown={props.onMoveDown} />}
      summary={o.name.trim()
        ? <span className={`${o.isStatic ? 'underline' : ''} ${o.isAbstract ? 'italic' : ''}`}>{operationToString(o)}</span>
        : <span className="text-[var(--ui-danger)]">unnamed operation</span>}>
      <Field title="Name" value={o.name} invalid={!o.name.trim()} autoFocus={props.defaultExpanded} onChange={name => props.onChange({ name })} />
      <div className="grid grid-cols-2 gap-2">
        <Field title="Return type" mono value={o.returnType} list="uml-types" onChange={returnType => props.onChange({ returnType })} />
        <Field title="Return multiplicity" mono value={o.returnMultiplicity} list="uml-multiplicities"
          invalid={!isValidMultiplicity(o.returnMultiplicity)} onChange={returnMultiplicity => props.onChange({ returnMultiplicity })} />
      </div>
      <UMLAccessModifiersContainer value={o.visibility} onChange={visibility => props.onChange({ visibility })} />
      <div className="grid grid-cols-2 gap-x-3">
        <CheckBox title="Static" notation={<u>op()</u>} hint="Shown underlined" checked={!!o.isStatic} onChange={isStatic => props.onChange({ isStatic })} />
        <CheckBox title="Abstract" notation={<i>op()</i>} hint="Shown in italics" checked={!!o.isAbstract} onChange={isAbstract => props.onChange({ isAbstract })} />
        <CheckBox title="Query" notation="{query}" hint="Adds {query}: no side effects" checked={!!o.isQuery} onChange={isQuery => props.onChange({ isQuery })} />
      </div>
      <div className="flex flex-col gap-1.5">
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
      </div>
    </TabContainer>
  );
};

export default UMLMethodContainer;
