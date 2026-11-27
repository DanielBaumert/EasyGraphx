type LabelProps = {
  title: string;
};

/** Section heading inside the inspector. */
const LabelSmall = (props: LabelProps) => <div className="section-title">{props.title}</div>;

export default LabelSmall;
