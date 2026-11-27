import type { ReactNode } from 'react';
import { ChevronRight } from './Icons';

type TabContainerProps = {
  isExpanded: boolean;
  onToggleExpand: (state: boolean) => void;
  /** Collapsed one-line summary (the UML notation of the item). */
  summary: ReactNode;
  /** Extra buttons on the right of the header row. */
  actions?: ReactNode;
  children?: ReactNode;
};

/** Collapsible list row: a header line with the item's notation, expanding into an editor. */
const TabContainer = (props: TabContainerProps) => (
  <div className="row" data-open={props.isExpanded}>
    <div className="row-head" onClick={() => props.onToggleExpand(!props.isExpanded)}>
      <span className={`text-[var(--ui-muted)] transition-transform duration-100 ${props.isExpanded ? 'rotate-90' : ''}`}>
        <ChevronRight size={14} />
      </span>
      <div className="row-sig">{props.summary}</div>
      {props.actions && <div className="flex flex-row items-center" onClick={e => e.stopPropagation()}>{props.actions}</div>}
    </div>
    {props.isExpanded && <div className="flex flex-col gap-3 p-3">{props.children}</div>}
  </div>
);

export default TabContainer;
