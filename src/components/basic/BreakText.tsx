type Props = {
  children: string
}

const BreakText = (props: Props) =>
  props.children.split('\n').map((subStr, index) => 
        <p key={index}>{subStr}</p>);

export default BreakText;
