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
};

/** Text input with a floating label. Controlled. */
export default function Field(props: FieldProps) {
  const id = useId();
  return (
    <div className="relative z-0 w-full mt-3 group">
      <input id={id}
        value={props.value ?? ''}
        list={props.list}
        autoFocus={props.autoFocus}
        onChange={e => props.onChange(e.currentTarget.value)}
        placeholder=" "
        spellCheck={false}
        className={`block mb-1 px-0 w-full text-sm text-gray-900 bg-transparent border-0 border-b-2 appearance-none dark:text-white focus:outline-none focus:ring-0 peer
          ${props.invalid ? 'border-red-500 dark:border-red-500' : 'border-gray-300 dark:border-gray-600 focus:border-sky-600 dark:focus:border-sky-500'}`} />
      <label htmlFor={id}
        className="peer-focus:font-medium select-none absolute text-sm text-gray-500 dark:text-gray-400 duration-300 transform -translate-y-7 scale-75 top-3 -z-10 origin-[0] peer-focus:left-0 peer-focus:text-sky-600 peer-focus:dark:text-sky-500 peer-placeholder-shown:scale-100 peer-placeholder-shown:-translate-y-2.5 peer-focus:scale-75 peer-focus:-translate-y-7">
        {props.title}
      </label>
    </div>
  );
}
