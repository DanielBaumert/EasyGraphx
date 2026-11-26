
type NavbarItemProps = {
  title: string;
  onClick: () => void;
  isActive: boolean;
};

const NavItem = (props: NavbarItemProps) =>
  props.isActive ? (
    <div className={`py-1 px-0.5 w-full text-xs font-medium whitespace-nowrap text-gray-700 rounded-t
      text-center select-none cursor-pointer bg-white dark:bg-[#3e3e3e] border-sky-400 border-x-2 border-t-2 dark:text-white`}
      onClick={props.onClick}
    >{props.title}</div>
  ) : (
    <div className={`py-1 px-0.5 w-full text-xs font-medium whitespace-nowrap text-gray-700 rounded-t
      text-center select-none cursor-pointer border-gray-400 bg-white dark:bg-[#3e3e3e] border-2 border-b-sky-400 hover:border-sky-400 dark:text-white hover:text-gray-700 dark:hover:text-white`}
      onClick={props.onClick}
    >{props.title}</div>
  );

export default NavItem;
