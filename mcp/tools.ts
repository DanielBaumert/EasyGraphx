/**
 * The MCP tools: pure operations on an EasyGraphx project. The server loads the project from the
 * running app (live) or from a JSON file, runs a tool on it and writes the changed diagrams back.
 */
import {
  DIAGRAM_KINDS, allowedRelationshipKinds, diagramMeta, diagramTools, isDiagramKind, paletteLabel, type DiagramKind, type PaletteItem,
} from '../src/api/Diagrams';
import {
  CLASSIFIER_KINDS, ELEMENT_KINDS, INTERACTION_OPERATORS, MESSAGE_SORTS, NS_KINDS, RELATIONSHIP_KINDS,
  attributeToString, constraintToString, createClassifier, createConstraint, createElement, createLiteral, elementMeta,
  isAssociationLike, isSymmetricRelationship, normalizeNSBlocks, operationToString, relationshipMeta,
  type NSBlock, type UMLAssociationEnd, type UMLClass, type UMLClassifierKind, type UMLElement, type UMLElementKind,
  type UMLInteractionOperator, type UMLMessageSort, type UMLRelationship, type UMLRelationshipKind,
} from '../src/api/Uml';
import {
  createElementNode, createPage, makeEdge, nextDiagramName,
  type DiagramPage, type Project, type UMLFlowEdge, type UMLFlowNode,
} from '../src/api/Storage';
import { parseAttribute, parseOperation } from '../src/api/Notation';
import { PATTERNS, instantiatePattern } from '../src/api/Patterns';
import { autoLayout } from '../src/api/Layout';
import { validateDiagram } from '../src/api/Validation';
import { crossDiagramIssues } from '../src/api/CrossCheck';
import { LANGS, codeMode, generateClassCode, generateProgramCode, listBehaviours, type Lang } from '../src/api/CodeGen';
import { erSchema, schemaToSql } from '../src/api/ErSql';
import { flowchartStarts, flowchartToBlocks } from '../src/api/Flowchart';

// ---------------------------------------------------------------------------- types

type Json = Record<string, unknown>;
type Schema = Json;

/** What a tool did to the project: diagrams it changed (or added/removed) and the diagram to show. */
export type Changes = { changed: Set<string>; open?: string };

export type ToolContext = { project: Project; changes: Changes };

export type Tool = {
  name: string;
  title: string;
  description: string;
  inputSchema: Schema;
  /** Leaves the project unchanged (no write-back). */
  readOnly?: boolean;
  run: (args: Json, ctx: ToolContext) => unknown;
};

/** A mistake in the tool arguments, reported to the model as a tool error. */
export class ToolError extends Error {}

// ---------------------------------------------------------------------------- argument helpers

const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : undefined);
const bool = (v: unknown): boolean | undefined => (typeof v === 'boolean' ? v : undefined);
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const list = (v: unknown): unknown[] | undefined => (Array.isArray(v) ? v : undefined);
const strings = (v: unknown): string[] | undefined => list(v)?.map(x => str(x)).filter((x): x is string => x !== undefined);
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const objs = (v: unknown, what: string): Json[] => {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new ToolError(`${what} must be an array.`);
  return v.map((x, i) => { if (!isObj(x)) throw new ToolError(`${what}[${i}] must be an object.`); return x; });
};
const required = (args: Json, key: string): string => {
  const v = str(args[key])?.trim();
  if (!v) throw new ToolError(`"${key}" is required.`);
  return v;
};
const cap = (s: string | undefined, n: number) => s?.slice(0, n);
const clampCoord = (v: number) => Math.max(-100_000, Math.min(100_000, Math.round(v)));

const MAX_ITEMS = 500;
const ID_RE = /^[A-Za-z0-9_.:-]{1,64}$/;

function shortId(prefix: string, used: Set<string>): string {
  for (;;) {
    const id = `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
    if (!used.has(id)) { used.add(id); return id; }
  }
}

// ---------------------------------------------------------------------------- lookups

export function findDiagram(project: Project, ref: unknown): DiagramPage {
  const r = str(ref)?.trim();
  if (!r) {
    const active = project.diagrams.find(d => d.id === project.activeId) ?? project.diagrams[0];
    if (!active) throw new ToolError('The project has no diagrams yet. Create one with create_diagram.');
    return active;
  }
  const byId = project.diagrams.find(d => d.id === r);
  if (byId) return byId;
  const byName = project.diagrams.filter(d => d.name === r);
  const matches = byName.length ? byName : project.diagrams.filter(d => d.name.toLowerCase() === r.toLowerCase());
  if (matches.length === 1) return matches[0];
  if (matches.length > 1) throw new ToolError(`Several diagrams are called "${r}": use the id (${matches.map(d => d.id).join(', ')}).`);
  throw new ToolError(`No diagram "${r}". Diagrams: ${project.diagrams.map(d => `"${d.name}" (${d.id})`).join(', ') || 'none'}.`);
}

/** Display name of a node: its name, a note's text, or its kind for unnamed elements. */
function nodeName(n: UMLFlowNode): string {
  if (n.type === 'note') return n.data.text.split('\n')[0].slice(0, 40);
  return n.data.name;
}

/** The node kind as used by the tools: a classifier kind, an element kind, "note" or "package". */
export function nodeType(n: UMLFlowNode): string {
  if (n.type === 'class') return n.data.kind;
  if (n.type === 'element') return n.data.kind;
  return n.type;
}

/** By id, by name (case-insensitive), or by kind if only one element of that kind exists (e.g. "initial"). */
export function findNode(page: DiagramPage, ref: unknown, what = 'element'): UMLFlowNode {
  const r = str(ref)?.trim();
  if (!r) throw new ToolError(`An ${what} reference (id or name) is required.`);
  const byId = page.nodes.find(n => n.id === r);
  if (byId) return byId;
  const exact = page.nodes.filter(n => nodeName(n) === r);
  const named = exact.length ? exact : page.nodes.filter(n => nodeName(n).toLowerCase() === r.toLowerCase());
  if (named.length === 1) return named[0];
  if (named.length > 1) throw new ToolError(`Several elements are called "${r}" in "${page.name}": use the id (${named.map(n => n.id).join(', ')}).`);
  const typed = page.nodes.filter(n => nodeType(n).toLowerCase() === r.toLowerCase());
  if (typed.length === 1) return typed[0];
  throw new ToolError(`No ${what} "${r}" in "${page.name}". Elements: ${page.nodes.slice(0, 60).map(n => `${nodeName(n) || nodeType(n)} (${n.id})`).join(', ') || 'none'}.`);
}

function findEdge(page: DiagramPage, ref: unknown): UMLFlowEdge {
  const r = str(ref)?.trim();
  if (!r) throw new ToolError('A relationship id is required.');
  const e = page.edges.find(x => x.id === r);
  if (!e) throw new ToolError(`No relationship "${r}" in "${page.name}". Use get_diagram to see the ids.`);
  return e;
}

// ---------------------------------------------------------------------------- description (output)

const compact = (o: Json): Json => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== false && !(Array.isArray(v) && v.length === 0)));

function blocksOut(blocks: NSBlock[]): unknown[] {
  return blocks.map(b => compact({
    type: b.type, text: b.text,
    branches: b.branches?.map(br => compact({ label: br.label, blocks: blocksOut(br.blocks) })),
  }));
}

/** "+ static name …": the keywords (underline / italics in the diagram) go after the visibility, as parseAttribute reads them. */
function withKeywords(text: string, visibility: string | undefined, keywords: string): string {
  if (!keywords) return text;
  return visibility && text.startsWith(visibility) ? `${visibility} ${keywords} ${text.slice(visibility.length).trimStart()}` : `${keywords} ${text}`;
}

export function describeNode(n: UMLFlowNode): Json {
  const base = { id: n.id, type: nodeType(n), position: { x: Math.round(n.position.x), y: Math.round(n.position.y) } };
  const sized = n.width !== undefined ? { width: Math.round(n.width), height: n.height !== undefined ? Math.round(n.height) : undefined } : {};
  if (n.type === 'note') return compact({ ...base, text: n.data.text });
  if (n.type === 'package') return compact({ ...base, ...sized, name: n.data.name, stereotype: n.data.stereotypes });
  if (n.type === 'class') {
    const c = n.data;
    return compact({
      ...base, name: c.name, stereotype: c.stereotypes, abstract: c.isAbstract, leaf: c.isLeaf, template_parameters: c.templateParameters,
      attributes: c.attributes.map(a => withKeywords(attributeToString(a), a.visibility, a.isStatic ? 'static' : '')),
      operations: c.methods.map(o => withKeywords(operationToString(o), o.visibility, [o.isStatic && 'static', o.isAbstract && 'abstract'].filter(Boolean).join(' '))
        + (o.implementation ? `  [implemented by ${o.implementation}]` : '')),
      literals: c.literals.map(l => l.name),
      constraints: c.constraints?.map(constraintToString),
    });
  }
  const e = n.data;
  return compact({
    ...base, ...sized, name: e.name, stereotype: e.stereotype, type_name: e.type, multiplicity: e.multiplicity, body: e.body,
    timeline: e.timeline, operator: e.operator, deep: e.isDeep, vertical: e.isVertical, abstract: e.isAbstract,
    weak: e.isWeak, key: e.isKey, multivalued: e.isMultivalued, derived: e.isDerived,
    blocks: e.blocks ? blocksOut(e.blocks) : undefined,
  });
}

function endOut(end: UMLAssociationEnd): Json | undefined {
  const o = compact({
    role: end.role, multiplicity: end.multiplicity, navigability: end.navigability === 'unspecified' ? undefined : end.navigability,
    visibility: end.visibility, ordered: end.isOrdered, unique: end.isUnique, read_only: end.isReadOnly,
  });
  return Object.keys(o).length ? o : undefined;
}

export function describeEdge(e: UMLFlowEdge, page: DiagramPage): Json {
  const ref = (id: string) => { const n = page.nodes.find(x => x.id === id); return n ? `${nodeName(n) || nodeType(n)} (${id})` : id; };
  const d = e.data!;
  return compact({
    id: e.id, kind: d.kind, source: ref(e.source), target: ref(e.target),
    name: d.name, stereotype: d.stereotype, derived: d.isDerived, guard: d.guard, trigger: d.trigger, effect: d.effect,
    message_sort: d.messageSort, order: d.order, total: d.isTotal, constraint: d.constraint,
    association_class: d.associationClassId ? ref(d.associationClassId) : undefined,
    source_end: endOut(d.source), target_end: endOut(d.target),
  });
}

function summary(p: DiagramPage, activeId: string): Json {
  return compact({
    id: p.id, name: p.name, kind: p.kind, level: p.kind === 'class' ? p.level ?? 'ood' : undefined,
    elements: p.nodes.length, relationships: p.edges.length, active: p.id === activeId || undefined,
  });
}

// ---------------------------------------------------------------------------- element input

const CLASSIFIER_SET = new Set<string>(CLASSIFIER_KINDS.map(k => k.kind));
const ELEMENT_SET = new Set<string>(ELEMENT_KINDS.map(k => k.kind));
const ALL_TYPES = ['note', 'package', ...CLASSIFIER_KINDS.map(k => k.kind), ...ELEMENT_KINDS.map(k => k.kind)];

const paletteType = (item: PaletteItem) => (item.node === 'class' || item.node === 'element' ? item.kind : item.node);

/** Applies the element properties of a tool call to node data (used by add and update). */
function applyNodeProps(n: UMLFlowNode, a: Json) {
  const name = cap(str(a.name), 1000);
  if (n.type === 'note') {
    const text = str(a.text) ?? name;
    if (text !== undefined) n.data = { ...n.data, text: text.slice(0, 20_000) };
    return;
  }
  if (n.type === 'package') {
    n.data = { ...n.data, ...(name !== undefined ? { name } : {}), ...(a.stereotype !== undefined ? { stereotypes: cap(str(a.stereotype), 200) || undefined } : {}) };
    return;
  }
  if (n.type === 'class') {
    const c: UMLClass = { ...n.data };
    if (name !== undefined) c.name = name;
    if (a.stereotype !== undefined) c.stereotypes = cap(str(a.stereotype), 200) || undefined;
    if (a.abstract !== undefined) c.isAbstract = bool(a.abstract) || undefined;
    if (a.leaf !== undefined) c.isLeaf = bool(a.leaf) || undefined;
    if (a.template_parameters !== undefined) c.templateParameters = cap(str(a.template_parameters), 200) || undefined;
    const attrs = strings(a.attributes);
    if (attrs) c.attributes = attrs.slice(0, MAX_ITEMS).map(parseAttribute);
    const addAttrs = strings(a.add_attributes);
    if (addAttrs) c.attributes = [...c.attributes, ...addAttrs.slice(0, MAX_ITEMS).map(parseAttribute)];
    const ops = strings(a.operations);
    if (ops) c.methods = ops.slice(0, MAX_ITEMS).map(parseOperation);
    const addOps = strings(a.add_operations);
    if (addOps) c.methods = [...c.methods, ...addOps.slice(0, MAX_ITEMS).map(parseOperation)];
    const lits = strings(a.literals);
    if (lits) c.literals = lits.slice(0, MAX_ITEMS).map(l => createLiteral(l.trim()));
    const cons = strings(a.constraints);
    if (cons) c.constraints = cons.slice(0, MAX_ITEMS).map(text => {
      const t = text.trim().replace(/^\{|\}$/g, '');
      const m = /^([A-Za-z_][\w ]*):\s*(.+)$/s.exec(t);
      return createConstraint(m ? { name: m[1].trim(), body: m[2].trim() } : { body: t });
    });
    n.data = c;
    return;
  }
  const e: UMLElement = { ...n.data };
  if (name !== undefined) e.name = name;
  if (a.stereotype !== undefined) e.stereotype = cap(str(a.stereotype), 200) || undefined;
  if (a.type_name !== undefined) e.type = cap(str(a.type_name), 200) || undefined;
  if (a.multiplicity !== undefined) e.multiplicity = cap(str(a.multiplicity), 50) || undefined;
  if (a.body !== undefined) e.body = cap(str(a.body), 20_000) || undefined;
  if (a.timeline !== undefined) e.timeline = cap(str(a.timeline), 5000) || undefined;
  if (a.operator !== undefined) {
    const op = str(a.operator);
    if (op && !(INTERACTION_OPERATORS as readonly string[]).includes(op)) throw new ToolError(`operator must be one of ${INTERACTION_OPERATORS.join(', ')}.`);
    e.operator = op as UMLInteractionOperator | undefined;
  }
  const flags: [string, keyof UMLElement][] = [['deep', 'isDeep'], ['vertical', 'isVertical'], ['abstract', 'isAbstract'], ['weak', 'isWeak'], ['key', 'isKey'], ['multivalued', 'isMultivalued'], ['derived', 'isDerived']];
  for (const [arg, field] of flags) if (a[arg] !== undefined) (e as Json)[field] = bool(a[arg]) || undefined;
  if (a.blocks !== undefined) {
    if (e.kind !== 'structogram') throw new ToolError('"blocks" only applies to structogram elements.');
    e.blocks = normalizeNSBlocks(a.blocks);
  }
  n.data = e;
}

/** Rough size of a node before the app has measured it (for placement and auto layout). */
function estimateSize(n: UMLFlowNode): { w: number; h: number } {
  if (n.measured?.width && n.measured?.height) return { w: n.measured.width, h: n.measured.height };
  if (n.width && n.height) return { w: n.width, h: n.height };
  if (n.type === 'note') return { w: 170, h: Math.max(60, 24 + 18 * n.data.text.split('\n').length) };
  if (n.type === 'package') return { w: n.width ?? 420, h: n.height ?? 300 };
  if (n.type === 'class') {
    const c = n.data;
    const lines = [c.name, ...c.attributes.map(a => attributeToString(a)), ...c.methods.map(o => operationToString(o)), ...c.literals.map(l => l.name)];
    const w = Math.min(460, Math.max(150, Math.ceil(Math.max(...lines.map(l => l.length)) * 7.2) + 32));
    const h = 38 + (c.stereotypes || c.kind !== 'class' ? 16 : 0) + 12 + 20 * c.attributes.length + 12 + 20 * c.methods.length + (c.literals.length ? 12 + 20 * c.literals.length : 0);
    return { w, h };
  }
  const meta = elementMeta(n.data.kind);
  if (n.data.kind === 'structogram') return { w: n.width ?? meta.size.w, h: 60 + 34 * countBlocks(n.data.blocks ?? []) };
  return { w: n.width ?? Math.max(meta.size.w, meta.named ? Math.ceil(n.data.name.length * 7.2) + 32 : 0), h: n.height ?? meta.size.h };
}
const countBlocks = (bs: NSBlock[]): number => bs.reduce((s, b) => s + 1 + (b.branches?.reduce((t, br) => t + countBlocks(br.blocks), 0) ?? 0), 0);

/** A free spot below the existing content, in rows of four. */
function placer(page: DiagramPage) {
  const placed = page.nodes;
  const bottom = placed.length ? Math.max(...placed.map(n => n.position.y + estimateSize(n).h)) : 0;
  const left = placed.length ? Math.min(...placed.map(n => n.position.x)) : 0;
  let i = 0;
  return () => {
    const p = { x: left + (i % 4) * 260, y: (placed.length ? bottom + 80 : 0) + Math.floor(i / 4) * 220 };
    i++;
    return p;
  };
}

function buildNode(a: Json, page: DiagramPage, used: Set<string>, place: () => { x: number; y: number }): UMLFlowNode {
  const type = required(a, 'type');
  const tools = diagramTools(page.kind, page.level);
  const offered: string[] = tools.palette.map(paletteType);
  if (!ALL_TYPES.includes(type)) throw new ToolError(`Unknown element type "${type}". Types in a ${diagramMeta(page.kind).label.toLowerCase()}: ${offered.join(', ')}.`);
  if (!offered.includes(type)) {
    throw new ToolError(`"${type}" does not belong in a ${diagramMeta(page.kind).label.toLowerCase()}${page.level === 'ooa' ? ' (OOA)' : ''}. Use one of: ${offered.join(', ')}.`);
  }
  const wanted = str(a.id)?.trim();
  if (wanted && (!ID_RE.test(wanted) || used.has(wanted))) throw new ToolError(`id "${wanted}" is invalid or already used.`);
  const id = wanted ?? shortId(type, used);
  used.add(id);
  const x = num(a.x), y = num(a.y);
  const position = x !== undefined && y !== undefined ? { x: clampCoord(x), y: clampCoord(y) } : place();
  let node: UMLFlowNode;
  if (type === 'note') node = { id, type: 'note', position, data: { __type__: 'note', text: '' } };
  else if (type === 'package') node = { id, type: 'package', position, width: 420, height: 300, zIndex: -1, data: { __type__: 'package', name: 'package' } };
  else if (CLASSIFIER_SET.has(type)) {
    const kind = type as UMLClassifierKind;
    // Enumerations get their literals from the call, not the two placeholders.
    node = { id, type: 'class', position, data: createClassifier(kind, { name: str(a.name) ?? createClassifier(kind).name, literals: [] }) };
  } else if (ELEMENT_SET.has(type)) {
    const kind = type as UMLElementKind;
    const data = createElement(kind);
    if (kind === 'structogram') data.blocks = [];
    node = createElementNode(id, position, data);
    if (kind === 'lifeline' && page.kind === 'communication') { node.width = 140; node.height = 50; }
  } else throw new ToolError(`Unknown element type "${type}".`);
  applyNodeProps(node, a);
  const w = num(a.width), h = num(a.height);
  if (node.width !== undefined || node.type === 'package') {
    if (w !== undefined) node.width = Math.max(4, Math.min(20_000, w));
    if (h !== undefined) node.height = Math.max(4, Math.min(20_000, h));
  }
  return node;
}

// ---------------------------------------------------------------------------- relationship input

const NAV = { navigable: 'navigable', non_navigable: 'nonNavigable', nonNavigable: 'nonNavigable', unspecified: 'unspecified' } as const;

function endIn(v: unknown, prev: UMLAssociationEnd = {}): UMLAssociationEnd {
  if (!isObj(v)) return prev;
  const out: UMLAssociationEnd = { ...prev };
  if (v.role !== undefined) out.role = cap(str(v.role), 200) || undefined;
  if (v.multiplicity !== undefined) out.multiplicity = cap(str(v.multiplicity), 50) || undefined;
  if (v.navigability !== undefined) {
    const nav = NAV[str(v.navigability) as keyof typeof NAV];
    if (!nav) throw new ToolError('navigability must be navigable, non_navigable or unspecified.');
    out.navigability = nav;
  }
  if (v.visibility !== undefined) { const vis = str(v.visibility); out.visibility = vis === '+' || vis === '-' || vis === '#' || vis === '~' ? vis : undefined; }
  for (const [arg, field] of [['ordered', 'isOrdered'], ['unique', 'isUnique'], ['read_only', 'isReadOnly']] as const) {
    if (v[arg] !== undefined) out[field] = bool(v[arg]) || undefined;
  }
  return out;
}

function applyEdgeProps(d: UMLRelationship, a: Json, page: DiagramPage): UMLRelationship {
  const out: UMLRelationship = { ...d };
  const text = (k: string, n = 500) => (a[k] !== undefined ? cap(str(a[k]), n) || undefined : undefined);
  if (a.name !== undefined) out.name = text('name');
  if (a.cardinality !== undefined) out.name = text('cardinality', 50);
  if (a.stereotype !== undefined) out.stereotype = text('stereotype', 200);
  if (a.guard !== undefined) out.guard = text('guard');
  if (a.trigger !== undefined) out.trigger = text('trigger');
  if (a.effect !== undefined) out.effect = text('effect');
  if (a.constraint !== undefined) out.constraint = text('constraint');
  if (a.derived !== undefined) out.isDerived = bool(a.derived) || undefined;
  if (a.total !== undefined) out.isTotal = bool(a.total) || undefined;
  if (a.order !== undefined) out.order = num(a.order);
  if (a.message_sort !== undefined) {
    const s = str(a.message_sort);
    if (!MESSAGE_SORTS.some(m => m.value === s)) throw new ToolError(`message_sort must be one of ${MESSAGE_SORTS.map(m => m.value).join(', ')}.`);
    out.messageSort = s as UMLMessageSort;
  }
  if (a.association_class !== undefined) {
    const ref = str(a.association_class);
    if (!ref) out.associationClassId = undefined;
    else {
      if (!isAssociationLike(out.kind)) throw new ToolError('Only associations can have an association class.');
      const c = findNode(page, ref, 'association class');
      if (c.type !== 'class') throw new ToolError('The association class must be a class.');
      out.associationClassId = c.id;
    }
  }
  out.source = endIn(a.source_end, out.source);
  out.target = endIn(a.target_end, out.target);
  return out;
}

function buildEdge(a: Json, page: DiagramPage, used: Set<string>): UMLFlowEdge {
  const s = findNode(page, a.source, 'source');
  const t = findNode(page, a.target, 'target');
  const allowed = allowedRelationshipKinds(page.kind, s, t);
  const offered = diagramTools(page.kind, page.level).relationships;
  const usable = allowed.filter(k => offered.includes(k) || k === 'anchor');
  if (usable.length === 0) {
    throw new ToolError(`${nodeName(s) || nodeType(s)} (${nodeType(s)}) and ${nodeName(t) || nodeType(t)} (${nodeType(t)}) cannot be connected in a ${diagramMeta(page.kind).label.toLowerCase()}.`);
  }
  const kindArg = str(a.kind) as UMLRelationshipKind | undefined;
  if (kindArg && !RELATIONSHIP_KINDS.some(r => r.kind === kindArg)) throw new ToolError(`Unknown relationship kind "${kindArg}".`);
  if (kindArg && !usable.includes(kindArg)) {
    throw new ToolError(`${relationshipMeta(kindArg).label} cannot connect ${nodeType(s)} → ${nodeType(t)} here. Possible: ${usable.join(', ')}.`);
  }
  const kind = kindArg ?? usable[0];
  if (kind !== 'message' && kind !== 'transition' && !bool(a.allow_duplicate)) {
    const same = page.edges.find(e => e.data?.kind === kind && ((e.source === s.id && e.target === t.id) || (isSymmetricRelationship(kind) && e.source === t.id && e.target === s.id)));
    if (same) throw new ToolError(`${nodeName(s)} and ${nodeName(t)} are already connected by this ${relationshipMeta(kind).label.toLowerCase()} (${same.id}). Update it, or pass allow_duplicate: true for a second one (e.g. two different roles).`);
  }
  const order = kind === 'message' ? (num(a.order) ?? Math.max(0, ...page.edges.map(e => e.data?.order ?? 0)) + 1) : undefined;
  const edge = makeEdge(s.id, t.id, kind, order !== undefined ? { order } : {});
  edge.id = shortId('e', used);
  edge.data = applyEdgeProps(edge.data!, { ...a, order: undefined }, page);
  return edge;
}

// ---------------------------------------------------------------------------- layout

function layout(page: DiagramPage) {
  // Unmeasured nodes get an estimated size so that dagre keeps them apart.
  const withSizes = page.nodes.map(n => (n.measured?.width ? n : { ...n, measured: { width: estimateSize(n).w, height: estimateSize(n).h } }));
  const laid = autoLayout(withSizes, page.edges, page.kind);
  const byId = new Map(page.nodes.map(n => [n.id, n]));
  page.nodes = laid.map(n => {
    const orig = byId.get(n.id)!;
    return { ...orig, position: { x: Math.round(n.position.x), y: Math.round(n.position.y) }, ...(n.width !== undefined && orig.width !== undefined ? { width: n.width, height: n.height } : {}) };
  });
}

/** Sequence diagrams: lifelines in a row, tall enough for all messages (as the editor does). */
function fixSequence(page: DiagramPage) {
  if (page.kind !== 'sequence') return;
  const count = page.edges.filter(e => e.data?.kind === 'message').length;
  const needed = 48 + 40 + count * 44 + 20;
  for (const n of page.nodes) if (n.type === 'element' && n.data.kind === 'lifeline' && (n.height ?? 0) < needed) n.height = needed;
}

// ---------------------------------------------------------------------------- schemas

const ELEMENT_PROPS: Json = {
  name: { type: 'string', description: 'Name (classes, elements, packages). For notes: the text.' },
  x: { type: 'number' }, y: { type: 'number' },
  width: { type: 'number', description: 'Packages and resizable elements only.' },
  height: { type: 'number' },
  stereotype: { type: 'string', description: 'Without guillemets, e.g. "entity".' },
  abstract: { type: 'boolean' },
  leaf: { type: 'boolean', description: 'Classes: {leaf}.' },
  template_parameters: { type: 'string', description: 'Classes, e.g. "T, K -> Comparable".' },
  attributes: { type: 'array', items: { type: 'string' }, description: 'Replaces the attributes. UML notation: "- name : String [0..1] = \\"x\\" {readOnly}", "+ static count : Integer", "/age : Integer". OOA: just "name".' },
  add_attributes: { type: 'array', items: { type: 'string' }, description: 'Appends attributes.' },
  operations: { type: 'array', items: { type: 'string' }, description: 'Replaces the operations. UML notation: "+ getName() : String {query}", "+ static create(name : String, out err : Error) : Person", "+ abstract draw()".' },
  add_operations: { type: 'array', items: { type: 'string' } },
  literals: { type: 'array', items: { type: 'string' }, description: 'Enumeration literals.' },
  constraints: { type: 'array', items: { type: 'string' }, description: 'e.g. "age >= 0" or "positive: balance >= 0".' },
  text: { type: 'string', description: 'Notes: the comment text.' },
  type_name: { type: 'string', description: 'Typed elements (object, lifeline, part, port, object node, ER attribute): the type, e.g. "Customer" or "VARCHAR(80)".' },
  multiplicity: { type: 'string' },
  body: { type: 'string', description: 'Multi-line content: state internal activities ("entry / x\\ndo / y"), object slots ("name = \\"Ann\\""), use case extension points, fragment operand guards, timing states.' },
  timeline: { type: 'string', description: 'Timing lifelines: "Idle 120, Busy 160".' },
  operator: { type: 'string', enum: [...INTERACTION_OPERATORS], description: 'Combined fragments.' },
  deep: { type: 'boolean', description: 'History: deep (H*).' },
  vertical: { type: 'boolean', description: 'Fork/join and partitions.' },
  weak: { type: 'boolean', description: 'ER: weak entity / identifying relationship.' },
  key: { type: 'boolean', description: 'ER attribute: (part of the) primary key.' },
  multivalued: { type: 'boolean', description: 'ER attribute.' },
  derived: { type: 'boolean', description: 'ER attribute.' },
  blocks: {
    type: 'array',
    description: `Structograms only: the program. Each block {type, text, branches?}. Types: ${NS_KINDS.map(k => k.type).join(', ')}. ` +
      '"if" has two branches (yes/no), "switch"/"parallel" one per case, loops one; each branch {label, blocks}. ' +
      'Text is pseudo code: "x := x + 1", "input n", "output sum", "for i := 1 to n", "while i < n".',
    items: { type: 'object' },
  },
};

const ELEMENT_SCHEMA: Schema = {
  type: 'object',
  properties: {
    type: { type: 'string', description: 'Element type, see describe_kinds (class, interface, enumeration, note, package, actor, useCase, state, lifeline, entity, …).' },
    id: { type: 'string', description: 'Optional own id (letters, digits, - _ . :), handy for unnamed nodes such as decisions.' },
    ...ELEMENT_PROPS,
  },
  required: ['type'],
};

const END_SCHEMA: Schema = {
  type: 'object',
  properties: {
    role: { type: 'string' }, multiplicity: { type: 'string', description: 'e.g. 1, 0..1, *, 1..*' },
    navigability: { type: 'string', enum: ['navigable', 'non_navigable', 'unspecified'] },
    visibility: { type: 'string', enum: ['+', '-', '#', '~'] },
    ordered: { type: 'boolean' }, unique: { type: 'boolean' }, read_only: { type: 'boolean' },
  },
};

const EDGE_PROPS: Json = {
  name: { type: 'string', description: 'Association name, message text ("login(user)"), flowchart line label ("yes"/"no"), ER cardinality.' },
  cardinality: { type: 'string', description: 'ER lines: 1, n, m or (min,max). Same as name.' },
  stereotype: { type: 'string' },
  guard: { type: 'string', description: 'Control flows / transitions: the guard without brackets; extend: the condition.' },
  trigger: { type: 'string', description: 'Transitions.' },
  effect: { type: 'string', description: 'Transitions.' },
  message_sort: { type: 'string', enum: MESSAGE_SORTS.map(m => m.value) },
  total: { type: 'boolean', description: 'ER: total participation (double line).' },
  derived: { type: 'boolean' },
  constraint: { type: 'string' },
  association_class: { type: 'string', description: 'Class (id or name) that is the association class.' },
  source_end: END_SCHEMA,
  target_end: END_SCHEMA,
};

const EDGE_SCHEMA: Schema = {
  type: 'object',
  properties: {
    source: { type: 'string', description: 'Id or name of the source element.' },
    target: { type: 'string', description: 'Id or name of the target element. The decoration (triangle, diamond, arrow head) is drawn here.' },
    kind: { type: 'string', enum: RELATIONSHIP_KINDS.map(r => r.kind), description: 'Omit for the default of the diagram type.' },
    allow_duplicate: { type: 'boolean', description: 'Allow a second relationship of the same kind between the two elements.' },
    order: { type: 'number', description: 'Messages: position in the interaction (default: at the end).' },
    ...EDGE_PROPS,
  },
  required: ['source', 'target'],
};

const DIAGRAM_ARG = { type: 'string', description: 'Diagram id or name; default: the open (active) diagram.' };
const obj = (properties: Json, req: string[] = []): Schema => ({ type: 'object', properties, ...(req.length ? { required: req } : {}) });

// ---------------------------------------------------------------------------- tools

function addContent(page: DiagramPage, elements: Json[], relationships: Json[]): { elements: Json[]; relationships: Json[] } {
  if (elements.length + relationships.length > MAX_ITEMS) throw new ToolError(`At most ${MAX_ITEMS} elements and relationships per call.`);
  const usedNodes = new Set(page.nodes.map(n => n.id));
  const place = placer(page);
  const createdNodes: UMLFlowNode[] = [];
  elements.forEach((a, i) => {
    try { createdNodes.push(buildNode(a, page, usedNodes, place)); } catch (err) { throw prefixed(err, `elements[${i}]`); }
  });
  // Relationships may refer to the new elements; everything is added or nothing (on an error).
  const draft: DiagramPage = { ...page, nodes: [...page.nodes, ...createdNodes], edges: [...page.edges] };
  const usedEdges = new Set(page.edges.map(e => e.id));
  const createdEdges: UMLFlowEdge[] = [];
  relationships.forEach((a, i) => {
    try { const e = buildEdge(a, draft, usedEdges); draft.edges.push(e); createdEdges.push(e); } catch (err) { throw prefixed(err, `relationships[${i}]`); }
  });
  page.nodes = draft.nodes;
  page.edges = draft.edges;
  fixSequence(page);
  return {
    elements: createdNodes.map(n => ({ id: n.id, type: nodeType(n), name: nodeName(n) || undefined })),
    relationships: createdEdges.map(e => ({ id: e.id, kind: e.data!.kind, source: e.source, target: e.target })),
  };
}

function prefixed(err: unknown, where: string): unknown {
  return err instanceof ToolError ? new ToolError(`${where}: ${err.message}`) : err;
}

function removeNodes(page: DiagramPage, ids: Set<string>) {
  page.nodes = page.nodes.filter(n => !ids.has(n.id));
  page.edges = page.edges.filter(e => !ids.has(e.source) && !ids.has(e.target))
    .map(e => (e.data?.associationClassId && ids.has(e.data.associationClassId) ? { ...e, data: { ...e.data, associationClassId: undefined } } : e));
}

function kindsInfo(kind?: DiagramKind): unknown {
  const kinds = kind ? [diagramMeta(kind)] : DIAGRAM_KINDS;
  return kinds.map(d => {
    const ooa = d.kind === 'class' ? diagramTools('class', 'ooa') : undefined;
    return compact({
      kind: d.kind, label: d.label, group: d.group, description: d.description,
      element_types: d.palette.map(paletteType),
      relationship_kinds: d.relationships.map(k => `${k}: ${relationshipMeta(k).description}`),
      ooa: ooa ? { element_types: ooa.palette.map(paletteType), relationship_kinds: ooa.relationships } : undefined,
      ...(kind ? {
        element_details: d.palette.map(item => {
          const t = paletteType(item);
          if (item.node === 'element') { const m = elementMeta(item.kind); return compact({ type: t, label: m.label, description: m.description, body: m.bodyLabel, typed: m.typed }); }
                    return { type: t, label: paletteLabel(item) };
        }),
      } : {}),
    });
  });
}

export const TOOLS: Tool[] = [
  {
    name: 'list_diagrams',
    title: 'List diagrams',
    description: 'Lists the diagrams of the project (id, name, type, number of elements) and which one is open.',
    inputSchema: obj({}),
    readOnly: true,
    run: (_a, { project }) => ({ diagrams: project.diagrams.map(d => summary(d, project.activeId)) }),
  },
  {
    name: 'describe_kinds',
    title: 'Diagram types and notation',
    description: 'The diagram types EasyGraphx supports, and for each the element types and relationship kinds that may be used. Pass a kind for details on its elements.',
    inputSchema: obj({ kind: { type: 'string', enum: DIAGRAM_KINDS.map(d => d.kind) } }),
    readOnly: true,
    run: a => {
      const k = str(a.kind);
      if (k && !isDiagramKind(k)) throw new ToolError(`Unknown diagram kind "${k}".`);
      return {
        kinds: kindsInfo(k as DiagramKind | undefined),
        conventions: [
          'The decoration is drawn at the TARGET: generalization source = subclass, target = superclass; realization target = interface; composition/aggregation target = the whole; dependency target = supplier.',
          'Elements are referenced by id or by (unique) name.',
          'Class diagrams have a level: OOA (analysis: names, multiplicities, no types/visibility) or OOD (design, default).',
        ],
      };
    },
  },
  {
    name: 'get_diagram',
    title: 'Read a diagram',
    description: 'Returns all elements (with attributes, operations, structogram blocks, …) and relationships of a diagram.',
    inputSchema: obj({ diagram: DIAGRAM_ARG }),
    readOnly: true,
    run: (a, { project }) => {
      const page = findDiagram(project, a.diagram);
      return {
        ...summary(page, project.activeId),
        elements: page.nodes.map(describeNode),
        relationships: page.edges.map(e => describeEdge(e, page)),
      };
    },
  },
  {
    name: 'create_diagram',
    title: 'Create a diagram',
    description: 'Creates a diagram, optionally with its content in one go, and opens it. Elements and relationships take the same fields as add_elements / add_relationships; relationships may refer to the new elements by name or id. Without coordinates the content is auto-laid-out.',
    inputSchema: obj({
      name: { type: 'string' },
      kind: { type: 'string', enum: DIAGRAM_KINDS.map(d => d.kind), description: 'Default: class.' },
      level: { type: 'string', enum: ['ooa', 'ood'], description: 'Class diagrams only. Default: ood.' },
      elements: { type: 'array', items: ELEMENT_SCHEMA },
      relationships: { type: 'array', items: EDGE_SCHEMA },
      auto_layout: { type: 'boolean', description: 'Default: true unless every element has x and y.' },
      open: { type: 'boolean', description: 'Show it in the app (default true).' },
    }),
    run: (a, { project, changes }) => {
      const kindArg = str(a.kind) ?? 'class';
      if (!isDiagramKind(kindArg)) throw new ToolError(`Unknown diagram kind "${kindArg}". Kinds: ${DIAGRAM_KINDS.map(d => d.kind).join(', ')}.`);
      if (project.diagrams.length >= 200) throw new ToolError('The project already has 200 diagrams.');
      const kind = kindArg as DiagramKind;
      const name = cap(str(a.name)?.trim(), 200) || nextDiagramName(project.diagrams, diagramMeta(kind).label.replace(/ diagram$/, ''));
      const page = createPage(name, { nodes: [], edges: [] }, kind);
      if (kind === 'class' && str(a.level) === 'ooa') page.level = 'ooa';
      const elements = objs(a.elements, 'elements');
      const created = addContent(page, elements, objs(a.relationships, 'relationships'));
      const positioned = elements.every(e => num(e.x) !== undefined && num(e.y) !== undefined);
      if (page.nodes.length && (bool(a.auto_layout) ?? !positioned)) layout(page);
      project.diagrams.push(page);
      changes.changed.add(page.id);
      if (bool(a.open) ?? true) { project.activeId = page.id; changes.open = page.id; }
      return { diagram: summary(page, project.activeId), ...created };
    },
  },
  {
    name: 'update_diagram',
    title: 'Rename a diagram or change its level',
    description: 'Renames a diagram and/or switches a class diagram between OOA and OOD.',
    inputSchema: obj({ diagram: DIAGRAM_ARG, name: { type: 'string' }, level: { type: 'string', enum: ['ooa', 'ood'] } }),
    run: (a, { project, changes }) => {
      const page = findDiagram(project, a.diagram);
      const name = cap(str(a.name)?.trim(), 200);
      if (name) page.name = name;
      if (a.level !== undefined) {
        if (page.kind !== 'class') throw new ToolError('Only class diagrams have an OOA / OOD level.');
        page.level = str(a.level) === 'ooa' ? 'ooa' : undefined;
      }
      changes.changed.add(page.id);
      return summary(page, project.activeId);
    },
  },
  {
    name: 'open_diagram',
    title: 'Show a diagram',
    description: 'Opens the diagram in the app (live connection) and makes it the default for the other tools.',
    inputSchema: obj({ diagram: { type: 'string', description: 'Diagram id or name.' } }, ['diagram']),
    run: (a, { project, changes }) => {
      const page = findDiagram(project, required(a, 'diagram'));
      project.activeId = page.id;
      changes.open = page.id;
      return summary(page, project.activeId);
    },
  },
  {
    name: 'delete_diagram',
    title: 'Delete a diagram',
    description: 'Deletes a diagram with all its content (the app can undo changes inside a diagram, but not this). The last diagram is replaced by an empty one.',
    inputSchema: obj({ diagram: { type: 'string', description: 'Diagram id or name.' } }, ['diagram']),
    run: (a, { project, changes }) => {
      const page = findDiagram(project, required(a, 'diagram'));
      const i = project.diagrams.indexOf(page);
      project.diagrams.splice(i, 1);
      changes.changed.add(page.id);
      if (project.diagrams.length === 0) {
        const empty = createPage(nextDiagramName([], diagramMeta(page.kind).label.replace(/ diagram$/, '')), { nodes: [], edges: [] }, page.kind);
        project.diagrams.push(empty);
        changes.changed.add(empty.id);
      }
      if (project.activeId === page.id) {
        project.activeId = (project.diagrams[i] ?? project.diagrams[i - 1]).id;
        changes.open = project.activeId;
      }
      return { deleted: page.name, diagrams: project.diagrams.map(d => summary(d, project.activeId)) };
    },
  },
  {
    name: 'add_elements',
    title: 'Add elements and relationships',
    description: 'Adds elements (and optionally relationships between new and existing elements) to a diagram. Everything is added or, on an error, nothing. Elements without x/y are placed below the existing content; call auto_layout afterwards for a tidy diagram.',
    inputSchema: obj({
      diagram: DIAGRAM_ARG,
      elements: { type: 'array', items: ELEMENT_SCHEMA },
      relationships: { type: 'array', items: EDGE_SCHEMA },
      auto_layout: { type: 'boolean', description: 'Lay out the whole diagram afterwards (default false).' },
    }, ['elements']),
    run: (a, { project, changes }) => {
      const page = findDiagram(project, a.diagram);
      const created = addContent(page, objs(a.elements, 'elements'), objs(a.relationships, 'relationships'));
      if (bool(a.auto_layout)) layout(page);
      changes.changed.add(page.id);
      return created;
    },
  },
  {
    name: 'update_element',
    title: 'Change an element',
    description: 'Changes an element: name, position, attributes/operations (attributes/operations replace the lists, add_attributes/add_operations append), literals, stereotype, structogram blocks, ER flags, …',
    inputSchema: obj({ diagram: DIAGRAM_ARG, element: { type: 'string', description: 'Id or name.' }, ...ELEMENT_PROPS }, ['element']),
    run: (a, { project, changes }) => {
      const page = findDiagram(project, a.diagram);
      const n = findNode(page, a.element);
      const copy = { ...n } as UMLFlowNode;
      applyNodeProps(copy, a);
      const x = num(a.x), y = num(a.y);
      if (x !== undefined || y !== undefined) copy.position = { x: x !== undefined ? clampCoord(x) : n.position.x, y: y !== undefined ? clampCoord(y) : n.position.y };
      const w = num(a.width), h = num(a.height);
      if ((copy.width !== undefined || copy.type === 'package') && (w !== undefined || h !== undefined)) {
        if (w !== undefined) copy.width = Math.max(4, Math.min(20_000, w));
        if (h !== undefined) copy.height = Math.max(4, Math.min(20_000, h));
      }
      // Its size changes with the content: let the app measure again.
      delete copy.measured;
      page.nodes = page.nodes.map(m => (m.id === n.id ? copy : m));
      changes.changed.add(page.id);
      return describeNode(copy);
    },
  },
  {
    name: 'remove_elements',
    title: 'Remove elements',
    description: 'Removes elements and every relationship attached to them.',
    inputSchema: obj({ diagram: DIAGRAM_ARG, elements: { type: 'array', items: { type: 'string' }, description: 'Ids or names.' } }, ['elements']),
    run: (a, { project, changes }) => {
      const page = findDiagram(project, a.diagram);
      const ids = new Set((strings(a.elements) ?? []).map(r => findNode(page, r).id));
      const before = page.edges.length;
      removeNodes(page, ids);
      changes.changed.add(page.id);
      return { removed_elements: [...ids], removed_relationships: before - page.edges.length };
    },
  },
  {
    name: 'add_relationships',
    title: 'Connect elements',
    description: 'Adds relationships. The kind must suit the two elements and the diagram type (see describe_kinds); without a kind the default of the diagram is used. Identical duplicates are refused unless allow_duplicate is set.',
    inputSchema: obj({ diagram: DIAGRAM_ARG, relationships: { type: 'array', items: EDGE_SCHEMA } }, ['relationships']),
    run: (a, { project, changes }) => {
      const page = findDiagram(project, a.diagram);
      const created = addContent(page, [], objs(a.relationships, 'relationships'));
      changes.changed.add(page.id);
      return created.relationships;
    },
  },
  {
    name: 'update_relationship',
    title: 'Change a relationship',
    description: 'Changes the name, ends (roles, multiplicities, navigability), guard, trigger, effect, … of a relationship. reverse swaps source and target.',
    inputSchema: obj({ diagram: DIAGRAM_ARG, relationship: { type: 'string', description: 'Relationship id.' }, reverse: { type: 'boolean' }, ...EDGE_PROPS, order: { type: 'number' } }, ['relationship']),
    run: (a, { project, changes }) => {
      const page = findDiagram(project, a.diagram);
      const e = findEdge(page, a.relationship);
      let next: UMLFlowEdge = { ...e, data: applyEdgeProps(e.data!, a, page) };
      if (bool(a.reverse)) next = { ...next, source: e.target, target: e.source, data: { ...next.data!, source: next.data!.target, target: next.data!.source } };
      page.edges = page.edges.map(x => (x.id === e.id ? next : x));
      changes.changed.add(page.id);
      return describeEdge(next, page);
    },
  },
  {
    name: 'remove_relationships',
    title: 'Remove relationships',
    description: 'Removes relationships by id.',
    inputSchema: obj({ diagram: DIAGRAM_ARG, relationships: { type: 'array', items: { type: 'string' } } }, ['relationships']),
    run: (a, { project, changes }) => {
      const page = findDiagram(project, a.diagram);
      const ids = new Set((strings(a.relationships) ?? []).map(r => findEdge(page, r).id));
      page.edges = page.edges.filter(e => !ids.has(e.id));
      changes.changed.add(page.id);
      return { removed: [...ids] };
    },
  },
  {
    name: 'auto_layout',
    title: 'Arrange a diagram',
    description: 'Arranges the diagram hierarchically (superclasses and wholes on top), like the "Auto layout" button.',
    inputSchema: obj({ diagram: DIAGRAM_ARG }),
    run: (a, { project, changes }) => {
      const page = findDiagram(project, a.diagram);
      layout(page);
      changes.changed.add(page.id);
      return { arranged: page.nodes.length };
    },
  },
  {
    name: 'insert_pattern',
    title: 'Insert a design pattern',
    description: `Inserts the classes and relationships of a design pattern into a class diagram (then rename them to the domain with update_element). Patterns: ${PATTERNS.map(p => `${p.id} (${p.name})`).join(', ')}.`,
    inputSchema: obj({
      diagram: DIAGRAM_ARG,
      pattern: { type: 'string', enum: PATTERNS.map(p => p.id) },
      x: { type: 'number' }, y: { type: 'number' },
    }, ['pattern']),
    run: (a, { project, changes }) => {
      const page = findDiagram(project, a.diagram);
      if (page.kind !== 'class') throw new ToolError('Design patterns go into class diagrams.');
      const pattern = PATTERNS.find(p => p.id === str(a.pattern));
      if (!pattern) throw new ToolError(`Unknown pattern. Patterns: ${PATTERNS.map(p => p.id).join(', ')}.`);
      const bottom = page.nodes.length ? Math.max(...page.nodes.map(n => n.position.y + estimateSize(n).h)) + 80 : 0;
      const left = page.nodes.length ? Math.min(...page.nodes.map(n => n.position.x)) : 0;
      const { nodes, edges } = instantiatePattern(pattern, { x: num(a.x) ?? left, y: num(a.y) ?? bottom });
      page.nodes = [...page.nodes, ...nodes];
      page.edges = [...page.edges, ...edges];
      changes.changed.add(page.id);
      return { pattern: pattern.name, elements: nodes.map(n => ({ id: n.id, type: nodeType(n), name: nodeName(n) || undefined })), relationships: edges.length };
    },
  },
  {
    name: 'link_operation',
    title: 'Implement an operation by a structogram or flowchart',
    description: 'Links an operation of a class to a structogram (its element) or a flowchart (its start terminal) so that generate_code produces the method body. Omit implementation to unlink.',
    inputSchema: obj({
      diagram: DIAGRAM_ARG,
      class: { type: 'string', description: 'Class id or name.' },
      operation: { type: 'string', description: 'Operation name.' },
      implementation: { type: 'string', description: 'Id of the structogram element or flowchart start terminal (see the behaviours listed in the error message / get_diagram of that diagram), or its name.' },
    }, ['class', 'operation']),
    run: (a, { project, changes }) => {
      const page = findDiagram(project, a.diagram);
      const c = findNode(page, a.class, 'class');
      if (c.type !== 'class') throw new ToolError(`${nodeName(c)} is not a class.`);
      const opName = required(a, 'operation');
      const op = c.data.methods.find(o => o.name === opName) ?? c.data.methods.find(o => o.name.toLowerCase() === opName.toLowerCase());
      if (!op) throw new ToolError(`${c.data.name} has no operation "${opName}". Operations: ${c.data.methods.map(o => o.name).join(', ') || 'none'}.`);
      const ref = str(a.implementation)?.trim();
      let implementation: string | undefined;
      if (ref) {
        const all = listBehaviours(project.diagrams);
        const b = all.find(x => x.id === ref) ?? all.find(x => x.label.split(' · ')[0].toLowerCase() === ref.toLowerCase());
        if (!b) throw new ToolError(`No structogram or flowchart "${ref}". Behaviours: ${all.map(x => `${x.label} (${x.id})`).join(', ') || 'none — create a structogram or flowchart diagram first'}.`);
        implementation = b.id;
      }
      const data = { ...c.data, methods: c.data.methods.map(o => (o === op ? { ...o, implementation } : o)) };
      page.nodes = page.nodes.map(n => (n.id === c.id ? { ...c, data } as UMLFlowNode : n));
      changes.changed.add(page.id);
      return { class: c.data.name, operation: operationToString(op), implementation: implementation ?? null };
    },
  },
  {
    name: 'validate',
    title: 'Check a diagram',
    description: 'Runs the UML 2.5 / DIN / ER well-formedness checks the editor shows and returns the problems.',
    inputSchema: obj({ diagram: DIAGRAM_ARG }),
    readOnly: true,
    run: (a, { project }) => {
      const page = findDiagram(project, a.diagram);
      const issues = [...validateDiagram(page.nodes, page.edges, page.kind, page.level === 'ooa' ? 'ooa' : 'ood'), ...crossDiagramIssues(page, project.diagrams)];
      return { diagram: page.name, valid: issues.length === 0, issues: issues.map(i => compact({ severity: i.severity, message: i.message, element: i.nodeId, relationship: i.edgeId })) };
    },
  },
  {
    name: 'generate_code',
    title: 'Generate code',
    description: 'Generates source code from a class diagram (classes; linked structograms/flowcharts become method bodies), a structogram or flowchart (a program), or SQL tables from an ER model.',
    inputSchema: obj({
      diagram: DIAGRAM_ARG,
      language: { type: 'string', enum: LANGS.map(l => l.value), description: 'Default: java. Ignored for ER models (SQL).' },
    }),
    readOnly: true,
    run: (a, { project }) => {
      const page = findDiagram(project, a.diagram);
      const mode = codeMode(page.kind, page.nodes);
      const lang = (str(a.language) ?? 'java') as Lang;
      if (!LANGS.some(l => l.value === lang)) throw new ToolError(`language must be one of ${LANGS.map(l => l.value).join(', ')}.`);
      if (mode === 'sql') {
        const schema = erSchema(page.nodes, page.edges);
        return { files: [{ name: `${page.name}.sql`, code: schemaToSql(schema) }], warnings: schema.warnings };
      }
      if (mode === 'classes') return generateClassCode(page.nodes, page.edges, lang, project.diagrams);
      if (mode === 'programs') {
        const warnings: string[] = [];
        const programs = page.kind === 'structogram'
          ? page.nodes.flatMap(n => (n.type === 'element' && n.data.kind === 'structogram' ? [{ name: n.data.name.trim() || 'Program', blocks: n.data.blocks ?? [] }] : []))
          : flowchartStarts(page.nodes, page.edges).map(s => {
            const r = flowchartToBlocks(page.nodes, page.edges, s.id);
            warnings.push(...r.warnings);
            return { name: /^(start|begin|anfang|beginn)$/i.test(s.name) ? page.name : s.name.replace(/^(start|begin|anfang|beginn)\s*:?\s*/i, ''), blocks: r.blocks };
          });
        const r = generateProgramCode(programs, lang, page.name);
        return { ...r, warnings: [...new Set([...warnings, ...r.warnings])] };
      }
      throw new ToolError(`A ${diagramMeta(page.kind).label.toLowerCase()} does not generate code. Code comes from class diagrams, structograms, flowcharts and ER models.`);
    },
  },
];
