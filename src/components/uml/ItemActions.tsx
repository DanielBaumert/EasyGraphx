import { ArrowDown, ArrowUp, TrashIcon } from "../basic/Icons";

type ItemActionsProps = {
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onDelete: () => void;
};

/** Move/delete buttons shown in the header row of a list item. */
export default function ItemActions(props: ItemActionsProps) {
  return (
    <>
      <button type="button" className="icon-btn" disabled={!props.onMoveUp} onClick={props.onMoveUp} title="Move up"><ArrowUp size={14} /></button>
      <button type="button" className="icon-btn" disabled={!props.onMoveDown} onClick={props.onMoveDown} title="Move down"><ArrowDown size={14} /></button>
      <button type="button" className="icon-btn danger" onClick={props.onDelete} title="Delete"><TrashIcon size={14} /></button>
    </>
  );
}
