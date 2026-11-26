type ItemActionsProps = {
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onDelete: () => void;
};

const btn = "px-2 py-0.5 rounded border border-gray-300 dark:border-gray-500 text-xs text-gray-700 dark:text-white cursor-pointer disabled:opacity-30 disabled:cursor-default";

export default function ItemActions(props: ItemActionsProps) {
  return (
    <div className="flex flex-row gap-1 mt-2">
      <button type="button" className={`${btn} hover:bg-sky-500 hover:text-white`} disabled={!props.onMoveUp} onClick={props.onMoveUp} title="Move up">↑</button>
      <button type="button" className={`${btn} hover:bg-sky-500 hover:text-white`} disabled={!props.onMoveDown} onClick={props.onMoveDown} title="Move down">↓</button>
      <button type="button" className={`${btn} grow hover:bg-red-500 hover:text-white`} onClick={props.onDelete}>Delete</button>
    </div>
  );
}
