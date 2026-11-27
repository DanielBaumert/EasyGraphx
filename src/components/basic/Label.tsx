type LabelProps = {
  title: string;
};

const Label = (props: LabelProps) =>
  <span className="text-sm font-semibold text-[var(--ui-text)] select-none">{props.title}</span>;

export default Label;
