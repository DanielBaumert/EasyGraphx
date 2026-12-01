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
import { BehaviourContext, ClassLevelContext, DiagramKindContext, StructogramSelection, type BehaviourLink } from './components/reactflow/DiagramContext';
import CodeDialog from './components/CodeDialog';
import DocsDialog from './components/DocsDialog';
import PatternDialog from './components/PatternDialog';
import SearchDialog from './components/SearchDialog';
import HistoryDialog from './components/HistoryDialog';
import CompareBanner from './components/CompareBanner';
import { compareProjects, contentKey, loadVersion, saveVersion, type VersionMeta } from './api/Versions';
import { COL_W, PATTERNS, ROW_H, instantiatePattern, type Pattern } from './api/Patterns';
import CollabPanel from './components/collab/CollabPanel';
import RemoteCursors from './components/collab/RemoteCursors';
import { useCollab } from './components/collab/useCollab';
import { codeMode, listBehaviours } from './api/CodeGen';
import { buildPdf, type PdfPage } from './api/Pdf';
import { SEQUENCE_LAYOUT, allowedRelationshipKinds, diagramMeta, diagramTools, paletteKey, paletteLabel, type DiagramKind, type PaletteItem } from './api/Diagrams';
import { exampleDiagram } from './api/Examples';
import {
  createElementNode, createPage, demoDiagram, isContainerNode, downloadBlob, downloadProject, loadProjectFromLocalStorage, makeEdge, nextDiagramName, pickDiagramFile,
  parseProject, safeFileName, saveProjectToLocalStorage, serialize, serializeProject, singlePageProject,
  type Diagram, type DiagramPage, type Project, type UMLFlowEdge, type UMLFlowNode,
} from './api/Storage';
import {
  COMMON_MULTIPLICITIES, cloneNSBlocks, isSymmetricRelationship, relationshipMeta, createClassifier, createElement, newId,
  type ClassLevel, type NSBlock, type UMLNodeData, type UMLRelationship, type UMLRelationshipKind,
} from './api/Uml';
import { autoLayout, packageDescendants } from './api/Layout';
import { validateDiagram, type Issue } from './api/Validation';
import { crossDiagramIssues } from './api/CrossCheck';
import { exportPng, exportSvg, rasterize } from './api/Export';
import { exportStarUml, parseDiagramFile } from './api/StarUml';
import { MCP_DEFAULT_PORT, McpLink, type McpStatus } from './api/McpLink';

const nodeTypes: NodeTypes = { class: UMLClassNode, note: NoteView, package: PackageView, element: ElementView };
const edgeTypes: EdgeTypes = { uml: UMLEdge };
const snapGrid: [number, number] = [20, 20];
const THEME_KEY = 'easygraphx.theme';
const UML_PRIMITIVES = ['Boolean', 'Integer', 'Real', 'String', 'UnlimitedNatural'];
const SIDEBAR_KEY = 'easygraphx.sidebar';
const MCP_KEY = 'easygraphx.mcp';
/** "a" or "an" before a label. */
const article = (label: string) => (/^[aeiou]/i.test(label) ? 'an' : 'a');
const MCP_PORT_KEY = 'easygraphx.mcpPort';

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
  const { screenToFlowPosition, fitView, setCenter, getViewport, setViewport, getNodes } = useReactFlow<UMLFlowNode, UMLFlowEdge>();
  /** Pan/zoom of every diagram visited in this session, restored when switching back. */
  const viewports = useRef(new Map<string, Viewport>());
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLElement>(null);

  const [colorMode, setColorMode] = useState<ColorMode>(() => (localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark'));
  const [connectionKind, setConnectionKind] = useState<UMLRelationshipKind>('association');
  const [menu, setMenu] = useState<ContextMenu>();
  const [toast, setToast] = useState<string>();
  /** Alt held while connecting: allow a second relationship of the same kind between two elements. */
  const altDown = useRef(false);
  useEffect(() => {
    const track = (e: KeyboardEvent | MouseEvent) => { altDown.current = e.altKey; };
    const reset = () => { altDown.current = false; };
    window.addEventListener('keydown', track);
    window.addEventListener('keyup', track);
    window.addEventListener('mousemove', track);
    window.addEventListener('blur', reset);
    return () => {
      window.removeEventListener('keydown', track);
      window.removeEventListener('keyup', track);
      window.removeEventListener('mousemove', track);
      window.removeEventListener('blur', reset);
    };
  }, []);
  /** In-app confirmation (window.confirm is blocked in some embedded browsers and then silently says no). */
  const [confirmState, setConfirmState] = useState<{ message: string; action: string; run: () => void }>();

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
  /** Class diagrams: analysis (OOA) or design (OOD) level. */
  const classLevel: ClassLevel = diagramKind === 'class' && activePage.level === 'ooa' ? 'ooa' : 'ood';
  const tools = diagramTools(diagramKind, classLevel);
  const effectiveConnectionKind = tools.relationships.includes(connectionKind) ? connectionKind : tools.relationships[0];
  const setClassLevel = useCallback((level: ClassLevel) => {
    setPages(ps => ps.map(p => (p.id === activeId ? { ...p, level: level === 'ooa' ? 'ooa' : undefined } : p)));
  }, [activeId]);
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
  const [searchOpen, setSearchOpen] = useState(false);
  const [patternOpen, setPatternOpen] = useState<false | { x: number; y: number } | true>(false);
  /** Inserts a design pattern at `at` (diagram coordinates) or, with `true`, centred in the view. */
  const insertPattern = useCallback((pattern: Pattern, at: { x: number; y: number } | true) => {
    const w = (Math.max(...pattern.elements.map(e => e.col)) + 1) * COL_W, h = (Math.max(...pattern.elements.map(e => e.row)) + 1) * ROW_H;
    const canvas = canvasRef.current?.getBoundingClientRect();
    const center = screenToFlowPosition({ x: canvas ? canvas.left + canvas.width / 2 : window.innerWidth / 2, y: canvas ? canvas.top + canvas.height / 2 : window.innerHeight / 2 });
    const origin = at === true ? { x: center.x - w / 2 + 40, y: center.y - h / 2 + 40 } : at;
    const { nodes: add, edges: addEdges } = instantiatePattern(pattern, { x: Math.round(origin.x / 20) * 20, y: Math.round(origin.y / 20) * 20 });
    setNodes(ns => [...ns.map(n => (n.selected ? { ...n, selected: false } : n)), ...add.map(n => ({ ...n, selected: true }))]);
    setEdges(es => [...es.map(e => (e.selected ? { ...e, selected: false } : e)), ...addEdges]);
  }, [screenToFlowPosition, setNodes, setEdges]);
  /** Open documentation page (a page id, '' for the last one read). */
  const [docsPage, setDocsPage] = useState<string>();
  // Selected block of a structogram (canvas and outline editor share it).
  const [nsSelection, setNsSelection] = useState<{ blockId?: string; focus: number }>({ focus: 0 });
  const nsContext = useMemo(() => ({
    blockId: nsSelection.blockId,
    select: (blockId: string | undefined, focus?: boolean) => setNsSelection(s => ({ blockId, focus: focus ? s.focus + 1 : s.focus })),
  }), [nsSelection.blockId]);

  const renameDiagram = useCallback((id: string, name: string) => {
    setPages(ps => ps.map(p => (p.id === id ? { ...p, name } : p)));
  }, []);

  const duplicateDiagram = useCallback((id: string) => {
    const source = id === activeId ? storedActive() : pages.find(p => p.id === id);
    if (!source) return;
    const names = new Set(pages.map(p => p.name));
    let name = `${source.name} copy`;
    for (let i = 2; names.has(name); i++) name = `${source.name} copy ${i}`;
    // The copy keeps the diagram type (and the OOA / OOD level).
    insertDiagram({ ...createPage(name, structuredClone({ nodes: source.nodes, edges: source.edges }), source.kind), ...(source.level ? { level: source.level } : {}) }, id);
  }, [activeId, pages, storedActive, insertDiagram]);

  const deleteDiagram = useCallback((id: string) => {
    const page = pages.find(p => p.id === id);
    if (!page) return;
    const count = id === activeId ? nodes.length : page.nodes.length;
    const run = () => {
      const i = pages.findIndex(p => p.id === id);
      // The last diagram is replaced by an empty one of the same type: a project always has one.
      const replacement = pages.length < 2 ? createPage(nextDiagramName([], diagramMeta(page.kind).label.replace(/ diagram$/, '')), { nodes: [], edges: [] }, page.kind) : undefined;
      if (id === activeId) openPage(replacement ?? pages[i + 1] ?? pages[i - 1]);
      setPages(ps => (replacement ? [replacement] : ps.filter(p => p.id !== id)));
      history.forget(id);
    };
    if (count === 0) run();
    else setConfirmState({ message: `Delete the diagram “${page.name}” with ${count} element${count === 1 ? '' : 's'}?`, action: 'Delete', run });
  }, [pages, activeId, nodes.length, openPage, history]);

  /** Content of the last automatic version, to skip versions without changes. */
  const lastVersionKey = useRef<string>(undefined);
  /** Saves the current state as an automatic version (if it has content that is not saved yet). */
  const backupVersion = useCallback(async (name: string) => {
    const cur = currentProject();
    const key = contentKey(cur);
    if (key === lastVersionKey.current || cur.diagrams.every(d => (d.id === activeId ? nodes.length : d.nodes.length) === 0)) return;
    lastVersionKey.current = key;
    await saveVersion(cur, name, true);
  }, [currentProject, activeId, nodes.length]);
  useEffect(() => {
    if (lastVersionKey.current === undefined) lastVersionKey.current = contentKey(currentProject());
  }, [currentProject]);
  const backupRef = useRef(backupVersion);
  backupRef.current = backupVersion;
  useEffect(() => {
    const t = setInterval(() => void backupRef.current('Autosave'), 10 * 60_000);
    return () => clearInterval(t);
  }, []);

  /** Replaces the whole project; the current state is kept as a version first (unless `backup` is false). */
  const replaceProject = useCallback((p: Project, backup: string | false = 'Before replacing the project') => {
    if (backup) void backupVersion(backup);
    history.reset();
    setPages(p.diagrams);
    openPage(p.diagrams.find(d => d.id === p.activeId) ?? p.diagrams[0]);
  }, [history, openPage, backupVersion]);

  // ---------------------------------------------------------------- version history
  const [historyOpen, setHistoryOpen] = useState(false);
  const [comparing, setComparing] = useState<{ version: VersionMeta; project: Project }>();
  const comparison = useMemo(() => (comparing ? compareProjects(comparing.project, currentProject()) : []), [comparing, currentProject]);

  // ---------------------------------------------------------------- MCP live connection
  const [mcpPort, setMcpPort] = useState(() => {
    const v = Number(localStorage.getItem(MCP_PORT_KEY));
    return Number.isInteger(v) && v > 0 && v < 65536 ? v : MCP_DEFAULT_PORT;
  });
  const [mcpEnabled, setMcpEnabled] = useState(() => localStorage.getItem(MCP_KEY) === 'on');
  const [mcpStatus, setMcpStatus] = useState<McpStatus>('off');
  const [mcpActivity, setMcpActivity] = useState<{ tool: string; at: number }>();
  useEffect(() => localStorage.setItem(MCP_KEY, mcpEnabled ? 'on' : 'off'), [mcpEnabled]);
  useEffect(() => localStorage.setItem(MCP_PORT_KEY, String(mcpPort)), [mcpPort]);

  /** Changes made by the AI: the touched diagrams come from the server, all others stay as they are here. */
  const applyRemoteProject = useCallback((params: { project: unknown; changed: string[]; open?: string; tool?: string }) => {
    const remote = parseProject(JSON.stringify(params.project));
    const changed = new Set(params.changed);
    const local = new Map(pages.map(p => [p.id, p.id === activeId ? storedActive() : p]));
    const next = remote.diagrams.map(d => (changed.has(d.id) ? d : local.get(d.id) ?? d));
    const target = next.find(d => d.id === (params.open ?? activeId)) ?? next.find(d => d.id === activeId) ?? next[0];
    setPages(next);
    for (const id of local.keys()) if (!next.some(d => d.id === id)) history.forget(id);
    if (target.id !== activeId) openPage(target);
    else if (changed.has(activeId)) {
      // Keep the measured sizes until React Flow measures again, so edges don't jump.
      // The selection stays, too.
      const old = new Map(nodes.map(n => [n.id, n]));
      setNodes(target.nodes.map(n => {
        const o = old.get(n.id);
        return o ? { ...n, ...(o.measured ? { measured: o.measured } : {}), ...(o.selected ? { selected: true } : {}) } : n;
      }));
      setEdges(target.edges);
      if (nodes.length === 0 && target.nodes.length > 0) fitSoon();
    }
    if (params.tool) setMcpActivity({ tool: params.tool, at: Date.now() });
  }, [pages, activeId, storedActive, history, openPage, nodes, setNodes, setEdges, fitSoon]);

  const mcpHandlers = useRef({
    getProject: () => ({ project: {}, sizes: {} as Record<string, [number, number]> }),
    applyProject: applyRemoteProject,
  });
  mcpHandlers.current = {
    getProject: () => ({
      project: serializeProject(currentProject()),
      sizes: Object.fromEntries(nodes.flatMap(n => (n.measured?.width && n.measured?.height ? [[n.id, [n.measured.width, n.measured.height]]] : []))),
    }),
    applyProject: applyRemoteProject,
  };
  const mcpLink = useMemo(() => new McpLink({
    getProject: () => mcpHandlers.current.getProject(),
    applyProject: p => mcpHandlers.current.applyProject(p),
    onStatus: setMcpStatus,
  }), []);
  useEffect(() => {
    if (!mcpEnabled) return;
    mcpLink.start(mcpPort);
    return () => mcpLink.stop();
  }, [mcpLink, mcpEnabled, mcpPort]);

  // ---------------------------------------------------------------- co-working (WebRTC)
  const collab = useCollab({
    // Normalized like a loaded file, so that both sides compare the same form of every element.
    getProject: () => parseProject(JSON.stringify(serializeProject(currentProject()))),
    applyRemote: (project, changed) => applyRemoteProject({ project, changed }),
    // Joining replaces the project; it is kept as a version first.
    replaceProject: p => replaceProject(p, 'Before joining a co-work session'),
    // Following someone: show their diagram and view.
    onFollowView: v => {
      if (v.page !== activeId) {
        if (!pages.some(p => p.id === v.page)) return;
        switchDiagram(v.page);
        setTimeout(() => setCenter(v.x, v.y, { zoom: v.zoom, duration: 0 }), 80);
      } else setCenter(v.x, v.y, { zoom: v.zoom, duration: 150 });
    },
  });
  /** Centre of the visible canvas in diagram coordinates, and the zoom. */
  const viewOf = useCallback(() => {
    const r = canvasRef.current?.getBoundingClientRect();
    const c = screenToFlowPosition({ x: r ? r.left + r.width / 2 : window.innerWidth / 2, y: r ? r.top + r.height / 2 : window.innerHeight / 2 });
    return { page: activeId, x: c.x, y: c.y, zoom: getViewport().zoom };
  }, [activeId, screenToFlowPosition, getViewport]);
  const collabLive = collab.state.live;
  const collabPresenting = collab.presenting;
  const collabSendView = collab.sendView;
  // Somebody new joins while this user presents: they follow, too.
  const collabPresent = collab.present;
  const participantCount = collab.state.participants.length;
  useEffect(() => { if (collabPresenting) collabPresent(true); }, [participantCount, collabPresenting, collabPresent]);
  // A new diagram, presenting or a new participant: tell the others what is visible now.
  useEffect(() => {
    if (!collabLive) return;
    const t = setTimeout(() => collabSendView(viewOf()), 150);
    return () => clearTimeout(t);
  }, [collabLive, collabPresenting, collabSendView, viewOf, collab.state.participants.length]);
  const collabRole = collab.state.role;
  const collabSync = collab.sync;
  useEffect(() => {
    if (!collabRole) return;
    const t = setTimeout(collabSync, 120);
    return () => clearTimeout(t);
  }, [collabRole, collabSync, currentProject]);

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
    // OOA offers fewer relationship kinds than OOD.
    const offered = allowed.filter(k => tools.relationships.includes(k) || k === 'anchor');
    if (offered.length) allowed.splice(0, allowed.length, ...offered);
    const chosen = kind && allowed.includes(kind) ? kind : allowed[0];
    // The same relationship twice between the same elements is almost always an accidental second drag.
    // Messages and transitions repeat by nature; with Alt held a second one is added on purpose
    // (e.g. a billing and a delivery address).
    if (chosen !== 'message' && chosen !== 'transition' && !altDown.current) {
      const same = edges.find(e => e.data?.kind === chosen && ((e.source === source && e.target === target) || (isSymmetricRelationship(chosen) && e.source === target && e.target === source)));
      if (same) {
        setEdges(es => es.map(e => (e.selected === (e.id === same.id) ? e : { ...e, selected: e.id === same.id })));
        setNodes(ns => ns.map(n => (n.selected ? { ...n, selected: false } : n)));
        setToast(`These elements are already connected by this ${relationshipMeta(chosen).label.toLowerCase()} (selected). Hold Alt while dragging to add a second one.`);
        return undefined;
      }
    }
    // Messages are appended at the end of the interaction.
    const order = chosen === 'message' ? Math.max(0, ...edges.map(e => e.data?.order ?? 0)) + 1 : undefined;
    const edge = makeEdge(source, target, chosen, order !== undefined ? { order } : {});
    setEdges(es => [...es.map(e => (e.selected ? { ...e, selected: false } : e)), edge]);
    return edge;
  }, [effectiveConnectionKind, nodes, edges, setEdges, setNodes, diagramKind, dMeta.label, tools.relationships]);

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
      // Structogram blocks get new ids so selecting a block highlights it in one copy only.
      if (data.__type__ === 'element' && data.blocks) data.blocks = cloneNSBlocks(data.blocks);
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
    setNsSelection(s => ({ ...s, blockId: undefined }));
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

  // ---------------------------------------------------------------- PDF
  const [busy, setBusy] = useState<string>();
  /** Waits until React Flow has rendered and measured `count` nodes. */
  const waitForNodes = useCallback(async (count: number) => {
    for (let i = 0; i < 80; i++) {
      await new Promise(r => requestAnimationFrame(() => setTimeout(r, 25)));
      const ns = getNodes();
      if (ns.length === count && ns.every(n => n.measured?.width && n.measured?.height)
        && (rootRef.current?.querySelectorAll('.react-flow__node').length ?? 0) === count) break;
    }
    // One more frame for the edges, which are drawn from the measured nodes.
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 60)));
  }, [getNodes]);

  const runPdfExport = useCallback(async (all: boolean) => {
    const root = rootRef.current;
    if (!root || busy) return;
    const project = currentProject();
    const list = all ? project.diagrams.filter(d => (d.id === activeId ? nodes.length : d.nodes.length) > 0) : [activePage];
    if (list.length === 0 || (!all && nodes.length === 0)) { setToast('Nothing to export: the diagram is empty.'); return; }
    setBusy(all ? 'Exporting all diagrams…' : 'Exporting PDF…');
    // Printed pages use the light theme.
    const wasDark = colorMode === 'dark';
    if (wasDark) setColorMode('light');
    setNsSelection(s => ({ ...s, blockId: undefined }));
    const pdfPages: PdfPage[] = [];
    const original = { id: activeId, nodes, edges, viewport: getViewport() };
    clearSelection();
    try {
      await new Promise(r => setTimeout(r, 80));
      const pdfBg = '#ffffff';
      for (const page of list) {
        if (page.id !== original.id) {
          // Render the other diagram off the user's way: same canvas, restored afterwards.
          setActiveId(page.id);
          setNodes(page.nodes);
          setEdges(page.edges);
          await waitForNodes(page.nodes.length);
        } else if (all) {
          setActiveId(original.id);
          setNodes(original.nodes.map(n => ({ ...n, selected: false })));
          setEdges(original.edges.map(e => ({ ...e, selected: false })));
          await waitForNodes(original.nodes.length);
        }
        const ns = getNodes();
        const size = Math.max(1, ...ns.map(n => Math.abs(n.position.x) + (n.measured?.width ?? 0)), ...ns.map(n => Math.abs(n.position.y) + (n.measured?.height ?? 0)));
        const scale = Math.max(1, Math.min(3, 3300 / size));
        const { canvas } = await rasterize(root, ns, pdfBg, scale);
        pdfPages.push({ title: page.name, subtitle: diagramMeta(page.kind).label, canvas, pixelRatio: scale });
      }
      const blob = await buildPdf(pdfPages, all ? 'EasyGraphx project' : activePage.name);
      downloadBlob(blob, safeFileName(all ? 'diagrams' : activePage.name, 'pdf'));
    } catch (err) {
      setToast(err instanceof Error ? err.message : String(err));
    } finally {
      if (all) {
        setActiveId(original.id);
        setNodes(original.nodes);
        setEdges(original.edges);
        setViewport(original.viewport);
      }
      if (wasDark) setColorMode('dark');
      setBusy(undefined);
    }
  }, [busy, colorMode, currentProject, activeId, activePage, nodes, edges, getViewport, setViewport, clearSelection, setNodes, setEdges, waitForNodes, getNodes]);

  // ---------------------------------------------------------------- code generation
  const [codeOpen, setCodeOpen] = useState(false);
  const canGenerate = !!codeMode(diagramKind, nodes);
  const behaviours = useMemo(() => listBehaviours(currentProject().diagrams), [currentProject]);

  /** Adds a diagram after the open one without opening it. */
  const addPageQuietly = useCallback((page: DiagramPage) => {
    setPages(ps => {
      const i = ps.findIndex(p => p.id === activeId);
      const next = [...ps];
      next.splice(i < 0 ? next.length : i + 1, 0, page);
      return next;
    });
  }, [activeId]);

  const behaviourLink: BehaviourLink = useMemo(() => ({
    behaviours,
    create: (kind, title, signature) => {
      const name = nextDiagramName(pages, title);
      if (kind === 'structogram') {
        const node = createElementNode(newId('structogram'), { x: 0, y: 0 }, createElement('structogram', { name: signature, blocks: [] }));
        node.width = 360;
        addPageQuietly(createPage(name, { nodes: [node], edges: [] }, 'structogram'));
        setToast(`Created the structogram “${name}”. Open it to fill in the blocks.`);
        return node.id;
      }
      const start = createElementNode(newId('terminator'), { x: 10, y: 0 }, createElement('terminator', { name: signature }));
      const step = createElementNode(newId('process'), { x: 0, y: 100 }, createElement('process', { name: 'Operation' }));
      const stop = createElementNode(newId('terminator'), { x: 10, y: 200 }, createElement('terminator', { name: 'End' }));
      addPageQuietly(createPage(name, { nodes: [start, step, stop], edges: [makeEdge(start.id, step.id, 'flow'), makeEdge(step.id, stop.id, 'flow')] }, 'flowchart'));
      setToast(`Created the program flowchart “${name}”. Open it to draw the flow.`);
      return start.id;
    },
    open: id => {
      const page = currentProject().diagrams.find(p => p.nodes.some(n => n.id === id));
      if (!page) return;
      if (page.id !== activeId) switchDiagram(page.id);
      setNodes(ns => ns.map(n => ({ ...n, selected: n.id === id })));
    },
  }), [behaviours, pages, addPageQuietly, currentProject, activeId, switchDiagram, setNodes]);

  /** Flowchart → new structogram diagram (one structogram per program). */
  const createStructogramDiagram = useCallback((programs: { name: string; blocks: NSBlock[] }[]) => {
    let x = 0;
    const ns = programs.map(p => {
      const n = createElementNode(newId('structogram'), { x, y: 0 }, createElement('structogram', { name: p.name, blocks: cloneNSBlocks(p.blocks) }));
      n.width = 420;
      x += 480;
      return n;
    });
    setCodeOpen(false);
    insertDiagram(createPage(nextDiagramName(pages, `${activePage.name} (structogram)`), { nodes: ns, edges: [] }, 'structogram'));
  }, [insertDiagram, pages, activePage.name]);

  const issues = useMemo(() => {
    const live = pages.map(p => (p.id === activeId ? { ...p, nodes, edges } : p));
    const page = live.find(p => p.id === activeId);
    return [...validateDiagram(nodes, edges, diagramKind, classLevel), ...(page ? crossDiagramIssues(page, live) : [])];
  }, [nodes, edges, diagramKind, classLevel, pages, activeId]);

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
      // F1 opens the documentation of the open diagram type, also while typing.
      if (e.key === 'F1') { e.preventDefault(); setDocsPage(diagramKind); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && !e.shiftKey) { e.preventDefault(); setSearchOpen(true); return; }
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
  }, [history, duplicateNodes, nodes, saveJson, clearSelection, diagramKind]);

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
        palette={tools.palette}
        relationshipKinds={tools.relationships}
        classLevel={diagramKind === 'class' ? classLevel : undefined}
        onClassLevel={setClassLevel}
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
          setConfirmState({ message: 'Close all diagrams and start a new, empty project?', action: 'New project', run: () => replaceProject(singlePageProject({ nodes: [], edges: [] }, 'Diagram 1')) });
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
        onExportPdf={() => runPdfExport(false)}
        onExportPdfAll={() => runPdfExport(true)}
        onCode={canGenerate ? () => setCodeOpen(true) : undefined}
        codeLabel={diagramKind === 'er' ? 'SQL' : 'Code'}
        isDark={isDark}
        onToggleTheme={() => setColorMode(isDark ? 'light' : 'dark')}
        issues={issues}
        onIssueClick={focusIssue}
        onHelp={() => setDocsPage(diagramKind)}
        onPattern={diagramKind === 'class' ? () => setPatternOpen(true) : undefined}
        onSearch={() => setSearchOpen(true)}
        onHistory={() => setHistoryOpen(true)}
        collab={<CollabPanel collab={collab} diagramName={id => pages.find(p => p.id === id)?.name} onGoTo={switchDiagram} />}
        mcp={{ enabled: mcpEnabled, status: mcpStatus, port: mcpPort, activity: mcpActivity, setEnabled: setMcpEnabled, setPort: setMcpPort }}
      />

      <DiagramKindContext.Provider value={diagramKind}>
      <ClassLevelContext.Provider value={classLevel}>
      <BehaviourContext.Provider value={behaviourLink}>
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
        <main ref={canvasRef} className="relative min-w-0 grow"
          onMouseMove={collab.state.live ? e => { const f = screenToFlowPosition({ x: e.clientX, y: e.clientY }); collab.sendCursor(activeId, f.x, f.y); } : undefined}>
          <DiagramKindContext.Provider value={diagramKind}>
          <StructogramSelection.Provider value={nsContext}>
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
            onMove={collab.state.live ? () => collab.sendView(viewOf()) : undefined}
            // Panning or zooming oneself ends following someone (programmatic moves have no event).
            onMoveStart={e => { if (e && collab.following) collab.follow(undefined); }}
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
            <RemoteCursors store={collab.cursors} page={activeId} />
            <Controls position="bottom-left" showInteractive={false} />
            {nodes.length > 0 && <MiniMap position="bottom-left" style={{ marginLeft: 58, width: 168, height: 112 }} pannable zoomable />}
          </ReactFlow>
          </StructogramSelection.Provider>
          </DiagramKindContext.Provider>

          {collab.following && (() => {
            const who = collab.state.participants.find(p => p.id === collab.following);
            return (
              <div className="absolute left-1/2 top-3 z-10 flex -translate-x-1/2 flex-row items-center gap-2 rounded-full py-1 pl-3 pr-1 text-[12.5px] font-medium text-white shadow-lg"
                style={{ background: who?.color ?? 'var(--ui-accent)' }} role="status">
                {collab.presenter === collab.following ? `${who?.name ?? 'Someone'} is presenting` : `Following ${who?.name ?? 'someone'}`}
                <button type="button" className="rounded-full bg-black/25 px-2 py-0.5 text-[12px] hover:bg-black/40" onClick={() => collab.follow(undefined)}>Stop</button>
              </div>
            );
          })()}
          {collab.presenting && (
            <div className="absolute left-1/2 top-3 z-10 flex -translate-x-1/2 flex-row items-center gap-2 rounded-full py-1 pl-3 pr-1 text-[12.5px] font-medium text-white shadow-lg"
              style={{ background: collab.state.self.color }} role="status">
              You are presenting – the others see your view
              <button type="button" className="rounded-full bg-black/25 px-2 py-0.5 text-[12px] hover:bg-black/40" onClick={() => collab.present(false)}>Stop</button>
            </div>
          )}
          {comparing && (
            <CompareBanner version={comparing.version} changes={comparison} activeId={activeId}
              onGo={switchDiagram} onStop={() => setComparing(undefined)} />
          )}

          {nodes.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
              <div className="surface pointer-events-auto flex max-w-sm flex-col items-center gap-3 rounded-xl px-8 py-7 text-center">
                <div className="text-[15px] font-semibold text-[var(--ui-text)]">Start {article(dMeta.label)} {dMeta.label.toLowerCase()}</div>
                <p className="hint-text">
                  {dMeta.description} Add elements from the toolbar or right-click the canvas. Drag from a dot on an element&apos;s border to connect it.
                </p>
                <div className="flex flex-row gap-2 pt-1">
                  <button type="button" className="btn btn-primary" onClick={() => addNode(tools.palette[0])}>Add {paletteLabel(tools.palette[0]).toLowerCase()}</button>
                  <button type="button" className="btn btn-secondary" onClick={() => replaceDiagram({ format: 'easygraphx', version: 2, ...structuredClone(exampleDiagram(diagramKind)) })}>Load example</button>
                </div>
                <button type="button" className="doc-link text-[12.5px]" onClick={() => setDocsPage(diagramKind)}>How does {article(dMeta.label)} {dMeta.label.toLowerCase()} work? (F1)</button>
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
            relationshipKinds={tools.relationships}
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
            nsSelectedId={nsSelection.blockId}
            onNSSelect={blockId => nsContext.select(blockId)}
            nsFocus={nsSelection.focus}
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
      </BehaviourContext.Provider>
      </ClassLevelContext.Provider>
      </DiagramKindContext.Provider>

      {codeOpen && (
        <CodeDialog kind={diagramKind} analysis={diagramKind === 'class' && classLevel === 'ooa'} name={activePage.name} nodes={nodes} edges={edges} pages={currentProject().diagrams}
          onClose={() => setCodeOpen(false)} onCreateStructogram={createStructogramDiagram} />
      )}
      {confirmState && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={e => { if (e.target === e.currentTarget) setConfirmState(undefined); }}
          onKeyDown={e => { e.stopPropagation(); if (e.key === 'Escape') setConfirmState(undefined); }}>
          <div role="alertdialog" aria-modal="true" aria-label={confirmState.action} className="popover flex w-[26rem] max-w-full flex-col gap-4 !p-4">
            <p className="text-[13.5px] leading-snug text-[var(--ui-text)]">{confirmState.message}</p>
            <div className="flex flex-row justify-end gap-2">
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmState(undefined)}>Cancel</button>
              <button type="button" className="btn btn-danger" autoFocus onClick={() => { const r = confirmState.run; setConfirmState(undefined); r(); }}>{confirmState.action}</button>
            </div>
          </div>
        </div>
      )}
      {busy && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20">
          <div className="popover !px-4 !py-3 text-[13px] text-[var(--ui-text)]">{busy}</div>
        </div>
      )}

      {menu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setMenu(undefined)} onContextMenu={e => { e.preventDefault(); setMenu(undefined); }} />
          <div className="popover fixed z-50 flex min-w-52 flex-col" role="menu"
            style={{ left: Math.min(menu.x, window.innerWidth - 220), top: Math.max(8, Math.min(menu.y, window.innerHeight - (menu.nodeId ? 90 : 110 + tools.palette.length * 30))) }}>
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
                {tools.palette.map(item => (
                  <button key={paletteKey(item)} type="button" className="menu-item"
                    onClick={() => { addNode(item, menu.flow); setMenu(undefined); }}>
                    <span className="text-[var(--ui-muted)]"><PaletteIcon item={item} /></span>{paletteLabel(item)}
                  </button>
                ))}
                {diagramKind === 'class' && (
                  <button type="button" className="menu-item" onClick={() => { setPatternOpen(menu.flow); setMenu(undefined); }}>Insert design pattern…</button>
                )}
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

      {historyOpen && (
        <HistoryDialog onClose={() => setHistoryOpen(false)}
          onSave={async name => { const v = await saveVersion(currentProject(), name); if (v) lastVersionKey.current = contentKey(currentProject()); return !!v; }}
          onCompare={async v => {
            try { setComparing({ version: v, project: await loadVersion(v.id) }); setHistoryOpen(false); } catch (e) { setToast(e instanceof Error ? e.message : String(e)); }
          }}
          onRestore={v => setConfirmState({
            message: `Restore “${v.name}”? The current state is saved as a version first, so you can go back.`, action: 'Restore',
            run: async () => {
              try {
                const p = await loadVersion(v.id);
                await saveVersion(currentProject(), `Before restoring “${v.name}”`, true);
                setComparing(undefined);
                replaceProject(p, false);
                setHistoryOpen(false);
              } catch (e) { setToast(e instanceof Error ? e.message : String(e)); }
            },
          })} />
      )}

      {searchOpen && (
        <SearchDialog project={currentProject} onClose={() => setSearchOpen(false)}
          onApply={(project, changed) => applyRemoteProject({ project, changed })}
          onGo={hit => {
            setSearchOpen(false);
            if (hit.page.id !== activeId) switchDiagram(hit.page.id);
            const byId = new Map(hit.page.nodes.map(n => [n.id, n]));
            const at = (id?: string) => { const n = id ? byId.get(id) : undefined; return n ? { x: n.position.x + (n.measured?.width ?? n.width ?? 160) / 2, y: n.position.y + (n.measured?.height ?? n.height ?? 80) / 2 } : undefined; };
            const edge = hit.edgeId ? hit.page.edges.find(e => e.id === hit.edgeId) : undefined;
            const a = at(hit.nodeId ?? edge?.source), b = edge ? at(edge.target) : undefined;
            // After the diagram switch has been applied.
            setTimeout(() => {
              select({ nodeId: hit.nodeId, edgeId: hit.edgeId });
              if (a) setCenter(b ? (a.x + b.x) / 2 : a.x, b ? (a.y + b.y) / 2 : a.y, { zoom: Math.max(getViewport().zoom, 0.9), duration: 300 });
            }, 80);
          }} />
      )}

      {patternOpen && (
        <PatternDialog canInsert={classLevel !== 'ooa'} onClose={() => setPatternOpen(false)}
          onDocs={id => { setPatternOpen(false); setDocsPage(`pattern-${id}`); }}
          onInsert={pattern => { insertPattern(pattern, patternOpen); setPatternOpen(false); }} />
      )}

      {docsPage !== undefined && (
        <DocsDialog initialId={docsPage} onClose={() => setDocsPage(undefined)}
          canInsertPattern={diagramKind === 'class' && classLevel !== 'ooa'}
          onInsertPattern={id => { const pt = PATTERNS.find(x => x.id === id); if (pt) { insertPattern(pt, true); setDocsPage(undefined); } }}
          onOpenExample={kind => { setDocsPage(undefined); addExampleDiagram(kind); }}
          onNewDiagram={kind => { setDocsPage(undefined); addDiagram(kind); }} />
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
      <datalist id="sql-types">{['INTEGER', 'BIGINT', 'DECIMAL(10,2)', 'REAL', 'VARCHAR(100)', 'VARCHAR(255)', 'CHAR(10)', 'TEXT', 'DATE', 'TIME', 'TIMESTAMP', 'BOOLEAN'].map(t => <option key={t} value={t} />)}</datalist>
      <datalist id="uml-multiplicities">{COMMON_MULTIPLICITIES.map(m => <option key={m} value={m} />)}</datalist>
    </div>
  );
}
