import { Field } from "..";
import type { PackageNode } from "../../api/Storage";
import { PACKAGE_STEREOTYPES, type UMLPackage } from "../../api/Uml";
import StereotypeField from "../basic/StereotypeField";
import { TrashIcon } from "../basic/Icons";
import PanelShell from "./PanelShell";

type Props = {
  node: PackageNode;
  update: (patch: Partial<UMLPackage>) => void;
  onDelete: () => void;
  onClose: () => void;
  usedStereotypes?: string[];
};

export default function UMLPackageComponent(props: Props) {
  return (
    <PanelShell title="Package" subtitle={props.node.data.name} onClose={props.onClose}
      actions={<button type="button" className="icon-btn danger" title="Delete (Del)" onClick={props.onDelete}><TrashIcon /></button>}
      header={
        <>
          <Field title="Name" value={props.node.data.name} invalid={!props.node.data.name.trim()} onChange={name => props.update({ name })} />
          <StereotypeField value={props.node.data.stereotypes} catalogue={PACKAGE_STEREOTYPES} used={props.usedStereotypes}
            onChange={stereotypes => props.update({ stereotypes: stereotypes || undefined })} />
          <p className="hint-text">Resize with the handles. Elements lying completely inside the package move together with it.</p>
        </>
      } />
  );
}
