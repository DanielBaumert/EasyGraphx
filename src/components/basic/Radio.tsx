type RadioProps = {
  groupName: string;
  title: string;
  checked: boolean;
  onChange: () => void;
  hint?: string;
  disabled?: boolean;
};

export default function Radio(props: RadioProps) {
  return (
    <label className="check" title={props.hint}>
      <input type="radio" name={props.groupName} checked={props.checked} disabled={props.disabled} onChange={props.onChange} />
      <span className="check-box radio" aria-hidden="true" />
      <span className="min-w-0 truncate">{props.title}</span>
    </label>
  );
}
