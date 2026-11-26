/**
 * UML 2.5 class-diagram model + notation helpers.
 *
 * Notation follows the UML 2.5.1 specification (OMG formal/17-12-05):
 *  - Property:  [visibility] ['/'] name [':' type] ['[' multiplicity ']'] ['=' default] ['{' modifiers '}']   (§9.5.4)
 *  - Operation: [visibility] name '(' [parameter-list] ')' [':' return-type ['[' multiplicity ']']] ['{' properties '}'] (§9.6.4)
 *  - Parameter: [direction] name ':' type ['[' multiplicity ']'] ['=' default]
 *  - Static features are underlined, abstract classifiers/operations are shown in italics.
 */

// ---------------------------------------------------------------------------
// Visibility
// ---------------------------------------------------------------------------

export const UMLVisibility = {
  Public: '+',
  Private: '-',
  Protected: '#',
  Package: '~',
} as const;
export type UMLVisibility = (typeof UMLVisibility)[keyof typeof UMLVisibility];

/** Kept for backwards compatibility with the previous naming. */
export const UMLAccessModifiers = UMLVisibility;
export type UMLAccessModifiers = UMLVisibility;

export const VISIBILITY_LABELS: Record<UMLVisibility, string> = {
  '+': 'Public (+)',
  '-': 'Private (-)',
  '#': 'Protected (#)',
  '~': 'Package (~)',
};

// ---------------------------------------------------------------------------
// Classifiers
// ---------------------------------------------------------------------------

export type UMLClassifierKind = 'class' | 'interface' | 'enumeration' | 'dataType' | 'primitiveType';

export const CLASSIFIER_KINDS: { kind: UMLClassifierKind; label: string; keyword?: string }[] = [
  { kind: 'class', label: 'Class' },
  { kind: 'interface', label: 'Interface', keyword: 'interface' },
  { kind: 'enumeration', label: 'Enumeration', keyword: 'enumeration' },
  { kind: 'dataType', label: 'Data type', keyword: 'dataType' },
  { kind: 'primitiveType', label: 'Primitive type', keyword: 'primitive' },
];

export function classifierKeyword(kind: UMLClassifierKind): string | undefined {
  return CLASSIFIER_KINDS.find(k => k.kind === kind)?.keyword;
}

export type UMLParameterDirection = 'in' | 'out' | 'inout' | 'return';

export type UMLParameter = {
  __type__: 'parameter';
  id: string;
  direction?: UMLParameterDirection;
  name: string;
  type?: string;
  multiplicity?: string;
  defaultValue?: string;
};

export type UMLAttribute = {
  __type__: 'attribute';
  id: string;
  visibility?: UMLVisibility;
  name: string;
  type?: string;
  multiplicity?: string;
  defaultValue?: string;
  isStatic?: boolean;
  isDerived?: boolean;
  isReadOnly?: boolean;
  /** Extra property modifiers, e.g. "unique", "ordered", "id". Comma separated. */
  modifiers?: string;
};

export type UMLOperation = {
  __type__: 'method';
  id: string;
  visibility?: UMLVisibility;
  name: string;
  parameters: UMLParameter[];
  returnType?: string;
  returnMultiplicity?: string;
  isStatic?: boolean;
  isAbstract?: boolean;
  isQuery?: boolean;
  /** Extra operation properties, e.g. "redefines foo". Comma separated. */
  modifiers?: string;
};

export type UMLEnumerationLiteral = {
  __type__: 'literal';
  id: string;
  name: string;
};

/** UML constraint: `{[name ':'] boolean-expression}` (§7.6.4). */
export type UMLConstraint = {
  __type__: 'constraint';
  id: string;
  name?: string;
  body: string;
};

export type UMLClass = {
  __type__: 'class';
  kind: UMLClassifierKind;
  name: string;
  /** User-defined stereotypes, comma separated (e.g. "entity, persistent"). */
  stereotypes?: string;
  visibility?: UMLVisibility;
  isAbstract?: boolean;
  isLeaf?: boolean;
  /** Template parameters, e.g. "T, K -> Comparable". Rendered as a dashed box on the top-right corner. */
  templateParameters?: string;
  attributes: UMLAttribute[];
  methods: UMLOperation[];
  literals: UMLEnumerationLiteral[];
  /** Constraints owned by the classifier, shown in a named "constraints" compartment. */
  constraints?: UMLConstraint[];
  /** Compartment suppression (UML allows hiding compartments). */
  hideAttributes?: boolean;
  hideOperations?: boolean;
};

export type UMLNote = {
  __type__: 'note';
  text: string;
  /** Show the text as a constraint, i.e. in braces. */
  isConstraint?: boolean;
};

export type UMLPackage = {
  __type__: 'package';
  name: string;
  stereotypes?: string;
};

export type UMLNodeData = UMLClass | UMLNote | UMLPackage;

// Compatibility aliases for the older naming.
export type UMLMethode = UMLOperation;

// ---------------------------------------------------------------------------
// Relationships
// ---------------------------------------------------------------------------

export type UMLRelationshipKind =
  | 'association'
  | 'aggregation'
  | 'composition'
  | 'generalization'
  | 'realization'
  | 'dependency'
  | 'usage'
  | 'containment'
  | 'anchor';

export type UMLNavigability = 'unspecified' | 'navigable' | 'nonNavigable';

export type UMLAssociationEnd = {
  role?: string;
  multiplicity?: string;
  navigability?: UMLNavigability;
  visibility?: UMLVisibility;
  /** End property modifiers, comma separated: ordered, unique, nonunique, seq, readOnly, union, subsets x, redefines x. */
  properties?: string;
  /**
   * Ownership dot (§11.5.4): this end is owned by the classifier at the OTHER end
   * (i.e. it is an attribute of that classifier). Drawn as a small filled dot at this end.
   */
  ownedByOpposite?: boolean;
};

/** Generalization set (§9.7). All generalizations with the same name and general classifier form one set. */
export type UMLGeneralizationSet = {
  name: string;
  /** {complete} vs {incomplete} — default incomplete. */
  isCovering?: boolean;
  /** {disjoint} vs {overlapping} — default overlapping. */
  isDisjoint?: boolean;
  powertype?: string;
};

export type UMLRelationship = {
  __type__: 'relationship';
  kind: UMLRelationshipKind;
  name?: string;
  /** Stereotype/keyword shown as «…» e.g. "use", "create", "import". */
  stereotype?: string;
  /** Show a filled reading-direction triangle next to the association name. */
  showReadingDirection?: boolean;
  /** Derived association: name is prefixed with '/'. */
  isDerived?: boolean;
  /** Id of a class node that is the association class of this association (dashed line). */
  associationClassId?: string;
  /** Constraint on the relationship, shown as {…} near its middle. */
  constraint?: string;
  /** Only for generalizations. */
  generalizationSet?: UMLGeneralizationSet;
  source: UMLAssociationEnd;
  target: UMLAssociationEnd;
};

export type RelationshipMeta = {
  kind: UMLRelationshipKind;
  label: string;
  description: string;
  dashed: boolean;
  /** Default keyword shown on the line. */
  keyword?: string;
  hasEnds: boolean;
};

/**
 * Direction convention used everywhere in the editor:
 * the decoration (triangle, diamond, arrow head, ⊕) is drawn at the TARGET end,
 * i.e. at the element you drag the connection *to*.
 */
export const RELATIONSHIP_KINDS: RelationshipMeta[] = [
  { kind: 'association', label: 'Association', description: 'Structural link between instances.', dashed: false, hasEnds: true },
  { kind: 'aggregation', label: 'Aggregation', description: 'Shared aggregation. Target is the whole (◇).', dashed: false, hasEnds: true },
  { kind: 'composition', label: 'Composition', description: 'Composite aggregation. Target is the owner (◆).', dashed: false, hasEnds: true },
  { kind: 'generalization', label: 'Generalization', description: 'Source specializes the target (inheritance).', dashed: false, hasEnds: false },
  { kind: 'realization', label: 'Interface realization', description: 'Source implements the target interface.', dashed: true, hasEnds: false },
  { kind: 'dependency', label: 'Dependency', description: 'Source (client) depends on the target (supplier).', dashed: true, hasEnds: false },
  { kind: 'usage', label: 'Usage', description: 'Source requires the target «use».', dashed: true, keyword: 'use', hasEnds: false },
  { kind: 'containment', label: 'Containment', description: 'Notation for ownership: source is a member nested in the target (⊕ at owner). Not a relationship of its own in the UML metamodel.', dashed: false, hasEnds: false },
  { kind: 'anchor', label: 'Note anchor', description: 'Attaches a comment to an element.', dashed: true, hasEnds: false },
];

export function relationshipMeta(kind: UMLRelationshipKind): RelationshipMeta {
  return RELATIONSHIP_KINDS.find(r => r.kind === kind) ?? RELATIONSHIP_KINDS[0];
}

/** Common standard dependency stereotypes from UML 2.5 Annex C. */
export const DEPENDENCY_STEREOTYPES = [
  'use', 'call', 'create', 'instantiate', 'send', 'import', 'access', 'merge',
  'abstraction', 'derive', 'refine', 'trace', 'substitute', 'responsibility', 'flow',
];

export const COMMON_MULTIPLICITIES = ['0..1', '1', '0..*', '1..*', '*'];

/** Property modifiers for association ends / attributes (§9.5.4). */
export const END_PROPERTIES = ['ordered', 'unique', 'nonunique', 'seq', 'readOnly', 'union', 'subsets ', 'redefines ', 'id'];

// ---------------------------------------------------------------------------
// Ids & factories
// ---------------------------------------------------------------------------

export function newId(prefix = 'id'): string {
  const rnd = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rnd}`;
}

export function createAttribute(partial: Partial<UMLAttribute> = {}): UMLAttribute {
  return { __type__: 'attribute', id: newId('attr'), name: 'attribute', visibility: '-', type: 'String', ...partial };
}

export function createParameter(partial: Partial<UMLParameter> = {}): UMLParameter {
  return { __type__: 'parameter', id: newId('param'), name: 'param', type: 'String', ...partial };
}

export function createOperation(partial: Partial<UMLOperation> = {}): UMLOperation {
  return { __type__: 'method', id: newId('op'), name: 'operation', visibility: '+', parameters: [], ...partial };
}

export function createLiteral(name = 'LITERAL'): UMLEnumerationLiteral {
  return { __type__: 'literal', id: newId('lit'), name };
}

export function createClassifier(kind: UMLClassifierKind = 'class', partial: Partial<UMLClass> = {}): UMLClass {
  const names: Record<UMLClassifierKind, string> = {
    class: 'Class', interface: 'Interface', enumeration: 'Enumeration', dataType: 'DataType', primitiveType: 'Primitive',
  };
  return {
    __type__: 'class',
    kind,
    name: names[kind],
    attributes: [],
    methods: [],
    literals: kind === 'enumeration' ? [createLiteral('VALUE_A'), createLiteral('VALUE_B')] : [],
    ...partial,
  };
}

export function createConstraint(partial: Partial<UMLConstraint> = {}): UMLConstraint {
  return { __type__: 'constraint', id: newId('cons'), body: '', ...partial };
}

export function createRelationship(kind: UMLRelationshipKind, partial: Partial<UMLRelationship> = {}): UMLRelationship {
  return {
    __type__: 'relationship',
    kind,
    source: {},
    target: {},
    ...partial,
  };
}

// ---------------------------------------------------------------------------
// Notation (to string)
// ---------------------------------------------------------------------------

function splitList(list?: string): string[] {
  return (list ?? '').split(',').map(s => s.trim()).filter(Boolean);
}

/** Wraps a multiplicity in brackets unless it already is. */
function formatMultiplicity(m?: string): string {
  const v = m?.trim();
  if (!v) return '';
  return v.startsWith('[') ? v : `[${v}]`;
}

export function attributeToString(a: UMLAttribute): string {
  const parts: string[] = [];
  if (a.visibility) parts.push(a.visibility, ' ');
  if (a.isDerived) parts.push('/');
  parts.push(a.name);
  if (a.type?.trim()) parts.push(' : ', a.type.trim());
  const m = formatMultiplicity(a.multiplicity);
  if (m) parts.push(' ', m);
  if (a.defaultValue?.trim()) parts.push(' = ', a.defaultValue.trim());
  const mods = [...(a.isReadOnly ? ['readOnly'] : []), ...splitList(a.modifiers)];
  if (mods.length) parts.push(' {', mods.join(', '), '}');
  return parts.join('');
}

export function parameterToString(p: UMLParameter): string {
  const parts: string[] = [];
  if (p.direction && p.direction !== 'in') parts.push(p.direction, ' ');
  parts.push(p.name);
  if (p.type?.trim()) parts.push(' : ', p.type.trim());
  const m = formatMultiplicity(p.multiplicity);
  if (m) parts.push(' ', m);
  if (p.defaultValue?.trim()) parts.push(' = ', p.defaultValue.trim());
  return parts.join('');
}

export function operationToString(o: UMLOperation): string {
  const parts: string[] = [];
  if (o.visibility) parts.push(o.visibility, ' ');
  parts.push(o.name, '(', o.parameters.filter(p => p.direction !== 'return').map(parameterToString).join(', '), ')');
  if (o.returnType?.trim()) {
    parts.push(' : ', o.returnType.trim());
    const m = formatMultiplicity(o.returnMultiplicity);
    if (m) parts.push(' ', m);
  }
  const mods = [...(o.isQuery ? ['query'] : []), ...splitList(o.modifiers)];
  if (mods.length) parts.push(' {', mods.join(', '), '}');
  return parts.join('');
}

export function constraintToString(c: UMLConstraint): string {
  const body = c.body.trim();
  return `{${c.name?.trim() ? `${c.name.trim()}: ` : ''}${body}}`;
}

/** `{ordered, subsets x}` for an association end, or undefined. */
export function endPropertiesToString(end: UMLAssociationEnd): string | undefined {
  const items = splitList(end.properties);
  return items.length ? `{${items.join(', ')}}` : undefined;
}

/** `name : Powertype {complete, disjoint}` */
export function generalizationSetToString(gs: UMLGeneralizationSet): string {
  const head = [gs.name.trim(), gs.powertype?.trim() ? `: ${gs.powertype.trim()}` : ''].filter(Boolean).join(' ');
  const cons = `{${gs.isCovering ? 'complete' : 'incomplete'}, ${gs.isDisjoint ? 'disjoint' : 'overlapping'}}`;
  return head ? `${head} ${cons}` : cons;
}

/** «keyword, stereotype1, stereotype2» or undefined. */
export function classifierStereotypeLine(c: UMLClass): string | undefined {
  const items = [classifierKeyword(c.kind), ...splitList(c.stereotypes)].filter(Boolean);
  return items.length ? `«${items.join(', ')}»` : undefined;
}

export function classifierNameLine(c: UMLClass): string {
  return `${c.visibility ? `${c.visibility} ` : ''}${c.name}`;
}

/** Class-level properties shown below the name, e.g. {abstract} / {leaf}. */
export function classifierPropertyLine(c: UMLClass): string | undefined {
  const props = [...(c.isAbstract ? ['abstract'] : []), ...(c.isLeaf ? ['leaf'] : [])];
  return props.length ? `{${props.join(', ')}}` : undefined;
}

export function stereotypeLabel(stereotypes?: string): string | undefined {
  const items = splitList(stereotypes);
  return items.length ? `«${items.join(', ')}»` : undefined;
}

/** Multi-line header text — kept for callers that want a plain string. */
export function UmlToString(uml: UMLAttribute | UMLParameter | UMLOperation | UMLClass): string {
  switch (uml.__type__) {
    case 'attribute': return attributeToString(uml);
    case 'parameter': return parameterToString(uml);
    case 'method': return operationToString(uml);
    case 'class':
      return [classifierStereotypeLine(uml), classifierNameLine(uml), classifierPropertyLine(uml)]
        .filter(Boolean).join('\n');
  }
}

// ---------------------------------------------------------------------------
// Normalisation (load older/partial data safely)
// ---------------------------------------------------------------------------

const VISIBILITIES = Object.values(UMLVisibility) as string[];

function normVisibility(v: unknown): UMLVisibility | undefined {
  return typeof v === 'string' && VISIBILITIES.includes(v) ? (v as UMLVisibility) : undefined;
}

type Loose = Record<string, unknown>;
const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : undefined);
const bool = (v: unknown): boolean | undefined => (typeof v === 'boolean' ? v : undefined);

export function normalizeClassifier(raw: Loose): UMLClass {
  const kinds = CLASSIFIER_KINDS.map(k => k.kind) as string[];
  // The previous version stored the stereotype in `property` and used it to mark interfaces.
  const legacyProperty = str(raw.property)?.trim();
  let kind = (typeof raw.kind === 'string' && kinds.includes(raw.kind) ? raw.kind : 'class') as UMLClassifierKind;
  let stereotypes = str(raw.stereotypes);
  if (!raw.kind && legacyProperty) {
    const lower = legacyProperty.toLowerCase();
    const match = CLASSIFIER_KINDS.find(k => k.keyword?.toLowerCase() === lower);
    if (match) kind = match.kind; else stereotypes = legacyProperty;
  }

  const attrs = Array.isArray(raw.attributes) ? (raw.attributes as Loose[]) : [];
  const ops = Array.isArray(raw.methods) ? (raw.methods as Loose[]) : Array.isArray(raw.methodes) ? (raw.methodes as Loose[]) : [];
  const lits = Array.isArray(raw.literals) ? (raw.literals as Loose[]) : [];

  return {
    __type__: 'class',
    kind,
    name: str(raw.name) ?? 'Class',
    stereotypes,
    visibility: normVisibility(raw.visibility ?? raw.accessModifier),
    isAbstract: bool(raw.isAbstract),
    isLeaf: bool(raw.isLeaf),
    templateParameters: str(raw.templateParameters),
    hideAttributes: bool(raw.hideAttributes),
    hideOperations: bool(raw.hideOperations),
    attributes: attrs.map(a => ({
      __type__: 'attribute',
      id: str(a.id) ?? newId('attr'),
      name: str(a.name) ?? '',
      visibility: normVisibility(a.visibility ?? a.accessModifier),
      type: str(a.type),
      multiplicity: str(a.multiplicity),
      defaultValue: str(a.defaultValue),
      isStatic: bool(a.isStatic),
      isDerived: bool(a.isDerived),
      isReadOnly: bool(a.isReadOnly) ?? bool(a.isConstant),
      modifiers: str(a.modifiers),
    })),
    methods: ops.map(o => ({
      __type__: 'method',
      id: str(o.id) ?? newId('op'),
      name: str(o.name) ?? '',
      visibility: normVisibility(o.visibility ?? o.accessModifier),
      returnType: str(o.returnType),
      returnMultiplicity: str(o.returnMultiplicity),
      isStatic: bool(o.isStatic),
      isAbstract: bool(o.isAbstract),
      isQuery: bool(o.isQuery),
      modifiers: str(o.modifiers),
      parameters: (Array.isArray(o.parameters) ? (o.parameters as Loose[]) : []).map(p => ({
        __type__: 'parameter',
        id: str(p.id) ?? newId('param'),
        name: str(p.name) ?? '',
        type: str(p.type),
        direction: (['in', 'out', 'inout', 'return'].includes(str(p.direction) ?? '') ? p.direction : undefined) as UMLParameterDirection | undefined,
        multiplicity: str(p.multiplicity),
        defaultValue: str(p.defaultValue),
      })),
    })),
    literals: lits.map(l => ({ __type__: 'literal', id: str(l.id) ?? newId('lit'), name: str(l.name) ?? '' })),
    constraints: (Array.isArray(raw.constraints) ? (raw.constraints as Loose[]) : []).map(c => ({
      __type__: 'constraint', id: str(c.id) ?? newId('cons'), name: str(c.name), body: str(c.body) ?? '',
    })),
  };
}

export function normalizeRelationship(raw: Loose | undefined): UMLRelationship {
  const kinds = RELATIONSHIP_KINDS.map(k => k.kind) as string[];
  const r = raw ?? {};
  const end = (e: unknown): UMLAssociationEnd => {
    const x = (e ?? {}) as Loose;
    const nav = str(x.navigability);
    return {
      role: str(x.role),
      multiplicity: str(x.multiplicity),
      visibility: normVisibility(x.visibility),
      navigability: nav === 'navigable' || nav === 'nonNavigable' ? nav : 'unspecified',
      properties: str(x.properties),
      ownedByOpposite: bool(x.ownedByOpposite),
    };
  };
  const gsRaw = r.generalizationSet as Loose | undefined;
  return {
    __type__: 'relationship',
    kind: (typeof r.kind === 'string' && kinds.includes(r.kind) ? r.kind : 'association') as UMLRelationshipKind,
    name: str(r.name),
    stereotype: str(r.stereotype),
    showReadingDirection: bool(r.showReadingDirection),
    isDerived: bool(r.isDerived),
    associationClassId: str(r.associationClassId),
    constraint: str(r.constraint),
    generalizationSet: gsRaw && typeof gsRaw === 'object' && typeof gsRaw.name === 'string'
      ? { name: gsRaw.name, isCovering: bool(gsRaw.isCovering), isDisjoint: bool(gsRaw.isDisjoint), powertype: str(gsRaw.powertype) }
      : undefined,
    source: end(r.source),
    target: end(r.target),
  };
}
