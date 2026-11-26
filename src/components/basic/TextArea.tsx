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
    <div className="flex flex-col w-full mt-2">
      <label htmlFor={id} className="text-xs text-gray-500 dark:text-gray-400 select-none">{props.title}</label>
      <textarea id={id} value={props.value} rows={props.rows ?? 6}
        onChange={e => props.onChange(e.currentTarget.value)}
        className="mt-0.5 w-full rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#2c2c2c] p-2 text-sm font-mono text-gray-900 dark:text-white focus:outline-none focus:border-sky-500" />
    </div>
  );
}
