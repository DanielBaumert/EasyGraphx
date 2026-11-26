import { useState } from "react";
import { Field, IconCrossDelete, IconDropDownArrow, Select } from "..";
import { parameterToString, type UMLParameter, type UMLParameterDirection } from "../../api/Uml";
import { isValidMultiplicity } from "../../api/Validation";

type UMLParameterContainerProps = {
  parameter: UMLParameter;
  onChange: (patch: Partial<UMLParameter>) => void;
  onDelete: () => void;
};

const DIRECTIONS: { value: UMLParameterDirection; label: string }[] = [
  { value: 'in', label: 'in (default)' },
  { value: 'out', label: 'out' },
  { value: 'inout', label: 'inout' },
];

const UMLParameterContainer = (props: UMLParameterContainerProps) => {
  const [isExpanded, setExpanded] = useState(false);
  const p = props.parameter;

  return (
    <div className={`relative rounded ${isExpanded ? "px-2 pb-2 pt-5" : 'p-1 pr-14'} border border-gray-300 dark:border-gray-500`}>
      <div className={`absolute flex flex-row items-center ${isExpanded ? "top-0.5" : "h-full top-0"} right-1 z-20`}>
        <button type="button" title="Delete parameter" className="group p-1 cursor-pointer dark:hover:bg-[#333333]" onClick={props.onDelete}>
          <IconCrossDelete />
        </button>
        <button type="button" title={isExpanded ? 'Collapse' : 'Expand'}
          className={`group cursor-pointer dark:hover:bg-[#333333] ${isExpanded ? 'rotate-180' : ''}`}
          onClick={() => setExpanded(!isExpanded)}>
          <IconDropDownArrow />
        </button>
      </div>
      {isExpanded ? (
        <>
          <Select title="Direction" value={p.direction ?? 'in'} options={DIRECTIONS}
            onChange={d => props.onChange({ direction: d === 'in' ? undefined : d })} />
          <Field title="Name" value={p.name} invalid={!p.name.trim()} onChange={name => props.onChange({ name })} />
          <div className="grid grid-cols-2 gap-x-3">
            <Field title="Type" value={p.type} list="uml-types" onChange={type => props.onChange({ type })} />
            <Field title="Multiplicity" value={p.multiplicity} list="uml-multiplicities"
              invalid={!isValidMultiplicity(p.multiplicity)} onChange={multiplicity => props.onChange({ multiplicity })} />
          </div>
          <Field title="Default value" value={p.defaultValue} onChange={defaultValue => props.onChange({ defaultValue })} />
        </>
      ) : (
        <code className="block text-xs text-gray-700 dark:text-gray-200 truncate cursor-pointer" onClick={() => setExpanded(true)}>
          {p.name.trim() ? parameterToString(p) : <span className="text-red-500">unnamed</span>}
        </code>
      )}
    </div>
  );
};

export default UMLParameterContainer;
