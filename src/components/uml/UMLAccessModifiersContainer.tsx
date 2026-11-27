import { UMLVisibility } from "../../api/Uml";

type UMLAccessModifiersContainerProps = {
  value?: UMLVisibility;
  onChange: (visibility?: UMLVisibility) => void;
  title?: string;
};

const OPTIONS: { value: UMLVisibility; label: string }[] = [
  { value: UMLVisibility.Public, label: 'public' },
  { value: UMLVisibility.Private, label: 'private' },
  { value: UMLVisibility.Protected, label: 'protected' },
  { value: UMLVisibility.Package, label: 'package' },
];

/** Visibility picker as a segmented control — clicking the active entry clears it (visibility unspecified). */
const UMLAccessModifiersContainer = (props: UMLAccessModifiersContainerProps) => (
  <div className="flex flex-col">
    <span className="field-label">{props.title ?? 'Visibility'}</span>
    <div className="seg" role="group" aria-label={props.title ?? 'Visibility'}>
      {OPTIONS.map(o => (
        <button key={o.value} type="button" className="seg-item" aria-pressed={props.value === o.value}
          title={props.value === o.value ? 'Click again to leave the visibility unspecified' : undefined}
          onClick={() => props.onChange(props.value === o.value ? undefined : o.value)}>
          <span className="sym">{o.value}</span>{o.label}
        </button>
      ))}
    </div>
  </div>
);

export default UMLAccessModifiersContainer;
