/**
 * SVG markers for UML 2.5 relationship notation. All markers use
 * orient="auto-start-reverse" so they can be used at either end of a line,
 * and userSpaceOnUse so their size does not depend on the stroke width.
 * Colours come from CSS variables so they follow the light/dark theme.
 */
import { MARKER } from './markerIds';

function MarkerSet({ suffix, stroke }: { suffix: string; stroke: string }) {
  const common = { markerUnits: 'userSpaceOnUse' as const, orient: 'auto-start-reverse', style: { overflow: 'visible' } };
  return (
    <>
      {/* Hollow triangle: generalization, realization */}
      <marker id={`${MARKER.triangle}${suffix}`} viewBox="0 0 20 20" refX={20} refY={10} markerWidth={18} markerHeight={18} {...common}>
        <path d="M 1 1 L 20 10 L 1 19 Z" fill="var(--uml-bg)" stroke={stroke} strokeWidth={1.5} strokeLinejoin="miter" />
      </marker>
      {/* Hollow diamond: shared aggregation */}
      <marker id={`${MARKER.diamond}${suffix}`} viewBox="0 0 26 14" refX={26} refY={7} markerWidth={24} markerHeight={13} {...common}>
        <path d="M 1 7 L 13 1 L 25.5 7 L 13 13 Z" fill="var(--uml-bg)" stroke={stroke} strokeWidth={1.5} />
      </marker>
      {/* Filled diamond: composite aggregation */}
      <marker id={`${MARKER.diamondFilled}${suffix}`} viewBox="0 0 26 14" refX={26} refY={7} markerWidth={24} markerHeight={13} {...common}>
        <path d="M 1 7 L 13 1 L 25.5 7 L 13 13 Z" fill={stroke} stroke={stroke} strokeWidth={1.5} />
      </marker>
      {/* Open arrow head: navigability, dependency */}
      <marker id={`${MARKER.arrow}${suffix}`} viewBox="0 0 20 20" refX={19} refY={10} markerWidth={14} markerHeight={14} {...common}>
        <path d="M 1 2 L 19 10 L 1 18" fill="none" stroke={stroke} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </marker>
      {/* Cross: explicitly non-navigable end */}
      <marker id={`${MARKER.cross}${suffix}`} viewBox="0 0 20 20" refX={34} refY={10} markerWidth={10} markerHeight={10} {...common}>
        <path d="M 4 4 L 16 16 M 4 16 L 16 4" fill="none" stroke={stroke} strokeWidth={2.4} strokeLinecap="round" />
      </marker>
      {/* Filled arrow head: synchronous message */}
      <marker id={`${MARKER.arrowFilled}${suffix}`} viewBox="0 0 20 20" refX={19} refY={10} markerWidth={13} markerHeight={13} {...common}>
        <path d="M 1 3 L 19 10 L 1 17 Z" fill={stroke} stroke={stroke} strokeWidth={1.5} strokeLinejoin="round" />
      </marker>
      {/* Filled triangle: extension (stereotype → metaclass) */}
      <marker id={`${MARKER.triangleFilled}${suffix}`} viewBox="0 0 20 20" refX={20} refY={10} markerWidth={16} markerHeight={16} {...common}>
        <path d="M 1 1 L 20 10 L 1 19 Z" fill={stroke} stroke={stroke} strokeWidth={1.5} />
      </marker>
      {/* Circle-plus: containment / nesting (at the owner) */}
      <marker id={`${MARKER.containment}${suffix}`} viewBox="0 0 20 20" refX={19} refY={10} markerWidth={16} markerHeight={16} {...common}>
        <circle cx={10} cy={10} r={8.5} fill="var(--uml-bg)" stroke={stroke} strokeWidth={1.5} />
        <path d="M 10 3 L 10 17 M 3 10 L 17 10" stroke={stroke} strokeWidth={1.5} />
      </marker>
    </>
  );
}

export default function UMLMarkers() {
  return (
    <svg id="uml-markers" style={{ position: 'absolute', width: 0, height: 0 }} aria-hidden="true">
      <defs>
        <MarkerSet suffix="" stroke="var(--uml-line)" />
        <MarkerSet suffix="-sel" stroke="var(--uml-accent)" />
      </defs>
    </svg>
  );
}
