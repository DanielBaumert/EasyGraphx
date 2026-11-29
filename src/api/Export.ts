import { getNodesBounds, type Node } from '@xyflow/react';
import { downloadBlob } from './Storage';

/**
 * Dependency-free image export.
 *
 * The react-flow viewport is cloned, every element gets its computed style
 * inlined, and the result is wrapped in an SVG <foreignObject>. That SVG can be
 * downloaded directly or rasterised to PNG via a canvas.
 */

const PADDING = 40;
const SKIP_PROPS = new Set(['transition', 'animation', 'cursor', 'pointer-events']);

function inlineStyles(source: Element, target: Element) {
  const computed = getComputedStyle(source);
  const style = (target as HTMLElement | SVGElement).style;
  if (style) {
    for (let i = 0; i < computed.length; i++) {
      const prop = computed[i];
      if (SKIP_PROPS.has(prop) || prop.startsWith('transition') || prop.startsWith('animation')) continue;
      style.setProperty(prop, computed.getPropertyValue(prop), computed.getPropertyPriority(prop));
    }
  }
  const s = source.children;
  const t = target.children;
  for (let i = 0; i < s.length && i < t.length; i++) inlineStyles(s[i], t[i]);
}

function buildSvg(container: HTMLElement, nodes: Node[], background: string): { svg: string; width: number; height: number } {
  const viewport = container.querySelector<HTMLElement>('.react-flow__viewport');
  if (!viewport) throw new Error('Diagram viewport not found.');
  if (nodes.length === 0) throw new Error('The diagram is empty.');

  const bounds = getNodesBounds(nodes);
  // Edge labels can stick out of the node bounds a little.
  const width = Math.ceil(bounds.width + PADDING * 2);
  const height = Math.ceil(bounds.height + PADDING * 2);

  const clone = viewport.cloneNode(true) as HTMLElement;
  inlineStyles(viewport, clone);
  clone.style.transform = `translate(${PADDING - bounds.x}px, ${PADDING - bounds.y}px) scale(1)`;
  clone.style.transformOrigin = '0 0';
  clone.style.position = 'absolute';
  clone.style.left = '0';
  clone.style.top = '0';
  // Drop interactive chrome (handles, resize controls, selection outlines).
  clone.querySelectorAll('.react-flow__handle, .react-flow__resize-control, .export-hide').forEach(el => el.remove());
  clone.querySelectorAll<HTMLElement>('.react-flow__node').forEach(el => { el.style.outline = 'none'; el.style.boxShadow = 'none'; });

  // Edge markers live in a separate <svg><defs> outside the viewport; copy them in.
  const markers = container.querySelector('#uml-markers');
  const markerDefs = markers ? markers.cloneNode(true) as Element : undefined;
  if (markers && markerDefs) inlineStyles(markers, markerDefs);

  const wrapper = document.createElement('div');
  wrapper.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
  wrapper.style.cssText = `position:relative;width:${width}px;height:${height}px;overflow:hidden;background:${background};`;
  if (markerDefs) wrapper.appendChild(markerDefs);
  wrapper.appendChild(clone);

  const xhtml = new XMLSerializer().serializeToString(wrapper);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
    + `<foreignObject x="0" y="0" width="100%" height="100%">${xhtml}</foreignObject></svg>`;
  return { svg, width, height };
}

export function exportSvg(container: HTMLElement, nodes: Node[], background: string, filename = 'diagram.svg') {
  const { svg } = buildSvg(container, nodes, background);
  downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), filename);
}

/** Renders the diagram onto a canvas (`scale` device pixels per diagram pixel). */
export async function rasterize(container: HTMLElement, nodes: Node[], background: string, scale = 2): Promise<{ canvas: HTMLCanvasElement; width: number; height: number }> {
  const { svg, width, height } = buildSvg(container, nodes, background);
  const img = new Image();
  img.decoding = 'sync';
  const loaded = new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not render the diagram image.'));
  });
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await loaded;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not supported.');
  ctx.scale(scale, scale);
  ctx.drawImage(img, 0, 0);
  return { canvas, width, height };
}

export async function exportPng(container: HTMLElement, nodes: Node[], background: string, filename = 'diagram.png', scale = 2) {
  const { canvas } = await rasterize(container, nodes, background, scale);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG encoding failed (the browser may block foreignObject rendering).');
  downloadBlob(blob, filename);
}
