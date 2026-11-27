import { TextArea } from "..";
import type { NoteNode } from "../../api/Storage";
import type { UMLNote } from "../../api/Uml";
import { CopyIcon, TrashIcon } from "../basic/Icons";
import PanelShell from "./PanelShell";

type Props = {
  node: NoteNode;
  update: (patch: Partial<UMLNote>) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onClose: () => void;
};

export default function UMLNoteComponent(props: Props) {
  const firstLine = props.node.data.text.split('\n')[0];
  return (
    <PanelShell title="Comment" subtitle={firstLine || 'Empty note'} onClose={props.onClose}
      actions={
        <>
          <button type="button" className="icon-btn" title="Duplicate (Ctrl+D)" onClick={props.onDuplicate}><CopyIcon /></button>
          <button type="button" className="icon-btn danger" title="Delete (Del)" onClick={props.onDelete}><TrashIcon /></button>
        </>
      }
      header={
        <>
          <TextArea title="Text" value={props.node.data.text} onChange={text => props.update({ text })} rows={8} />
          <p className="hint-text">Connect the note to an element to attach it with a dashed anchor line.</p>
        </>
      } />
  );
}
