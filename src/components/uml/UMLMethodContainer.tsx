import { useState } from "react";
import { Button, CheckBox, Field, LabelSmall, TabContainer, UMLAccessModifiersContainer, UMLParameterContainer } from "..";
import { createParameter, operationToString, type UMLOperation, type UMLParameter } from "../../api/Uml";
import { isValidMultiplicity } from "../../api/Validation";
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
  const o = props.operation;

  const updateParam = (id: string, patch: Partial<UMLParameter>) =>
    props.onChange({ parameters: o.parameters.map(p => (p.id === id ? { ...p, ...patch } : p)) });

  return (
    <TabContainer isExpanded={isExpanded} onToggleExpand={setExpanded}>
      {isExpanded ? (
        <div className="flex flex-col">
          <Field title="Name" value={o.name} invalid={!o.name.trim()} onChange={name => props.onChange({ name })} />
          <div className="grid grid-cols-2 gap-x-3">
            <Field title="Return type" value={o.returnType} list="uml-types" onChange={returnType => props.onChange({ returnType })} />
            <Field title="Return multiplicity" value={o.returnMultiplicity} list="uml-multiplicities"
              invalid={!isValidMultiplicity(o.returnMultiplicity)} onChange={returnMultiplicity => props.onChange({ returnMultiplicity })} />
          </div>
          <Field title="Properties (e.g. redefines x, ordered)" value={o.modifiers} onChange={modifiers => props.onChange({ modifiers })} />
          <div className="grid grid-cols-3 mt-1">
            <CheckBox title="Static" hint="Shown underlined" checked={!!o.isStatic} onChange={isStatic => props.onChange({ isStatic })} />
            <CheckBox title="Abstract" hint="Shown in italics" checked={!!o.isAbstract} onChange={isAbstract => props.onChange({ isAbstract })} />
            <CheckBox title="Query" hint="Adds {query}: no side effects" checked={!!o.isQuery} onChange={isQuery => props.onChange({ isQuery })} />
          </div>
          <UMLAccessModifiersContainer value={o.visibility} onChange={visibility => props.onChange({ visibility })} />
          <LabelSmall title="Parameters" />
          {o.parameters.length > 0 && (
            <div className="flex flex-col gap-1 p-1 rounded border-2 border-sky-400 my-1">
              {o.parameters.map(param => (
                <UMLParameterContainer key={param.id}
                  parameter={param}
                  onChange={patch => updateParam(param.id, patch)}
                  onDelete={() => props.onChange({ parameters: o.parameters.filter(p => p.id !== param.id) })} />
              ))}
            </div>
          )}
          <div className="py-1">
            <Button title="Add parameter"
              onClick={() => props.onChange({ parameters: [...o.parameters, createParameter({ name: `param${o.parameters.length + 1}` })] })} />
          </div>
          <ItemActions onDelete={props.onDelete} onMoveUp={props.onMoveUp} onMoveDown={props.onMoveDown} />
        </div>
      ) : (
        <code className={`text-xs text-gray-700 dark:text-gray-200 cursor-pointer truncate ${o.isStatic ? 'underline' : ''} ${o.isAbstract ? 'italic' : ''}`}
          onClick={() => setExpanded(true)}>
          {o.name.trim() ? operationToString(o) : <span className="text-red-500">unnamed operation</span>}
        </code>
      )}
    </TabContainer>
  );
};

export default UMLMethodContainer;
