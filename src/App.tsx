import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import '@xyflow/react/dist/style.css';
import {
  Background, ConnectionMode, Controls, MiniMap, ReactFlow, useEdgesState, useNodesState, useReactFlow,
  type ColorMode, type Connection, type EdgeTypes, type FinalConnectionState, type NodeTypes, type OnNodeDrag,
} from '@xyflow/react';
import UMLClassNode from './components/reactflow/ClassView';
import NoteView from './components/reactflow/NoteView';
import PackageView from './components/reactflow/PackageView';
import UMLEdge from './components/reactflow/UMLEdge';
import UMLMarkers from './components/reactflow/Markers';
import FloatingConnectionLine from './components/reactflow/FloatingConnectionLine';
import { UMLClassComponent, UMLNoteComponent, UMLPackageComponent, UMLRelationshipComponent } from './components';
import Toolbar from './components/Toolbar';
import { ADD_ITEMS, type AddKind } from './components/toolbarItems';
import {
  demoDiagram, downloadDiagram, loadFromLocalStorage, makeEdge, pickDiagramFile, saveSnapshot, serialize,
  type Diagram, type UMLFlowEdge, type UMLFlowNode,
} from './api/Storage';
import {
  COMMON_MULTIPLICITIES, DEPENDENCY_STEREOTYPES, END_PROPERTIES, createClassifier, newId,
  type UMLGeneralizationSet, type UMLNodeData, type UMLRelationship, type UMLRelationshipKind,
} from './api/Uml';
import { autoLayout, packageDescendants } from './api/Layout';
import { validateDiagram, type Issue } from './api/Validation';
import { exportPng, exportSvg } from './api/Export';
import { exportStarUml } from './api/StarUml';

const nodeTypes: NodeTypes = { class: UMLClassNode, note: NoteView, package: PackageView };
const edgeTypes: EdgeTypes = { uml: UMLEdge };
const snapGrid: [number, number] = [20, 20];
const THEME_KEY = 'easygraphx.theme';
const UML_PRIMITIVES = ['Boolean', 'Integer', 'Real', 'String', 'UnlimitedNatural'];
const CLASS_STEREOTYPES = ['entity', 'control', 'boundary', 'utility', 'auxiliary', 'focus', 'implementationClass', 'metaclass', 'type', 'specification'];

type ContextMenu = { x: number; y: number; flow: { x: number; y: number }; nodeId?: string };

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
}

function snapshot(nodes: UMLFlowNode[], edges: UMLFlowEdge[]) {
  return JSON.stringify(serialize(nodes, edges));
}

/** Undo/redo over debounced snapshots of the serialisable diagram state; also autosaves. */
function useHistory(nodes: UMLFlowNode[], edges: UMLFlowEdge[], apply: (d: Diagram) => void) {
  const state = useRef({ past: [] as string[], future: [] as string[], current: snapshot(nodes, edges) });
  const [, rerender] = useState(0);
  const latest = useRef({ nodes, edges });
  latest.current = { nodes, edges };

  const commit = useCallback(() => {
    const snap = snapshot(latest.current.nodes, latest.current.edges);
    const h = state.current;
    if (snap === h.current) return;
    h.past.push(h.current);
    if (h.past.length > 200) h.past.shift();
    h.future = [];
    h.current = snap;
    saveSnapshot(snap);
    rerender(x => x + 1);
  }, []);

  useEffect(() => {
    const t = setTimeout(commit, 400);
    return () => clearTimeout(t);
  }, [nodes, edges, commit]);

  const step = useCallback((from: 'past' | 'future') => {
    commit();
    const h = state.current;
    const snap = h[from].pop();
    if (snap === undefined) return;
    (from === 'past' ? h.future : h.past).push(h.current);
    h.current = snap;
    // Our own serialisation — parse directly so the snapshot round-trips exactly.
    apply(JSON.parse(snap) as Diagram);
    saveSnapshot(snap);
    rerender(x => x + 1);
  }, [apply, commit]);

  return {
    undo: () => step('past'),
    redo: () => step('future'),
    canUndo: state.current.past.length > 0,
    canRedo: state.current.future.length > 0,
  };
}

export default function App() {
  const initial = useMemo(() => loadFromLocalStorage() ?? demoDiagram(), []);
  const [nodes, setNodes, onNodesChange] = useNodesState<UMLFlowNode>(initial.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<UMLFlowEdge>(initial.edges);
  const { screenToFlowPosition, fitView, setCenter } = useReactFlow<UMLFlowNode, UMLFlowEdge>();
  const rootRef = useRef<HTMLDivElement>(null);

  const [colorMode, setColorMode] = useState<ColorMode>(() => (localStorage.getItem(THEME_KEY) as ColorMode) || 'dark');
  const [connectionKind, setConnectionKind] = useState<UMLRelationshipKind>('association');
  const [menu, setMenu] = useState<ContextMenu>();
  const [toast, setToast] = useState<string>();

  useEffect(() => localStorage.setItem(THEME_KEY, colorMode), [colorMode]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(undefined), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const applyDiagram = useCallback((d: Diagram) => {
    setNodes(d.nodes);
    setEdges(d.edges);
  }, [setNodes, setEdges]);
  const history = useHistory(nodes, edges, applyDiagram);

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

  const addNode = useCallback((kind: AddKind, at?: { x: number; y: number }) => {
    const pos = at ?? screenToFlowPosition({ x: window.innerWidth / 2 - 100, y: window.innerHeight / 2 - 60 });
    const position = { x: Math.round(pos.x / 20) * 20, y: Math.round(pos.y / 20) * 20 };
    const id = newId(kind);
    let node: UMLFlowNode;
    if (kind === 'note') node = { id, type: 'note', position, data: { __type__: 'note', text: 'Comment' } };
    else if (kind === 'package') node = { id, type: 'package', position, width: 420, height: 300, zIndex: -1, data: { __type__: 'package', name: 'package' } };
    else node = { id, type: 'class', position, data: createClassifier(kind) };
    setNodes(ns => [...ns.map(n => (n.selected ? { ...n, selected: false } : n)), { ...node, selected: true }]);
    setEdges(es => es.map(e => (e.selected ? { ...e, selected: false } : e)));
  }, [screenToFlowPosition, setNodes, setEdges]);

  const createEdge = useCallback((source: string, target: string, kind: UMLRelationshipKind = connectionKind) => {
    const types = new Map(nodes.map(n => [n.id, n.type]));
    const isNote = types.get(source) === 'note' || types.get(target) === 'note';
    const edge = makeEdge(source, target, isNote ? 'anchor' : kind);
    setEdges(es => [...es.map(e => (e.selected ? { ...e, selected: false } : e)), edge]);
    return edge;
  }, [connectionKind, nodes, setEdges]);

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

  /**
   * A generalization set is identified by its name + general classifier. Editing the constraints
   * of one member updates all members; typing the name of an existing set joins it.
   */
  const updateGeneralizationSet = useCallback((edgeId: string, gs: UMLGeneralizationSet | undefined) => {
    setEdges(es => {
      const edge = es.find(e => e.id === edgeId);
      if (!edge?.data) return es;
      const oldName = edge.data.generalizationSet?.name.trim();
      const newName = gs?.name.trim();
      const inSet = (e: UMLFlowEdge, name: string) => e.id !== edgeId && e.target === edge.target
        && e.data?.kind === 'generalization' && e.data.generalizationSet?.name.trim() === name;
      let next = gs;
      if (gs && newName && newName !== oldName) {
        const existing = es.find(e => inSet(e, newName));
        if (existing?.data?.generalizationSet) next = { ...existing.data.generalizationSet, name: gs.name };
      }
      return es.map(e => {
        if (e.id === edgeId) return { ...e, data: { ...edge.data!, generalizationSet: next } };
        if (next && newName && newName === oldName && inSet(e, newName)) {
          return { ...e, data: { ...e.data!, generalizationSet: { ...next, name: e.data!.generalizationSet!.name } } };
        }
        return e;
      });
    });
  }, [setEdges]);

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
    if (node.type !== 'package') return;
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
      if (kind === 'png') await exportPng(root, nodes, bg); else exportSvg(root, nodes, bg);
    } catch (err) {
      setToast(err instanceof Error ? err.message : String(err));
    }
  }, [clearSelection, nodes]);

  const runStarUmlExport = useCallback(() => {
    try {
      const warnings = exportStarUml(nodes, edges);
      if (warnings.length) setToast(`StarUML export: ${warnings.join(' ')}`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : String(err));
    }
  }, [nodes, edges]);

  const issues = useMemo(() => validateDiagram(nodes, edges), [nodes, edges]);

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
      else if (mod && key === 's') { e.preventDefault(); downloadDiagram(nodes, edges); }
      else if (key === 'escape') { setMenu(undefined); clearSelection(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [history, duplicateNodes, nodes, edges, clearSelection]);

  const typeNames = useMemo(
    () => [...new Set([...UML_PRIMITIVES, ...nodes.flatMap(n => (n.type === 'class' && n.data.name.trim() ? [n.data.name.trim()] : []))])],
    [nodes],
  );

  const openMenu = (e: ReactMouseEvent | MouseEvent, nodeId?: string) => {
    e.preventDefault();
    setMenu({ x: e.clientX, y: e.clientY, flow: screenToFlowPosition({ x: e.clientX, y: e.clientY }), nodeId });
  };

  const isDark = colorMode === 'dark';

  return (
    <div ref={rootRef} className={`uml-root ${isDark ? 'dark' : ''}`} style={{ width: '100vw', height: '100vh' }}>
      <UMLMarkers />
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
        <Background gap={20} />
        <Controls position="bottom-left" showInteractive={false} />
        <MiniMap position="bottom-left" style={{ marginLeft: 56 }} pannable zoomable />
      </ReactFlow>

      <Toolbar
        connectionKind={connectionKind}
        setConnectionKind={setConnectionKind}
        onAdd={k => addNode(k)}
        onLayout={() => { setNodes(ns => autoLayout(ns, edges)); setTimeout(fit, 50); }}
        onFit={fit}
        onUndo={history.undo}
        onRedo={history.redo}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        onNew={() => replaceDiagram({ format: 'easygraphx', version: 2, nodes: [], edges: [] })}
        onDemo={() => replaceDiagram(demoDiagram())}
        onImport={() => pickDiagramFile().then(replaceDiagram).catch(err => setToast(`Import failed: ${err instanceof Error ? err.message : err}`))}
        onExportJson={() => downloadDiagram(nodes, edges)}
        onExportPng={() => runExport('png')}
        onExportSvg={() => runExport('svg')}
        onExportStarUml={runStarUmlExport}
        isDark={isDark}
        onToggleTheme={() => setColorMode(isDark ? 'light' : 'dark')}
        issues={issues}
        onIssueClick={focusIssue}
      />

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
          onAddRelationship={(target, kind) => createEdge(selectedNode.id, target, kind)} />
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
          onClose={clearSelection} />
      )}
      {selectedEdge && (
        <UMLRelationshipComponent key={selectedEdge.id}
          edge={selectedEdge}
          nodes={nodes}
          update={patch => updateEdgeData(selectedEdge.id, patch)}
          onSwap={() => swapEdge(selectedEdge.id)}
          onUpdateGeneralizationSet={gs => updateGeneralizationSet(selectedEdge.id, gs)}
          onDelete={() => setEdges(es => es.filter(e => e.id !== selectedEdge.id))}
          onClose={clearSelection}
          onSelectNode={nodeId => select({ nodeId })} />
      )}

      {menu && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setMenu(undefined)} onContextMenu={e => { e.preventDefault(); setMenu(undefined); }} />
          <div className="fixed z-30 flex min-w-44 flex-col rounded border-2 border-sky-400 bg-white dark:bg-[#3e3e3e] p-1 text-sm shadow-lg"
            style={{ left: menu.x, top: menu.y }}>
            {menu.nodeId ? (
              <>
                <button type="button" className="ctx-item" onClick={() => { duplicateNodes([menu.nodeId!]); setMenu(undefined); }}>Duplicate</button>
                <button type="button" className="ctx-item hover:!bg-red-500" onClick={() => { deleteNodes([menu.nodeId!]); setMenu(undefined); }}>Delete</button>
              </>
            ) : (
              <>
                {ADD_ITEMS.map(item => (
                  <button key={item.kind} type="button" className="ctx-item"
                    onClick={() => { addNode(item.kind, menu.flow); setMenu(undefined); }}>
                    Add {item.label}
                  </button>
                ))}
                <hr className="my-1 border-gray-300 dark:border-gray-500" />
                <button type="button" className="ctx-item" onClick={() => { setMenu(undefined); runExport('png'); }}>Export PNG</button>
                <button type="button" className="ctx-item" onClick={() => { setMenu(undefined); downloadDiagram(nodes, edges); }}>Save as JSON</button>
              </>
            )}
          </div>
        </>
      )}

      {toast && (
        <div className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 rounded bg-red-600 px-4 py-2 text-sm text-white shadow-lg">{toast}</div>
      )}

      <datalist id="uml-types">{typeNames.map(t => <option key={t} value={t} />)}</datalist>
      <datalist id="uml-multiplicities">{COMMON_MULTIPLICITIES.map(m => <option key={m} value={m} />)}</datalist>
      <datalist id="uml-stereotypes">{CLASS_STEREOTYPES.map(s => <option key={s} value={s} />)}</datalist>
      <datalist id="uml-end-properties">{END_PROPERTIES.map(p => <option key={p} value={p} />)}</datalist>
      <datalist id="uml-generalization-sets">
        {[...new Set(edges.flatMap(e => (e.data?.generalizationSet?.name.trim() ? [e.data.generalizationSet.name.trim()] : [])))].map(n => <option key={n} value={n} />)}
      </datalist>
      <datalist id="uml-dependency-stereotypes">{DEPENDENCY_STEREOTYPES.map(s => <option key={s} value={s} />)}</datalist>
    </div>
  );
}
