import type { ReactNode } from "react";
import { Label } from "..";

type PanelShellProps = {
  title: string;
  onClose: () => void;
  header: ReactNode;
  children?: ReactNode;
};

/** Right-hand property panel frame. */
export default function PanelShell(props: PanelShellProps) {
  return (
    <aside id="side-nav" className="fixed top-0 right-0 z-10 flex max-h-screen w-[26rem] max-w-[calc(100vw-1rem)] flex-col gap-2 p-4"
      onKeyDown={e => e.stopPropagation()}>
      <div className="relative bg-white dark:bg-[#3e3e3e] rounded border-2 border-sky-400 px-4 py-2 shadow">
        <div className="flex flex-row items-center justify-between">
          <Label title={props.title} />
          <button type="button" title="Close (Esc)" onClick={props.onClose}
            className="text-gray-500 hover:text-red-500 dark:text-gray-300 text-lg leading-none px-1 cursor-pointer">×</button>
        </div>
        {props.header}
      </div>
      {props.children}
    </aside>
  );
}
