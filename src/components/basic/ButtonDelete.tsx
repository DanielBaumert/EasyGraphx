type ButtonDeleteProps = {
  title: string;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
};

const ButtonDelete = (props: ButtonDeleteProps) => (
  <button type="button" className="btn btn-danger w-full" onClick={props.onClick}>{props.title}</button>
);

export default ButtonDelete;
