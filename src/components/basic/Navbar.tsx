type NavbarProps = {
  children: React.ReactNode;
};

const Navbar = (props: NavbarProps) =>
  <div className='flex flex-row justify-between gap-1'>
    {props.children}
  </div>;

export default Navbar;
