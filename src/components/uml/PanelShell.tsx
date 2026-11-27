import type { ReactNode } from "react";
import { CloseIcon } from "../basic/Icons";

type PanelShellProps = {
  /** Element kind, e.g. "Class" or "Association". */
  title: string;
  /** Element name shown large under the kind. */
  subtitle?: string;
  onClose: () => void;
  /** Icon buttons next to the close button (duplicate, delete, …). */
  actions?: ReactNode;
  /** General properties, shown above the tabs. */
  header: ReactNode;
  children?: ReactNode;
};

/** Inspector docked to the right of the canvas. The whole body scrolls; tab strips inside stick to the top. */
export default function PanelShell(props: PanelShellProps) {
  return (
    <aside className="flex h-full w-[22.5rem] max-w-[calc(100vw-3rem)] shrink-0 flex-col border-l border-[var(--ui-border)] bg-[var(--ui-surface)]"
      aria-label={`${props.title} properties`}
      onKeyDown={e => e.stopPropagation()}>
      <div className="flex flex-row items-start gap-2 border-b border-[var(--ui-border)] px-4 py-3">
        <div className="min-w-0 grow">
          <div className="section-title">{props.title}</div>
          <div className="truncate pt-0.5 text-[15px] font-semibold text-[var(--ui-text)]" title={props.subtitle}>
            {props.subtitle?.trim() || <span className="text-[var(--ui-muted)] font-normal">Unnamed</span>}
          </div>
        </div>
        <div className="-mr-1 flex flex-row items-center gap-0.5 pt-0.5">
          {props.actions}
          <button type="button" className="icon-btn" title="Close (Esc)" onClick={props.onClose}><CloseIcon /></button>
        </div>
      </div>
      <div className="min-h-0 grow overflow-y-auto">
        <div className="flex flex-col gap-3 px-4 py-4">{props.header}</div>
        {props.children}
      </div>
    </aside>
  );
}
