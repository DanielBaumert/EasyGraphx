export function move<T>(list: T[], index: number, delta: number): T[] {
  const target = index + delta;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy;
}

export const smallBtn = "px-2 py-1 rounded border border-gray-300 dark:border-gray-500 text-xs font-medium text-gray-700 dark:text-white hover:bg-sky-500 hover:text-white cursor-pointer";
export const dangerBtn = "px-2 py-1 rounded border border-gray-300 dark:border-gray-500 text-xs font-medium text-gray-700 dark:text-white hover:bg-red-500 hover:text-white cursor-pointer";
