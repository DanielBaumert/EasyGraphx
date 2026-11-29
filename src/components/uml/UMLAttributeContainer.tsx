import { useState } from "react";
import { CheckBox, Field, TabContainer, UMLAccessModifiersContainer } from "..";
import { attributeToString, type UMLAttribute } from "../../api/Uml";
import { isValidMultiplicity } from "../../api/Validation";
import ItemActions from "./ItemActions";
import { useAnalysis } from "../reactflow/DiagramContext";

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
  // OOA: name, multiplicity, static and derived only; the design details are kept but not edited here.
  const analysis = useAnalysis();

  return (
    <TabContainer isExpanded={isExpanded} onToggleExpand={setExpanded}
      actions={<ItemActions onDelete={props.onDelete} onMoveUp={props.onMoveUp} onMoveDown={props.onMoveDown} />}
      summary={a.name.trim()
        ? <span className={a.isStatic ? 'underline' : ''}>{attributeToString(a, analysis)}</span>
        : <span className="text-[var(--ui-danger)]">unnamed attribute</span>}>
      <Field title="Name" value={a.name} invalid={!a.name.trim()} autoFocus={props.defaultExpanded} onChange={name => props.onChange({ name })} />
      <div className={analysis ? '' : 'grid grid-cols-2 gap-2'}>
        {!analysis && <Field title="Type" mono value={a.type} list="uml-types" onChange={type => props.onChange({ type })} />}
        <Field title="Multiplicity" mono value={a.multiplicity} list="uml-multiplicities" placeholder="1"
          invalid={!isValidMultiplicity(a.multiplicity)} onChange={multiplicity => props.onChange({ multiplicity })} />
      </div>
      {!analysis && <Field title="Default value" mono value={a.defaultValue} onChange={defaultValue => props.onChange({ defaultValue })} />}
      {!analysis && <UMLAccessModifiersContainer value={a.visibility} onChange={visibility => props.onChange({ visibility })} />}
      <div className="grid grid-cols-2 gap-x-3">
        <CheckBox title="Static" notation={<u>x</u>} hint="Shown underlined" checked={!!a.isStatic} onChange={isStatic => props.onChange({ isStatic })} />
        <CheckBox title="Derived" notation="/x" hint="Shown with a leading /" checked={!!a.isDerived} onChange={isDerived => props.onChange({ isDerived })} />
        {!analysis && <>
        <CheckBox title="Read only" notation="{readOnly}" hint="Adds {readOnly}" checked={!!a.isReadOnly} onChange={isReadOnly => props.onChange({ isReadOnly })} />
        <CheckBox title="Ordered" notation="{ordered}" hint="Adds {ordered}" checked={!!a.isOrdered} onChange={isOrdered => props.onChange({ isOrdered })} />
        <CheckBox title="Unique" notation="{unique}" hint="Adds {unique}" checked={!!a.isUnique} onChange={isUnique => props.onChange({ isUnique })} />
        <CheckBox title="ID" notation="{id}" hint="Part of the identity of the owning classifier" checked={!!a.isID} onChange={isID => props.onChange({ isID })} />
        </>}
      </div>
    </TabContainer>
  );
};

export default UMLAttributeContainer;
