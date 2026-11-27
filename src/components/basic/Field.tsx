import { useId } from 'react';

type FieldProps = {
  title: string;
  value?: string;
  onChange: (value: string) => void;
  /** id of a <datalist> with suggestions */
  list?: string;
  placeholder?: string;
  invalid?: boolean;
  autoFocus?: boolean;
  /** Monospace input, for UML notation such as types and expressions. */
  mono?: boolean;
  className?: string;
};

/** Labelled text input. Controlled. */
export default function Field(props: FieldProps) {
  const id = useId();
  return (
    <div className={`flex min-w-0 flex-col ${props.className ?? ''}`}>
      <label htmlFor={id} className="field-label">{props.title}</label>
      <input id={id}
        className={`input ${props.mono ? 'input-mono' : ''}`}
        value={props.value ?? ''}
        list={props.list}
        autoFocus={props.autoFocus}
        placeholder={props.placeholder}
        aria-invalid={props.invalid || undefined}
        spellCheck={false}
        onChange={e => props.onChange(e.currentTarget.value)} />
    </div>
  );
}
