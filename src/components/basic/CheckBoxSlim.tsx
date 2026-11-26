import { useId } from 'react';

type CheckBoxSlimProps = {
  title: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

export default function CheckBoxSlim(props: CheckBoxSlimProps) {
  const id = useId();
  return (
    <div className="flex items-center p-1 rounded hover:shadow w-full">
      <input id={id} className="w-3.5 h-3.5 accent-sky-600"
        onChange={e => props.onChange(e.currentTarget.checked)} type="checkbox" checked={props.checked} />
      <label htmlFor={id} className="pl-2 text-sm text-gray-900 dark:text-white w-full">{props.title}</label>
    </div>
  );
}
