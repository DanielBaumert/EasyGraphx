type NavbarProps = {
  children: React.ReactNode;
};

/** Tab strip. */
const Navbar = (props: NavbarProps) => <div className="tabs" role="tablist">{props.children}</div>;

export default Navbar;
