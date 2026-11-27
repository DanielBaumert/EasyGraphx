import { useState } from "react";
import { Field, Select, TabContainer } from "..";
import { parameterToString, type UMLParameter, type UMLParameterDirection } from "../../api/Uml";
import { isValidMultiplicity } from "../../api/Validation";
import { TrashIcon } from "../basic/Icons";

type UMLParameterContainerProps = {
  parameter: UMLParameter;
  onChange: (patch: Partial<UMLParameter>) => void;
  onDelete: () => void;
  defaultExpanded?: boolean;
};

const DIRECTIONS: { value: UMLParameterDirection; label: string }[] = [
  { value: 'in', label: 'in (default)' },
  { value: 'out', label: 'out' },
  { value: 'inout', label: 'inout' },
];

const UMLParameterContainer = (props: UMLParameterContainerProps) => {
  const [isExpanded, setExpanded] = useState(props.defaultExpanded ?? false);
  const p = props.parameter;

  return (
    <TabContainer isExpanded={isExpanded} onToggleExpand={setExpanded}
      actions={<button type="button" className="icon-btn danger" title="Delete parameter" onClick={props.onDelete}><TrashIcon size={14} /></button>}
      summary={p.name.trim() ? parameterToString(p) : <span className="text-[var(--ui-danger)]">unnamed</span>}>
      <div className="grid grid-cols-[1fr_7rem] gap-2">
        <Field title="Name" value={p.name} invalid={!p.name.trim()} autoFocus={props.defaultExpanded} onChange={name => props.onChange({ name })} />
        <Select title="Direction" value={p.direction ?? 'in'} options={DIRECTIONS}
          onChange={d => props.onChange({ direction: d === 'in' ? undefined : d })} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field title="Type" mono value={p.type} list="uml-types" onChange={type => props.onChange({ type })} />
        <Field title="Multiplicity" mono value={p.multiplicity} list="uml-multiplicities"
          invalid={!isValidMultiplicity(p.multiplicity)} onChange={multiplicity => props.onChange({ multiplicity })} />
      </div>
      <Field title="Default value" mono value={p.defaultValue} onChange={defaultValue => props.onChange({ defaultValue })} />
    </TabContainer>
  );
};

export default UMLParameterContainer;
