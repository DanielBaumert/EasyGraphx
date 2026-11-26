import { CheckBox, LabelSmall } from "..";
import { UMLVisibility, VISIBILITY_LABELS } from "../../api/Uml";

type UMLAccessModifiersContainerProps = {
  value?: UMLVisibility;
  onChange: (visibility?: UMLVisibility) => void;
};

const ORDER: UMLVisibility[] = [UMLVisibility.Public, UMLVisibility.Private, UMLVisibility.Protected, UMLVisibility.Package];

/** Visibility picker — clicking the active entry clears it (visibility unspecified). */
const UMLAccessModifiersContainer = (props: UMLAccessModifiersContainerProps) => (
  <>
    <LabelSmall title="Visibility" />
    <div className="grid grid-cols-2 gap-x-3">
      {ORDER.map(v => (
        <CheckBox key={v}
          title={VISIBILITY_LABELS[v]}
          checked={props.value === v}
          onChange={() => props.onChange(props.value === v ? undefined : v)} />
      ))}
    </div>
  </>
);

export default UMLAccessModifiersContainer;
