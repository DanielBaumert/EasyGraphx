import { PlusIcon } from './Icons';

type ButtonProps = {
  title: string;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
};

/** Full-width "add …" button used at the top of the inspector lists. */
const Button = (props: ButtonProps) => (
  <button type="button" className="btn btn-secondary w-full" onClick={props.onClick}>
    <PlusIcon size={14} />{props.title}
  </button>
);

export default Button;
