export function move<T>(list: T[], index: number, delta: number): T[] {
  const target = index + delta;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy;
}

export const smallBtn = "btn btn-secondary btn-sm";
export const dangerBtn = "btn btn-danger btn-sm";
/** Body of an inspector tab. */
export const tabBody = "flex flex-col gap-2 px-4 py-3";
