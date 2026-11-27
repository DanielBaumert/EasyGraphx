import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import '@xyflow/react/dist/style.css';
import {
  Background, ConnectionMode, Controls, MiniMap, ReactFlow, useEdgesState, useNodesState, useReactFlow,
  type ColorMode, type Connection, type Viewport, type EdgeTypes, type FinalConnectionState, type NodeTypes, type OnNodeDrag,
} from '@xyflow/react';
import UMLClassNode from './components/reactflow/ClassView';
import NoteView from './components/reactflow/NoteView';
import PackageView from './components/reactflow/PackageView';
import UMLEdge from './components/reactflow/UMLEdge';
import UMLMarkers from './components/reactflow/Markers';
import FloatingConnectionLine from './components/reactflow/FloatingConnectionLine';
import { UMLClassComponent, UMLNoteComponent, UMLPackageComponent, UMLRelationshipComponent } from './components';
import Toolbar from './components/Toolbar';
import DiagramSidebar from './components/DiagramSidebar';
import { AlertCircle, CloseIcon, CopyIcon, TrashIcon } from './components/basic/Icons';
import ElementView from './components/reactflow/ElementView';
import UMLElementComponent from './components/uml/UMLElementComponent';
import PaletteIcon from './components/PaletteIcon';
import { NewDiagramMenu } from './components/DiagramSidebar';
import { DiagramKindContext } from './components/reactflow/DiagramContext';
import { SEQUENCE_LAYOUT, allowedRelationshipKinds, diagramMeta, paletteKey, paletteLabel, type DiagramKind, type PaletteItem } from './api/Diagrams';
import { exampleDiagram } from './api/Examples';
import {
  createElementNode, createPage, demoDiagram, isContainerNode, downloadProject, loadProjectFromLocalStorage, makeEdge, nextDiagramName, pickDiagramFile,
  safeFileName, saveProjectToLocalStorage, serialize, singlePageProject,
  type Diagram, type DiagramPage, type Project, type UMLFlowEdge, type UMLFlowNode,
} from './api/Storage';
import {
  COMMON_MULTIPLICITIES, createClassifier, createElement, newId,
  type UMLNodeData, type UMLRelationship, type UMLRelationshipKind,
} from './api/Uml';
import { autoLayout, packageDescendants } from './api/Layout';
import { validateDiagram, type Issue } from './api/Validation';
import { exportPng, exportSvg } from './api/Export';
import { exportStarUml, parseDiagramFile } from './api/StarUml';

const nodeTypes: NodeTypes = { class: UMLClassNode, note: NoteView, package: PackageView, element: ElementView };
const edgeTypes: EdgeTypes = { uml: UMLEdge };
const snapGrid: [number, number] = [20, 20];
const THEME_KEY = 'easygraphx.theme';
const UML_PRIMITIVES = ['Boolean', 'Integer', 'Real', 'String', 'UnlimitedNatural'];
const SIDEBAR_KEY = 'easygraphx.sidebar';

type ContextMenu = { x: number; y: number; flow: { x: number; y: number }; nodeId?: string };

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
}

function snapshot(nodes: UMLFlowNode[], edges: UMLFlowEdge[]) {
  return JSON.stringify(serialize(nodes, edges));
}

type Stacks = { past: string[]; future: string[]; current: string };

/**
 * Undo/redo over debounced snapshots of the serialisable diagram state.
 * Every diagram (`key`) keeps its own history, so switching diagrams does not mix them.
 */
function useHistory(key: string, nodes: UMLFlowNode[], edges: UMLFlowEdge[], apply: (d: Diagram) => void) {
  const stacks = useRef(new Map<string, Stacks>());
  const [, rerender] = useState(0);
  const latest = useRef({ key, nodes, edges });
  latest.current = { key, nodes, edges };
  const get = useCallback((): Stacks => {
    const { key: k, nodes: n, edges: e } = latest.current;
    let h = stacks.current.get(k);
    if (!h) { h = { past: [], future: [], current: snapshot(n, e) }; stacks.current.set(k, h); }
    return h;
  }, []);
  const state = { current: get() };

  const commit = useCallback(() => {
    const snap = snapshot(latest.current.nodes, latest.current.edges);
    const h = get();
    if (snap === h.current) return;
    h.past.push(h.current);
    if (h.past.length > 200) h.past.shift();
    h.future = [];
    h.current = snap;
    rerender(x => x + 1);
  }, [get]);

  useEffect(() => {
    const t = setTimeout(commit, 400);
    return () => clearTimeout(t);
  }, [nodes, edges, commit]);

  const step = useCallback((from: 'past' | 'future') => {
    commit();
    const h = get();
    const snap = h[from].pop();
    if (snap === undefined) return;
    (from === 'past' ? h.future : h.past).push(h.current);
    h.current = snap;
    // Our own serialisation — parse directly so the snapshot round-trips exactly.
    apply(JSON.parse(snap) as Diagram);
    rerender(x => x + 1);
  }, [apply, commit, get]);

  return {
    /** Forget all histories, e.g. after opening another project. */
    reset: useCallback(() => { stacks.current.clear(); rerender(x => x + 1); }, []),
    /** Drop the history of a deleted diagram. */
    forget: useCallback((k: string) => { stacks.current.delete(k); }, []),
    undo: () => step('past'),
    redo: () => step('future'),
    canUndo: state.current.past.length > 0,
    canRedo: state.current.future.length > 0,
  };
}

export default function App() {
  const initialProject = useMemo(() => loadProjectFromLocalStorage() ?? singlePageProject(demoDiagram(), 'Shapes'), []);
  const initial = initialProject.diagrams.find(d => d.id === initialProject.activeId) ?? initialProject.diagrams[0];
  // The open diagram lives in React Flow state; `pages` holds the stored content of all diagrams
  // (the entry of the open one is refreshed whenever it is saved or left).
  const [pages, setPages] = useState<DiagramPage[]>(initialProject.diagrams);
  const [activeId, setActiveId] = useState(initial.id);
  const [nodes, setNodes, onNodesChange] = useNodesState<UMLFlowNode>(initial.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<UMLFlowEdge>(initial.edges);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === 'collapsed');
  const { screenToFlowPosition, fitView, setCenter, getViewport, setViewport } = useReactFlow<UMLFlowNode, UMLFlowEdge>();
  /** Pan/zoom of every diagram visited in this session, restored when switching back. */
  const viewports = useRef(new Map<string, Viewport>());
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLElement>(null);

  const [colorMode, setColorMode] = useState<ColorMode>(() => (localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark'));
  const [connectionKind, setConnectionKind] = useState<UMLRelationshipKind>('association');
  const [menu, setMenu] = useState<ContextMenu>();
  const [toast, setToast] = useState<string>();

  useEffect(() => localStorage.setItem(THEME_KEY, colorMode), [colorMode]);
  useEffect(() => localStorage.setItem(SIDEBAR_KEY, sidebarCollapsed ? 'collapsed' : 'open'), [sidebarCollapsed]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(undefined), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const applyDiagram = useCallback((d: Diagram) => {
    setNodes(d.nodes);
    setEdges(d.edges);
  }, [setNodes, setEdges]);
  const history = useHistory(activeId, nodes, edges, applyDiagram);

  // ---------------------------------------------------------------- project / diagrams
  const activePage = pages.find(p => p.id === activeId) ?? pages[0];
  const diagramKind: DiagramKind = activePage.kind ?? 'class';
  const dMeta = diagramMeta(diagramKind);
  // The connection kind always belongs to the open diagram's type.
  const effectiveConnectionKind = dMeta.relationships.includes(connectionKind) ? connectionKind : dMeta.relationships[0];
  /** All diagrams with the open one's live content. */
  const currentProject = useCallback((): Project => ({
    format: 'easygraphx', version: 3, activeId,
    diagrams: pages.map(p => (p.id === activeId ? { ...p, nodes, edges } : p)),
  }), [pages, activeId, nodes, edges]);

  // Autosave (debounced).
  useEffect(() => {
    const t = setTimeout(() => saveProjectToLocalStorage(currentProject()), 500);
    return () => clearTimeout(t);
  }, [currentProject]);

  /** Stored form of the open diagram: no selection or measured sizes. */
  const storedActive = useCallback((): DiagramPage => {
    const d = serialize(nodes, edges);
    return { ...activePage, nodes: d.nodes, edges: d.edges };
  }, [activePage, nodes, edges]);

  const fitSoon = useCallback(() => setTimeout(() => fitView({ padding: 0.15, duration: 0 }), 50), [fitView]);

  const openPage = useCallback((page: DiagramPage) => {
    viewports.current.set(activeId, getViewport());
    setActiveId(page.id);
    setNodes(page.nodes);
    setEdges(page.edges);
    setMenu(undefined);
    const vp = viewports.current.get(page.id);
    if (vp) setViewport(vp);
    else if (page.nodes.length === 0) setViewport({ x: 0, y: 0, zoom: 1 });
    else fitSoon();
  }, [activeId, getViewport, setViewport, setNodes, setEdges, fitSoon]);

  const switchDiagram = useCallback((id: string) => {
    if (id === activeId) return;
    const target = pages.find(p => p.id === id);
    if (!target) return;
    const stored = storedActive();
    setPages(ps => ps.map(p => (p.id === activeId ? stored : p)));
    openPage(target);
  }, [activeId, pages, storedActive, openPage]);

  /** Adds a diagram after the open one and opens it. */
  const insertDiagram = useCallback((page: DiagramPage, after = activeId) => {
    const stored = storedActive();
    setPages(ps => {
      const next = ps.map(p => (p.id === activeId ? stored : p));
      const i = next.findIndex(p => p.id === after);
      next.splice(i < 0 ? next.length : i + 1, 0, page);
      return next;
    });
    openPage(page);
  }, [activeId, storedActive, openPage]);

  const addDiagram = useCallback((kind: DiagramKind = 'class') => {
    const base = diagramMeta(kind).label.replace(/ diagram$/, '');
    insertDiagram(createPage(nextDiagramName(pages, base), { nodes: [], edges: [] }, kind));
  }, [insertDiagram, pages]);
  const addExampleDiagram = useCallback((kind: DiagramKind) => {
    const base = `${diagramMeta(kind).label.replace(/ diagram$/, '')} example`;
    insertDiagram(createPage(nextDiagramName(pages, base), structuredClone(exampleDiagram(kind)), kind));
  }, [insertDiagram, pages]);
  const [examplePicker, setExamplePicker] = useState(false);

  const renameDiagram = useCallback((id: string, name: string) => {
    setPages(ps => ps.map(p => (p.id === id ? { ...p, name } : p)));
  }, []);

  const duplicateDiagram = useCallback((id: string) => {
    const source = id === activeId ? storedActive() : pages.find(p => p.id === id);
    if (!source) return;
    const names = new Set(pages.map(p => p.name));
    let name = `${source.name} copy`;
    for (let i = 2; names.has(name); i++) name = `${source.name} copy ${i}`;
    insertDiagram(createPage(name, structuredClone({ nodes: source.nodes, edges: source.edges })), id);
  }, [activeId, pages, storedActive, insertDiagram]);

  const deleteDiagram = useCallback((id: string) => {
    if (pages.length < 2) return;
    const page = pages.find(p => p.id === id);
    if (!page) return;
    const count = id === activeId ? nodes.length : page.nodes.length;
    if (count > 0 && !window.confirm(`Delete the diagram “${page.name}” with ${count} element${count === 1 ? '' : 's'}?`)) return;
    const i = pages.findIndex(p => p.id === id);
    if (id === activeId) openPage(pages[i + 1] ?? pages[i - 1]);
    setPages(ps => ps.filter(p => p.id !== id));
    history.forget(id);
  }, [pages, activeId, nodes.length, openPage, history]);

  const replaceProject = useCallback((p: Project) => {
    history.reset();
    setPages(p.diagrams);
    openPage(p.diagrams.find(d => d.id === p.activeId) ?? p.diagrams[0]);
  }, [history, openPage]);

  // ---------------------------------------------------------------- selection
  const selectedNodes = nodes.filter(n => n.selected);
  const selectedEdges = edges.filter(e => e.selected);
  const selectedNode = selectedNodes.length === 1 && selectedEdges.length === 0 ? selectedNodes[0] : undefined;
  const selectedEdge = selectedEdges.length === 1 && selectedNodes.length === 0 ? selectedEdges[0] : undefined;

  const select = useCallback((ids: { nodeId?: string; edgeId?: string }) => {
    setNodes(ns => ns.map(n => (n.selected === (n.id === ids.nodeId) ? n : { ...n, selected: n.id === ids.nodeId })));
    setEdges(es => es.map(e => (e.selected === (e.id === ids.edgeId) ? e : { ...e, selected: e.id === ids.edgeId })));
  }, [setNodes, setEdges]);
  const clearSelection = useCallback(() => select({}), [select]);

  // ---------------------------------------------------------------- mutations
  const updateNodeData = useCallback((id: string, patch: Partial<UMLNodeData>) => {
    setNodes(ns => ns.map(n => (n.id === id ? ({ ...n, data: { ...n.data, ...patch } } as UMLFlowNode) : n)));
  }, [setNodes]);

  const updateEdgeData = useCallback((id: string, patch: Partial<UMLRelationship>) => {
    setEdges(es => es.map(e => (e.id === id && e.data ? { ...e, data: { ...e.data, ...patch } } : e)));
  }, [setEdges]);

  const addNode = useCallback((item: PaletteItem, at?: { x: number; y: number }) => {
    const canvas = canvasRef.current?.getBoundingClientRect();
    const pos = at ?? screenToFlowPosition({
      x: (canvas ? canvas.left + canvas.width / 2 : window.innerWidth / 2) - 100,
      y: (canvas ? canvas.top + canvas.height / 2 : window.innerHeight / 2) - 60,
    });
    const position = { x: Math.round(pos.x / 20) * 20, y: Math.round(pos.y / 20) * 20 };
    // Don't stack new elements exactly on top of each other: step diagonally to a free spot.
    if (!at) {
      const taken = new Set(nodes.map(n => `${Math.round(n.position.x)},${Math.round(n.position.y)}`));
      while (taken.has(`${position.x},${position.y}`)) { position.x += 40; position.y += 40; }
    }
    const id = newId(item.node === 'note' || item.node === 'package' ? item.node : item.kind);
    let node: UMLFlowNode;
    if (item.node === 'note') node = { id, type: 'note', position, data: { __type__: 'note', text: 'Comment' } };
    else if (item.node === 'package') node = { id, type: 'package', position, width: 420, height: 300, zIndex: -1, data: { __type__: 'package', name: 'package' } };
    else if (item.node === 'class') node = { id, type: 'class', position, data: createClassifier(item.kind) };
    else {
      const el = createElementNode(id, position, createElement(item.kind));
      if (item.kind === 'lifeline') {
        const lifelines = nodes.filter(n => n.type === 'element' && n.data.kind === 'lifeline');
        if (diagramKind === 'communication') { el.width = 140; el.height = 50; }
        else if (!at && lifelines.length > 0) {
          // Sequence diagrams: new lifelines line up to the right of the others.
          const right = Math.max(...lifelines.map(n => n.position.x + (n.width ?? n.measured?.width ?? 140)));
          el.position = { x: Math.round((right + 100) / 20) * 20, y: Math.min(...lifelines.map(n => n.position.y)) };
          el.height = Math.max(...lifelines.map(n => n.height ?? 420));
        }
        el.data.name = String.fromCharCode(97 + (lifelines.length % 26));
        el.data.type = String.fromCharCode(65 + (lifelines.length % 26));
      }
      node = el;
    }
    setNodes(ns => [...ns.map(n => (n.selected ? { ...n, selected: false } : n)), { ...node, selected: true }]);
    setEdges(es => es.map(e => (e.selected ? { ...e, selected: false } : e)));
  }, [screenToFlowPosition, nodes, setNodes, setEdges, diagramKind]);

  const createEdge = useCallback((source: string, target: string, kind: UMLRelationshipKind | undefined = effectiveConnectionKind) => {
    const byId = new Map(nodes.map(n => [n.id, n]));
    const s = byId.get(source);
    const t = byId.get(target);
    // Only relationships that UML and StarUML allow between these elements in this diagram type.
    const allowed = allowedRelationshipKinds(diagramKind, { type: s?.type, data: s?.data }, { type: t?.type, data: t?.data });
    if (allowed.length === 0) {
      setToast(`These elements cannot be connected in a ${dMeta.label.toLowerCase()}.`);
      return undefined;
    }
    const chosen = kind && allowed.includes(kind) ? kind : allowed[0];
    // Messages are appended at the end of the interaction.
    const order = chosen === 'message' ? Math.max(0, ...edges.map(e => e.data?.order ?? 0)) + 1 : undefined;
    const edge = makeEdge(source, target, chosen, order !== undefined ? { order } : {});
    setEdges(es => [...es.map(e => (e.selected ? { ...e, selected: false } : e)), edge]);
    return edge;
  }, [effectiveConnectionKind, nodes, edges, setEdges, diagramKind, dMeta.label]);

  /** Swaps a message with its neighbour in interaction order (orders are renumbered 1..n). */
  const moveMessage = useCallback((id: string, delta: -1 | 1) => {
    setEdges(es => {
      const msgs = es.map((e, i) => ({ e, i })).filter(x => x.e.data?.kind === 'message')
        .sort((a, b) => (a.e.data!.order ?? a.i) - (b.e.data!.order ?? b.i) || a.i - b.i).map(x => x.e.id);
      const at = msgs.indexOf(id);
      const to = at + delta;
      if (at < 0 || to < 0 || to >= msgs.length) return es;
      [msgs[at], msgs[to]] = [msgs[to], msgs[at]];
      const rank = new Map(msgs.map((m, i) => [m, i + 1]));
      return es.map(e => (rank.has(e.id) ? { ...e, data: { ...e.data!, order: rank.get(e.id) } } : e));
    });
  }, [setEdges]);

  // Sequence diagrams: lifelines grow so every message fits on them.
  useEffect(() => {
    if (diagramKind !== 'sequence') return;
    const count = edges.filter(e => e.data?.kind === 'message').length;
    const needed = SEQUENCE_LAYOUT.head + SEQUENCE_LAYOUT.first + count * SEQUENCE_LAYOUT.step + 20;
    if (nodes.some(n => n.type === 'element' && n.data.kind === 'lifeline' && (n.height ?? 0) < needed)) {
      setNodes(ns => ns.map(n => (n.type === 'element' && n.data.kind === 'lifeline' && (n.height ?? 0) < needed ? { ...n, height: needed } : n)));
    }
  }, [diagramKind, nodes, edges, setNodes]);

  const onConnect = useCallback((c: Connection) => {
    if (c.source && c.target) createEdge(c.source, c.target);
  }, [createEdge]);

  /** Allow dropping a connection anywhere on a node, not only on its handles. */
  const onConnectEnd = useCallback((event: MouseEvent | TouchEvent, state: FinalConnectionState) => {
    if (state.isValid || !state.fromNode) return;
    const point = 'changedTouches' in event ? event.changedTouches[0] : event;
    const el = document.elementFromPoint(point.clientX, point.clientY)?.closest('.react-flow__node');
    const targetId = el?.getAttribute('data-id');
    if (targetId && targetId !== state.fromNode.id) createEdge(state.fromNode.id, targetId);
  }, [createEdge]);

  /** Associations whose association class was deleted lose that reference. */
  const dropAssociationClassRefs = useCallback((es: UMLFlowEdge[], deleted: Set<string>) => es.map(e => (
    e.data?.associationClassId && deleted.has(e.data.associationClassId)
      ? { ...e, data: { ...e.data, associationClassId: undefined } }
      : e)), []);

  const deleteNodes = useCallback((ids: string[]) => {
    const set = new Set(ids);
    setNodes(ns => ns.filter(n => !set.has(n.id)));
    setEdges(es => dropAssociationClassRefs(es.filter(e => !set.has(e.source) && !set.has(e.target)), set));
  }, [setNodes, setEdges, dropAssociationClassRefs]);

  const duplicateNodes = useCallback((ids: string[]) => {
    const set = new Set(ids);
    const copies = nodes.filter(n => set.has(n.id)).map(n => {
      const data = structuredClone(n.data) as UMLNodeData;
      if (data.__type__ === 'class') {
        data.name = `${data.name}Copy`;
        data.attributes = data.attributes.map(a => ({ ...a, id: newId('attr') }));
        data.methods = data.methods.map(m => ({ ...m, id: newId('op'), parameters: m.parameters.map(p => ({ ...p, id: newId('param') })) }));
        data.literals = data.literals.map(l => ({ ...l, id: newId('lit') }));
      }
      return { ...n, id: newId(n.type ?? 'node'), position: { x: n.position.x + 40, y: n.position.y + 40 }, data, selected: true, measured: undefined } as UMLFlowNode;
    });
    if (copies.length === 0) return;
    setNodes(ns => [...ns.map(n => (n.selected ? { ...n, selected: false } : n)), ...copies]);
  }, [nodes, setNodes]);

  const swapEdge = useCallback((id: string) => {
    setEdges(es => es.map(e => (e.id === id && e.data
      ? { ...e, source: e.target, target: e.source, data: { ...e.data, source: e.data.target, target: e.data.source } }
      : e)));
  }, [setEdges]);

  // ------------------------------------------------- packages drag their content
  const dragGroup = useRef<{ id: string; start: { x: number; y: number }; children: Map<string, { x: number; y: number }> }>(undefined);

  const onNodeDragStart: OnNodeDrag<UMLFlowNode> = useCallback((_, node, draggedNodes) => {
    dragGroup.current = undefined;
    if (!isContainerNode(node)) return;
    // Skip only nodes react-flow moves itself. `n.selected` from state is stale at this
    // point (e.g. a class selected just before clicking the package), so don't use it.
    const dragged = new Set(draggedNodes.map(d => d.id));
    const inside = new Set(packageDescendants(node.id, nodes));
    const children = new Map<string, { x: number; y: number }>();
    for (const n of nodes) {
      if (inside.has(n.id) && !dragged.has(n.id)) children.set(n.id, { ...n.position });
    }
    dragGroup.current = { id: node.id, start: { ...node.position }, children };
  }, [nodes]);

  const onNodeDrag: OnNodeDrag<UMLFlowNode> = useCallback((_, node) => {
    const g = dragGroup.current;
    if (!g || g.id !== node.id || g.children.size === 0) return;
    const dx = node.position.x - g.start.x;
    const dy = node.position.y - g.start.y;
    setNodes(ns => ns.map(n => {
      const p = g.children.get(n.id);
      return p ? { ...n, position: { x: p.x + dx, y: p.y + dy } } : n;
    }));
  }, [setNodes]);

  const onNodeDragStop = useCallback(() => { dragGroup.current = undefined; }, []);

  // ---------------------------------------------------------------- file / view
  const fit = useCallback(() => fitView({ padding: 0.15, duration: 300 }), [fitView]);

  /** Replaces the content of the open diagram. */
  const replaceDiagram = useCallback((d: Diagram) => {
    applyDiagram(d);
    setTimeout(fit, 50);
  }, [applyDiagram, fit]);

  const runExport = useCallback(async (kind: 'png' | 'svg') => {
    const root = rootRef.current;
    if (!root) return;
    clearSelection();
    // Let React clear the selection outline first.
    await new Promise(r => setTimeout(r, 60));
    const bg = getComputedStyle(root).getPropertyValue('--uml-bg').trim() || '#ffffff';
    try {
      if (kind === 'png') await exportPng(root, nodes, bg, safeFileName(activePage.name, 'png'));
      else exportSvg(root, nodes, bg, safeFileName(activePage.name, 'svg'));
    } catch (err) {
      setToast(err instanceof Error ? err.message : String(err));
    }
  }, [clearSelection, nodes, activePage.name]);

  const runStarUmlExport = useCallback(() => {
    try {
      const warnings = exportStarUml(currentProject().diagrams);
      if (warnings.length) setToast(`StarUML export: ${warnings.join(' ')}`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : String(err));
    }
  }, [currentProject]);
  const saveJson = useCallback(() => downloadProject(currentProject()), [currentProject]);

  const issues = useMemo(() => validateDiagram(nodes, edges, diagramKind), [nodes, edges, diagramKind]);

  const focusIssue = useCallback((issue: Issue) => {
    if (issue.nodeId) {
      const n = nodes.find(x => x.id === issue.nodeId);
      select({ nodeId: issue.nodeId });
      if (n) setCenter(n.position.x + (n.measured?.width ?? 0) / 2, n.position.y + (n.measured?.height ?? 0) / 2, { zoom: 1, duration: 300 });
    } else if (issue.edgeId) {
      select({ edgeId: issue.edgeId });
    }
  }, [nodes, select, setCenter]);

  // ---------------------------------------------------------------- shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === 'z' && !e.shiftKey) { e.preventDefault(); history.undo(); }
      else if (mod && (key === 'y' || (key === 'z' && e.shiftKey))) { e.preventDefault(); history.redo(); }
      else if (mod && key === 'd') { e.preventDefault(); duplicateNodes(nodes.filter(n => n.selected).map(n => n.id)); }
      else if (mod && key === 's') { e.preventDefault(); saveJson(); }
      else if (key === 'escape') { setMenu(undefined); clearSelection(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [history, duplicateNodes, nodes, saveJson, clearSelection]);

  const typeNames = useMemo(
    () => [...new Set([...UML_PRIMITIVES, ...nodes.flatMap(n => (n.type === 'class' && n.data.name.trim() ? [n.data.name.trim()] : []))])],
    [nodes],
  );

  /** Stereotypes already used in the open diagram, offered first in the stereotype fields. */
  const used = useMemo(() => {
    const of = (xs: (string | undefined)[]) => [...new Set(xs.map(x => x?.trim()).filter((x): x is string => !!x))];
    // The edited element itself is left out: its half-typed value is not a suggestion.
    const others = nodes.filter(n => n.id !== selectedNode?.id);
    return {
      classes: of(others.map(n => (n.type === 'class' ? n.data.stereotypes : undefined))),
      packages: of(others.map(n => (n.type === 'package' ? n.data.stereotypes : undefined))),
      elements: of(others.map(n => (n.type === 'element' ? n.data.stereotype : undefined))),
      relationships: of(edges.filter(e => e.id !== selectedEdge?.id).map(e => e.data?.stereotype)),
    };
  }, [nodes, edges, selectedNode?.id, selectedEdge?.id]);

  const openMenu = (e: ReactMouseEvent | MouseEvent, nodeId?: string) => {
    e.preventDefault();
    setMenu({ x: e.clientX, y: e.clientY, flow: screenToFlowPosition({ x: e.clientX, y: e.clientY }), nodeId });
  };

  const isDark = colorMode === 'dark';

  return (
    <div ref={rootRef} className={`uml-root ${isDark ? 'dark' : ''} flex h-screen w-screen flex-col overflow-hidden`}>
      <UMLMarkers />
      <Toolbar
        connectionKind={effectiveConnectionKind}
        palette={dMeta.palette}
        relationshipKinds={dMeta.relationships}
        setConnectionKind={setConnectionKind}
        onAdd={item => addNode(item)}
        onLayout={() => { setNodes(ns => autoLayout(ns, edges, diagramKind)); setTimeout(fit, 50); }}
        onFit={fit}
        onUndo={history.undo}
        onRedo={history.redo}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        onNew={() => addDiagram(diagramKind)}
        onNewProject={() => {
          if (window.confirm('Close all diagrams and start a new, empty project?')) replaceProject(singlePageProject({ nodes: [], edges: [] }, 'Diagram 1'));
        }}
        onDemo={() => setExamplePicker(true)}
        onImport={() => {
          pickDiagramFile(parseDiagramFile)
            .then(r => { replaceProject(r.project); if (r.warnings.length) setToast(r.warnings.join(' ')); })
            .catch(err => setToast(`Import failed: ${err instanceof Error ? err.message : err}`));
        }}
        onExportJson={saveJson}
        onExportPng={() => runExport('png')}
        onExportSvg={() => runExport('svg')}
        onExportStarUml={runStarUmlExport}
        isDark={isDark}
        onToggleTheme={() => setColorMode(isDark ? 'light' : 'dark')}
        issues={issues}
        onIssueClick={focusIssue}
      />

      <div className="flex min-h-0 grow flex-row">
        <DiagramSidebar
          diagrams={pages.map(p => ({ id: p.id, name: p.name, kind: p.kind, count: p.id === activeId ? nodes.length : p.nodes.length }))}
          activeId={activeId}
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(c => !c)}
          onSelect={switchDiagram}
          onAdd={addDiagram}
          onRename={renameDiagram}
          onDuplicate={duplicateDiagram}
          onDelete={deleteDiagram} />
        <main ref={canvasRef} className="relative min-w-0 grow">
          <DiagramKindContext.Provider value={diagramKind}>
          <ReactFlow<UMLFlowNode, UMLFlowEdge>
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onConnectEnd={onConnectEnd}
            onNodesDelete={deleted => setEdges(es => dropAssociationClassRefs(es, new Set(deleted.map(n => n.id))))}
            onNodeDragStart={onNodeDragStart}
            onNodeDrag={onNodeDrag}
            onNodeDragStop={onNodeDragStop}
            onPaneClick={() => setMenu(undefined)}
            onPaneContextMenu={e => openMenu(e)}
            onNodeContextMenu={(e, n) => { select({ nodeId: n.id }); openMenu(e, n.id); }}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            connectionMode={ConnectionMode.Loose}
            connectionLineComponent={FloatingConnectionLine}
            connectionRadius={30}
            deleteKeyCode={['Backspace', 'Delete']}
            snapToGrid
            snapGrid={snapGrid}
            colorMode={colorMode}
            fitView
            fitViewOptions={{ padding: 0.15 }}
            maxZoom={2}
            minZoom={0.1}
          >
            <Background gap={20} size={1.2} />
            <Controls position="bottom-left" showInteractive={false} />
            {nodes.length > 0 && <MiniMap position="bottom-left" style={{ marginLeft: 58, width: 168, height: 112 }} pannable zoomable />}
          </ReactFlow>
          </DiagramKindContext.Provider>

          {nodes.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
              <div className="surface pointer-events-auto flex max-w-sm flex-col items-center gap-3 rounded-xl px-8 py-7 text-center">
                <div className="text-[15px] font-semibold text-[var(--ui-text)]">Start a {dMeta.label.toLowerCase()}</div>
                <p className="hint-text">
                  {dMeta.description} Add elements from the toolbar or right-click the canvas. Drag from a dot on an element&apos;s border to connect it.
                </p>
                <div className="flex flex-row gap-2 pt-1">
                  <button type="button" className="btn btn-primary" onClick={() => addNode(dMeta.palette[0])}>Add {paletteLabel(dMeta.palette[0]).toLowerCase()}</button>
                  <button type="button" className="btn btn-secondary" onClick={() => replaceDiagram({ format: 'easygraphx', version: 2, ...structuredClone(exampleDiagram(diagramKind)) })}>Load example</button>
                </div>
              </div>
            </div>
          )}
        </main>

        {selectedNode?.type === 'class' && (
          <UMLClassComponent key={selectedNode.id}
            node={selectedNode}
            nodes={nodes}
            edges={edges}
            update={patch => updateNodeData(selectedNode.id, patch)}
            onClose={clearSelection}
            onDelete={() => deleteNodes([selectedNode.id])}
            onDuplicate={() => duplicateNodes([selectedNode.id])}
            onSelectEdge={edgeId => select({ edgeId })}
            onSelectNode={nodeId => select({ nodeId })}
            onAddRelationship={(target, kind) => createEdge(selectedNode.id, target, kind)}
            relationshipKinds={dMeta.relationships}
            usedStereotypes={used.classes} />
        )}
        {selectedNode?.type === 'element' && (
          <UMLElementComponent key={selectedNode.id}
            node={selectedNode}
            nodes={nodes}
            edges={edges}
            update={patch => updateNodeData(selectedNode.id, patch)}
            onClose={clearSelection}
            onDelete={() => deleteNodes([selectedNode.id])}
            onDuplicate={() => duplicateNodes([selectedNode.id])}
            onSelectEdge={edgeId => select({ edgeId })}
            usedStereotypes={used.elements} />
        )}
        {selectedNode?.type === 'note' && (
          <UMLNoteComponent key={selectedNode.id}
            node={selectedNode}
            update={patch => updateNodeData(selectedNode.id, patch)}
            onDelete={() => deleteNodes([selectedNode.id])}
            onDuplicate={() => duplicateNodes([selectedNode.id])}
            onClose={clearSelection} />
        )}
        {selectedNode?.type === 'package' && (
          <UMLPackageComponent key={selectedNode.id}
            node={selectedNode}
            update={patch => updateNodeData(selectedNode.id, patch)}
            onDelete={() => deleteNodes([selectedNode.id])}
            onClose={clearSelection}
            usedStereotypes={used.packages} />
        )}
        {selectedEdge && (
          <UMLRelationshipComponent key={selectedEdge.id}
            edge={selectedEdge}
            nodes={nodes}
            update={patch => updateEdgeData(selectedEdge.id, patch)}
            onSwap={() => swapEdge(selectedEdge.id)}
            onDelete={() => setEdges(es => es.filter(e => e.id !== selectedEdge.id))}
            onClose={clearSelection}
            onSelectNode={nodeId => select({ nodeId })}
            diagramKind={diagramKind}
            onMoveMessage={selectedEdge.data?.kind === 'message' ? delta => moveMessage(selectedEdge.id, delta) : undefined}
            usedStereotypes={used.relationships} />
        )}
      </div>

      {menu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setMenu(undefined)} onContextMenu={e => { e.preventDefault(); setMenu(undefined); }} />
          <div className="popover fixed z-50 flex min-w-52 flex-col" role="menu"
            style={{ left: Math.min(menu.x, window.innerWidth - 220), top: Math.max(8, Math.min(menu.y, window.innerHeight - (menu.nodeId ? 90 : 110 + dMeta.palette.length * 30))) }}>
            {menu.nodeId ? (
              <>
                <button type="button" className="menu-item" onClick={() => { duplicateNodes([menu.nodeId!]); setMenu(undefined); }}>
                  <CopyIcon />Duplicate<span className="hint">Ctrl+D</span>
                </button>
                <div className="menu-sep" />
                <button type="button" className="menu-item danger" onClick={() => { deleteNodes([menu.nodeId!]); setMenu(undefined); }}>
                  <TrashIcon />Delete<span className="hint">Del</span>
                </button>
              </>
            ) : (
              <>
                <div className="menu-heading">Add here</div>
                {dMeta.palette.map(item => (
                  <button key={paletteKey(item)} type="button" className="menu-item"
                    onClick={() => { addNode(item, menu.flow); setMenu(undefined); }}>
                    <span className="text-[var(--ui-muted)]"><PaletteIcon item={item} /></span>{paletteLabel(item)}
                  </button>
                ))}
                <div className="menu-sep" />
                <button type="button" className="menu-item" onClick={() => { setMenu(undefined); runExport('png'); }}>Export PNG</button>
                <button type="button" className="menu-item" onClick={() => { setMenu(undefined); saveJson(); }}>
                  Save as JSON<span className="hint">Ctrl+S</span>
                </button>
              </>
            )}
          </div>
        </>
      )}

      {examplePicker && (
        <NewDiagramMenu
          onPick={addExampleDiagram} onClose={() => setExamplePicker(false)} />
      )}

      {toast && (
        <div role="status" className="popover fixed bottom-5 left-1/2 z-50 flex max-w-[min(36rem,calc(100vw-2rem))] -translate-x-1/2 flex-row items-start gap-2.5 !px-3.5 !py-2.5 text-[13px] text-[var(--ui-text)]">
          <span className="mt-px shrink-0 text-[var(--ui-danger)]"><AlertCircle /></span>
          <span className="leading-snug">{toast}</span>
          <button type="button" className="icon-btn -my-1 -mr-1.5 shrink-0" title="Dismiss" onClick={() => setToast(undefined)}><CloseIcon size={14} /></button>
        </div>
      )}

      <datalist id="uml-types">{typeNames.map(t => <option key={t} value={t} />)}</datalist>
      <datalist id="uml-multiplicities">{COMMON_MULTIPLICITIES.map(m => <option key={m} value={m} />)}</datalist>
    </div>
  );
}
