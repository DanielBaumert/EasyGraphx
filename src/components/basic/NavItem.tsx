type NavbarItemProps = {
  title: string;
  count?: number;
  onClick: () => void;
  isActive: boolean;
};

const NavItem = (props: NavbarItemProps) => (
  <button type="button" role="tab" className="tab" aria-selected={props.isActive} onClick={props.onClick}>
    {props.title}
    {props.count !== undefined && <span className="count">{props.count}</span>}
  </button>
);

export default NavItem;
