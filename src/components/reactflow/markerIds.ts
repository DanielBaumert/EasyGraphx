export const MARKER = {
  triangle: 'uml-triangle',
  diamond: 'uml-diamond',
  diamondFilled: 'uml-diamond-filled',
  arrow: 'uml-arrow',
  cross: 'uml-cross',
  containment: 'uml-containment',
} as const;

export const markerUrl = (id: string, selected: boolean) => `url(#${id}${selected ? '-sel' : ''})`;
