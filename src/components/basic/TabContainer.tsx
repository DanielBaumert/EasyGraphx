import { IconDropDownArrow } from "..";

type TabContainerProps = {
  isExpanded: boolean;
  children: React.ReactNode;
  onToggleExpand: (state: boolean) => void;
};

const TabContainer = (props: TabContainerProps) => (
  <div className={`relative flex flex-col bg-white dark:bg-[#3e3e3e] rounded border-2 ${props.isExpanded
    ? "border-sky-400"
    : "border-gray-300 dark:border-gray-500"
    } p-2 pr-8 shadow mr-1`}>
    {props.children}
    <div className="absolute flex flex-row top-1.5 right-1">
      <button type="button" title={props.isExpanded ? 'Collapse' : 'Expand'}
        className={props.isExpanded ? 'group rotate-180 cursor-pointer' : 'group cursor-pointer'}
        onClick={() => props.onToggleExpand(!props.isExpanded)}>
        <IconDropDownArrow />
      </button>
    </div>
  </div>
);

export default TabContainer;
