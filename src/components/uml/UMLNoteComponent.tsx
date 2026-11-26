import { CheckBox, TextArea } from "..";
import type { NoteNode } from "../../api/Storage";
import type { UMLNote } from "../../api/Uml";
import PanelShell from "./PanelShell";
import { dangerBtn, smallBtn } from "./panelUtils";

type Props = {
  node: NoteNode;
  update: (patch: Partial<UMLNote>) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onClose: () => void;
};

export default function UMLNoteComponent(props: Props) {
  return (
    <PanelShell title="Comment (note)" onClose={props.onClose} header={
      <>
        <TextArea title="Text" value={props.node.data.text} onChange={text => props.update({ text })} rows={8} />
        <CheckBox title="Constraint (show text in braces { })" checked={!!props.node.data.isConstraint}
          onChange={isConstraint => props.update({ isConstraint })} />
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Connect the note to an element to attach it (dashed anchor line).</p>
        <div className="flex flex-row gap-2 my-2">
          <button type="button" className={`${smallBtn} grow`} onClick={props.onDuplicate}>Duplicate</button>
          <button type="button" className={`${dangerBtn} grow`} onClick={props.onDelete}>Delete note</button>
        </div>
      </>
    } />
  );
}
