import { useId } from 'react';

type SelectProps<T extends string> = {
  title: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
};

export default function Select<T extends string>(props: SelectProps<T>) {
  const id = useId();
  return (
    <div className="flex flex-col w-full mt-2">
      <label htmlFor={id} className="text-xs text-gray-500 dark:text-gray-400 select-none">{props.title}</label>
      <select id={id} value={props.value}
        onChange={e => props.onChange(e.currentTarget.value as T)}
        className="mt-0.5 w-full rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#2c2c2c] px-1 py-1 text-sm text-gray-900 dark:text-white focus:outline-none focus:border-sky-500">
        {props.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}
