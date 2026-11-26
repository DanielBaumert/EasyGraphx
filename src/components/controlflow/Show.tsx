import type { ReactNode } from "react";

type ShowProps = {
  when: boolean;
  children: ReactNode;
  fallback?: ReactNode;
};

const Show = (props: ShowProps) => (props.when ? <>{props.children}</> : <>{props.fallback ?? null}</>);

export default Show;
