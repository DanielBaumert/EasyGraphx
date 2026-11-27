import { useId } from 'react';

type TextAreaProps = {
  title: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
};

export default function TextArea(props: TextAreaProps) {
  const id = useId();
  return (
    <div className="flex flex-col">
      <label htmlFor={id} className="field-label">{props.title}</label>
      <textarea id={id} value={props.value} rows={props.rows ?? 6} className="input"
        onChange={e => props.onChange(e.currentTarget.value)} />
    </div>
  );
}
