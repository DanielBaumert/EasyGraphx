import type { ReactNode } from 'react';

type CheckBoxProps = {
  title: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: string;
  /** UML notation the option produces, shown muted on the right, e.g. "{abstract}". */
  notation?: ReactNode;
  disabled?: boolean;
};

const Tick = () => (
  <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth={1.75}
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m2 5.25 2 2L8 3" />
  </svg>
);

export default function CheckBox(props: CheckBoxProps) {
  return (
    <label className="check" title={props.hint}>
      <input type="checkbox" checked={props.checked} disabled={props.disabled}
        onChange={e => props.onChange(e.currentTarget.checked)} />
      <span className="check-box" aria-hidden="true"><Tick /></span>
      <span className={props.notation !== undefined ? 'shrink-0' : 'min-w-0 truncate'}>{props.title}</span>
      {props.notation !== undefined && <span className="check-notation">{props.notation}</span>}
    </label>
  );
}
