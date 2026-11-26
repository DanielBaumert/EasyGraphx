import { useState } from "react";
import { CheckBox, Field, TabContainer, UMLAccessModifiersContainer } from "..";
import { attributeToString, type UMLAttribute } from "../../api/Uml";
import { isValidMultiplicity } from "../../api/Validation";
import ItemActions from "./ItemActions";

type UMLAttributeProps = {
  attr: UMLAttribute;
  onChange: (patch: Partial<UMLAttribute>) => void;
  onDelete: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  defaultExpanded?: boolean;
};

const UMLAttributeContainer = (props: UMLAttributeProps) => {
  const [isExpanded, setExpanded] = useState<boolean>(props.defaultExpanded ?? false);
  const a = props.attr;

  return (
    <TabContainer isExpanded={isExpanded} onToggleExpand={setExpanded}>
      {isExpanded ? (
        <div className="flex flex-col">
          <Field title="Name" value={a.name} invalid={!a.name.trim()} onChange={name => props.onChange({ name })} />
          <div className="grid grid-cols-2 gap-x-3">
            <Field title="Type" value={a.type} list="uml-types" onChange={type => props.onChange({ type })} />
            <Field title="Multiplicity" value={a.multiplicity} list="uml-multiplicities"
              invalid={!isValidMultiplicity(a.multiplicity)} onChange={multiplicity => props.onChange({ multiplicity })} />
          </div>
          <Field title="Default value" value={a.defaultValue} onChange={defaultValue => props.onChange({ defaultValue })} />
          <Field title="Modifiers (e.g. ordered, unique, id)" value={a.modifiers} onChange={modifiers => props.onChange({ modifiers })} />
          <div className="grid grid-cols-3 mt-1">
            <CheckBox title="Static" hint="Shown underlined" checked={!!a.isStatic} onChange={isStatic => props.onChange({ isStatic })} />
            <CheckBox title="Derived" hint="Shown with a leading /" checked={!!a.isDerived} onChange={isDerived => props.onChange({ isDerived })} />
            <CheckBox title="Read only" hint="Adds {readOnly}" checked={!!a.isReadOnly} onChange={isReadOnly => props.onChange({ isReadOnly })} />
          </div>
          <UMLAccessModifiersContainer value={a.visibility} onChange={visibility => props.onChange({ visibility })} />
          <ItemActions onDelete={props.onDelete} onMoveUp={props.onMoveUp} onMoveDown={props.onMoveDown} />
        </div>
      ) : (
        <code className={`text-xs text-gray-700 dark:text-gray-200 cursor-pointer truncate ${a.isStatic ? 'underline' : ''}`}
          onClick={() => setExpanded(true)}>
          {a.name.trim() ? attributeToString(a) : <span className="text-red-500">unnamed attribute</span>}
        </code>
      )}
    </TabContainer>
  );
};

export default UMLAttributeContainer;
