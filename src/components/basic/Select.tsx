import { useId } from 'react';

type SelectProps<T extends string> = {
  title: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  className?: string;
};

export default function Select<T extends string>(props: SelectProps<T>) {
  const id = useId();
  return (
    <div className={`flex min-w-0 flex-col ${props.className ?? ''}`}>
      <label htmlFor={id} className="field-label">{props.title}</label>
      <select id={id} value={props.value} className="input"
        onChange={e => props.onChange(e.currentTarget.value as T)}>
        {props.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}
