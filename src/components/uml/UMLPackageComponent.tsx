import { Field } from "..";
import type { PackageNode } from "../../api/Storage";
import type { UMLPackage } from "../../api/Uml";
import PanelShell from "./PanelShell";
import { dangerBtn } from "./panelUtils";

type Props = {
  node: PackageNode;
  update: (patch: Partial<UMLPackage>) => void;
  onDelete: () => void;
  onClose: () => void;
};

export default function UMLPackageComponent(props: Props) {
  return (
    <PanelShell title="Package" onClose={props.onClose} header={
      <>
        <Field title="Name" value={props.node.data.name} invalid={!props.node.data.name.trim()} onChange={name => props.update({ name })} />
        <Field title="Stereotypes (e.g. model, framework)" value={props.node.data.stereotypes} onChange={stereotypes => props.update({ stereotypes })} />
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
          Resize with the handles. Elements lying completely inside the package move together with it.
        </p>
        <div className="flex flex-row gap-2 my-2">
          <button type="button" className={`${dangerBtn} grow`} onClick={props.onDelete}>Delete package</button>
        </div>
      </>
    } />
  );
}
