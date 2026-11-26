import { useId } from 'react';

type RadioProps = {
  groupName: string;
  title: string;
  checked: boolean;
  onChange: () => void;
  hint?: string;
};

export default function Radio(props: RadioProps) {
  const id = useId();
  return (
    <div className="flex items-center p-1 rounded hover:shadow dark:hover:bg-[#333333] group cursor-pointer" title={props.hint}>
      <input id={id} className="w-3.5 h-3.5 accent-sky-500 cursor-pointer"
        onChange={props.onChange} type="radio" name={props.groupName} checked={props.checked} />
      <label htmlFor={id} className="pl-2 text-sm text-gray-900 dark:text-white w-full select-none cursor-pointer">{props.title}</label>
    </div>
  );
}
