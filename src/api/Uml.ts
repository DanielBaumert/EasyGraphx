/**
 * UML 2.5 class-diagram model + notation helpers.
 *
 * Notation follows the UML 2.5.1 specification (OMG formal/17-12-05):
 *  - Property:  [visibility] ['/'] name [':' type] ['[' multiplicity ']'] ['=' default] ['{' modifiers '}']   (§9.5.4)
 *
 * The model is limited to what StarUML (.mdj) can represent, so diagrams round-trip without loss.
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
  isOrdered?: boolean;
  isUnique?: boolean;
  /** Part of the identity of the owning classifier: {id}. */
  isID?: boolean;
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
  /** Id of the structogram or the flowchart start terminal that implements the operation (code generation). */
  implementation?: string;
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
  /** Stereotype name, e.g. "entity" (StarUML has a single stereotype per element). */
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
};

export type UMLPackage = {
  __type__: 'package';
  name: string;
  stereotypes?: string;
};

// ---------------------------------------------------------------------------
// Elements of the other diagram types (use case, activity, state machine, interactions, …)
// ---------------------------------------------------------------------------

export type UMLElementKind =
  // use case
  | 'actor' | 'useCase' | 'subject'
  // activity / state machine / interaction overview (control nodes are shared)
  | 'initial' | 'final' | 'flowFinal' | 'decision' | 'fork' | 'action' | 'objectNode' | 'sendSignal' | 'acceptEvent' | 'partition'
  | 'state' | 'junction' | 'history' | 'terminate'
  // component / deployment / composite structure / object
  | 'component' | 'artifact' | 'node' | 'port' | 'part' | 'collaboration' | 'object'
  // interactions
  | 'lifeline' | 'fragment' | 'interactionUse' | 'timingLifeline'
  // profile
  | 'stereotype' | 'metaclass'
  // program flowchart (PAP, DIN 66001)
  | 'terminator' | 'process' | 'branch' | 'io' | 'subroutine' | 'connector' | 'loopStart' | 'loopEnd'
  // Nassi-Shneiderman structogram (DIN 66261)
  | 'structogram'
  // entity-relationship model (Chen notation)
  | 'entity' | 'erRelationship' | 'erAttribute';

// ---------------------------------------------------------------------------
// Structogram (Nassi-Shneiderman diagram, DIN 66261)
// ---------------------------------------------------------------------------

export type NSKind = 'statement' | 'call' | 'break' | 'if' | 'switch' | 'while' | 'for' | 'doWhile' | 'loop' | 'parallel';

/** A sequence inside a compound block: then/else of an if, one case, a loop body, a parallel branch. */
export type NSBranch = { id: string; label: string; blocks: NSBlock[] };

/** One block. `text` is the statement, condition, case expression or loop header. */
export type NSBlock = { id: string; type: NSKind; text: string; branches?: NSBranch[] };

export const NS_KINDS: { type: NSKind; label: string; placeholder: string; description: string }[] = [
  { type: 'statement', label: 'Statement', placeholder: 'x := x + 1', description: 'A single step (Anweisung).' },
  { type: 'call', label: 'Subroutine call', placeholder: 'sort(list)', description: 'Calls another structogram (Unterprogrammaufruf).' },
  { type: 'if', label: 'If / else', placeholder: 'x > 0', description: 'Two-way branch on a condition (Verzweigung).' },
  { type: 'switch', label: 'Case selection', placeholder: 'choice', description: 'Branches on the value of an expression (Fallauswahl).' },
  { type: 'while', label: 'While loop (pre-test)', placeholder: 'while i < n', description: 'Checks the condition before each pass (kopfgesteuert).' },
  { type: 'for', label: 'Counting loop', placeholder: 'for i := 1 to n', description: 'Repeats for a range of values (Zählschleife).' },
  { type: 'doWhile', label: 'Do-while loop (post-test)', placeholder: 'until i >= n', description: 'Checks the condition after each pass (fußgesteuert).' },
  { type: 'loop', label: 'Endless loop', placeholder: '', description: 'Repeats until an exit block leaves it (Endlosschleife).' },
  { type: 'break', label: 'Exit', placeholder: 'exit loop', description: 'Leaves the enclosing loop or block (Aussprung).' },
  { type: 'parallel', label: 'Parallel', placeholder: '', description: 'Branches that run concurrently (Parallelverarbeitung).' },
];
export const nsMeta = (type: NSKind) => NS_KINDS.find(k => k.type === type) ?? NS_KINDS[0];

const nsBranch = (label = '', blocks: NSBlock[] = []): NSBranch => ({ id: newId('nsb'), label, blocks });

/** A new block of the given type with the branches its shape needs. */
export function createNSBlock(type: NSKind, text?: string): NSBlock {
  const block: NSBlock = { id: newId('ns'), type, text: text ?? '' };
  switch (type) {
    case 'if': block.branches = [nsBranch('yes'), nsBranch('no')]; break;
    case 'switch': block.branches = [nsBranch('1'), nsBranch('2'), nsBranch('else')]; break;
    case 'parallel': block.branches = [nsBranch(), nsBranch()]; break;
    case 'while': case 'for': case 'doWhile': case 'loop': block.branches = [nsBranch()]; break;
  }
  return block;
}

/** Changes the type of a block, keeping its text and as much of its content as fits the new shape. */
export function changeNSType(b: NSBlock, type: NSKind): NSBlock {
  const fresh = createNSBlock(type, b.text);
  const old = b.branches ?? [];
  if (fresh.branches) {
    fresh.branches = fresh.branches.map((br, i) => (old[i] ? { ...br, blocks: old[i].blocks, label: type === b.type ? old[i].label : br.label } : br));
    // Content of surplus branches is appended to the last one rather than lost.
    const rest = old.slice(fresh.branches.length).flatMap(x => x.blocks);
    if (rest.length) fresh.branches[fresh.branches.length - 1].blocks.push(...rest);
  }
  return { ...fresh, id: b.id };
}

/** Deep copy with fresh ids (duplicate a structogram or a block). */
export function cloneNSBlocks(blocks: NSBlock[]): NSBlock[] {
  return blocks.map(b => ({
    ...b, id: newId('ns'),
    branches: b.branches?.map(br => ({ ...br, id: newId('nsb'), blocks: cloneNSBlocks(br.blocks) })),
  }));
}

export const INTERACTION_OPERATORS = ['alt', 'opt', 'loop', 'par', 'break', 'critical', 'neg', 'strict', 'seq', 'ignore', 'consider', 'assert'] as const;
export type UMLInteractionOperator = (typeof INTERACTION_OPERATORS)[number];

/**
 * A node of a non-class diagram. Kind-specific content lives in a few shared fields:
 * - `type`: classifier of an object / part / lifeline / object node / port ("name : Type").
 * - `body`: one entry per line — object slots ("x = 1"), state activities ("entry / init"),
 *   use case extension points, stereotype attributes ("name : Type"), fragment operand guards,
 *   timing lifeline states.
 * - `timeline`: timing lifeline value over time, "State duration, …" (e.g. "Idle 40, Busy 80").
 */
export type UMLElement = {
  __type__: 'element';
  kind: UMLElementKind;
  name: string;
  stereotype?: string;
  type?: string;
  multiplicity?: string;
  body?: string;
  timeline?: string;
  operator?: UMLInteractionOperator;
  /** History pseudostate: deep (H*) instead of shallow (H). */
  isDeep?: boolean;
  /** Fork/join bar and partitions: vertical instead of horizontal. */
  isVertical?: boolean;
  isAbstract?: boolean;
  /** Structogram: the top-level sequence. */
  blocks?: NSBlock[];
  /** ER: weak entity / identifying relationship (double border). */
  isWeak?: boolean;
  /** ER attribute: (part of the) primary key, underlined; partial key of a weak entity, dashed underline. */
  isKey?: boolean;
  /** ER attribute: multi-valued (double ellipse). */
  isMultivalued?: boolean;
  /** ER attribute: derived (dashed ellipse). */
  isDerived?: boolean;
};

export type UMLNodeData = UMLClass | UMLNote | UMLPackage | UMLElement;

export type ElementMeta = {
  kind: UMLElementKind;
  label: string;
  /** Default size; elements with `resizable` keep an explicit size. */
  size: { w: number; h: number };
  resizable?: boolean;
  /** Elements lying inside it belong to it and move with it (like packages). */
  container?: boolean;
  /** Has a name that is shown and edited. */
  named: boolean;
  /** Label of the `body` field in the inspector, if the kind uses it. */
  bodyLabel?: string;
  bodyPlaceholder?: string;
  /** Shows a `name : Type` field. */
  typed?: boolean;
  /** Is a classifier (can take part in associations, generalizations, …). */
  classifier?: boolean;
  description: string;
};

export const ELEMENT_KINDS: ElementMeta[] = [
  { kind: 'actor', label: 'Actor', size: { w: 80, h: 96 }, named: true, classifier: true, description: 'A role played by a user or an external system.' },
  { kind: 'useCase', label: 'Use case', size: { w: 160, h: 64 }, named: true, classifier: true, bodyLabel: 'Extension points', bodyPlaceholder: 'one per line', description: 'Something the system does for its actors.' },
  { kind: 'subject', label: 'System boundary', size: { w: 360, h: 300 }, resizable: true, container: true, named: true, description: 'The system (subject) the use cases belong to.' },
  { kind: 'initial', label: 'Initial node', size: { w: 24, h: 24 }, named: false, description: 'Where the flow starts.' },
  { kind: 'final', label: 'Final node', size: { w: 28, h: 28 }, named: false, description: 'Ends the whole activity / state machine.' },
  { kind: 'flowFinal', label: 'Flow final', size: { w: 26, h: 26 }, named: false, description: 'Ends one flow only.' },
  { kind: 'decision', label: 'Decision / merge', size: { w: 36, h: 36 }, named: false, description: 'Branches by guards [x] or merges alternative flows.' },
  { kind: 'fork', label: 'Fork / join', size: { w: 120, h: 8 }, resizable: true, named: false, description: 'Splits into or joins concurrent flows.' },
  { kind: 'action', label: 'Action', size: { w: 140, h: 48 }, named: true, description: 'A single step of an activity.' },
  { kind: 'objectNode', label: 'Object node', size: { w: 120, h: 44 }, named: true, typed: true, description: 'An object flowing through the activity.' },
  { kind: 'sendSignal', label: 'Send signal', size: { w: 140, h: 44 }, named: true, description: 'Sends a signal.' },
  { kind: 'acceptEvent', label: 'Accept event', size: { w: 140, h: 44 }, named: true, description: 'Waits for an event.' },
  { kind: 'partition', label: 'Partition (swimlane)', size: { w: 240, h: 420 }, resizable: true, container: true, named: true, description: 'Groups actions by who performs them.' },
  { kind: 'state', label: 'State', size: { w: 150, h: 60 }, resizable: true, named: true, bodyLabel: 'Internal activities', bodyPlaceholder: 'entry / openDoor\ndo / wait\nexit / closeDoor', description: 'A situation in the life of an object.' },
  { kind: 'junction', label: 'Junction', size: { w: 16, h: 16 }, named: false, description: 'Chains transitions together.' },
  { kind: 'history', label: 'History', size: { w: 28, h: 28 }, named: false, description: 'Resumes the last active sub-state (H, or H* for deep).' },
  { kind: 'terminate', label: 'Terminate', size: { w: 24, h: 24 }, named: false, description: 'Terminates the state machine.' },
  { kind: 'component', label: 'Component', size: { w: 180, h: 80 }, resizable: true, container: true, named: true, classifier: true, description: 'A modular, replaceable part of the system.' },
  { kind: 'artifact', label: 'Artifact', size: { w: 150, h: 64 }, named: true, classifier: true, description: 'A physical piece of information, e.g. a file.' },
  { kind: 'node', label: 'Node', size: { w: 220, h: 140 }, resizable: true, container: true, named: true, classifier: true, description: 'A computational resource (device or execution environment).' },
  { kind: 'port', label: 'Port', size: { w: 20, h: 20 }, named: true, typed: true, description: 'Interaction point of a classifier.' },
  { kind: 'part', label: 'Part', size: { w: 150, h: 56 }, named: true, typed: true, description: 'A property of the structured classifier (name : Type [n]).' },
  { kind: 'collaboration', label: 'Collaboration', size: { w: 200, h: 100 }, resizable: true, named: true, classifier: true, description: 'Roles working together.' },
  { kind: 'object', label: 'Object', size: { w: 160, h: 70 }, named: true, typed: true, bodyLabel: 'Slots', bodyPlaceholder: 'name = "Ann"\nage = 42', description: 'An instance of a classifier.' },
  { kind: 'lifeline', label: 'Lifeline', size: { w: 140, h: 420 }, resizable: true, named: true, typed: true, description: 'A participant of the interaction.' },
  { kind: 'fragment', label: 'Combined fragment', size: { w: 320, h: 160 }, resizable: true, named: false, bodyLabel: 'Operand guards', bodyPlaceholder: 'x > 0\nelse', description: 'alt / opt / loop / par … around a part of the interaction.' },
  { kind: 'interactionUse', label: 'Interaction use', size: { w: 220, h: 64 }, resizable: true, named: true, description: 'Refers to another interaction (ref).' },
  { kind: 'timingLifeline', label: 'Timing lifeline', size: { w: 520, h: 120 }, resizable: true, named: true, typed: true, bodyLabel: 'States (top to bottom)', bodyPlaceholder: 'Idle\nBusy\nOff', description: 'The states of a participant over time.' },
  { kind: 'stereotype', label: 'Stereotype', size: { w: 160, h: 70 }, named: true, classifier: true, bodyLabel: 'Tag definitions', bodyPlaceholder: 'author : String', description: 'Extends a metaclass with new properties.' },
  { kind: 'metaclass', label: 'Metaclass', size: { w: 160, h: 56 }, named: true, description: 'A UML metaclass that a stereotype extends, e.g. Class.' },
  { kind: 'terminator', label: 'Terminal (start / end)', size: { w: 140, h: 44 }, named: true, description: 'Start or end of the program (Grenzstelle).' },
  { kind: 'process', label: 'Operation', size: { w: 160, h: 52 }, named: true, description: 'A processing step (Operation).' },
  { kind: 'branch', label: 'Decision', size: { w: 170, h: 84 }, resizable: true, named: true, description: 'Branches on a condition; label the outgoing lines (Verzweigung).' },
  { kind: 'io', label: 'Input / output', size: { w: 170, h: 52 }, named: true, description: 'Reads input or writes output (Ein-/Ausgabe).' },
  { kind: 'subroutine', label: 'Subroutine', size: { w: 170, h: 52 }, named: true, description: 'Runs a subroutine defined elsewhere (Unterprogramm).' },
  { kind: 'connector', label: 'Connector', size: { w: 34, h: 34 }, named: true, description: 'Continues the flow at the connector with the same label (Übergangsstelle).' },
  { kind: 'loopStart', label: 'Loop start', size: { w: 170, h: 52 }, named: true, description: 'Begins a loop; name it and state the condition (Schleifenbegrenzung Anfang).' },
  { kind: 'loopEnd', label: 'Loop end', size: { w: 170, h: 52 }, named: true, description: 'Ends the loop with the same name (Schleifenbegrenzung Ende).' },
  { kind: 'entity', label: 'Entity', size: { w: 140, h: 52 }, named: true, description: 'A thing the data is about; becomes a table (Entitätstyp).' },
  { kind: 'erRelationship', label: 'Relationship', size: { w: 150, h: 80 }, resizable: true, named: true, description: 'Connects entities; write the cardinalities on its lines (Beziehungstyp).' },
  { kind: 'erAttribute', label: 'Attribute', size: { w: 120, h: 44 }, named: true, typed: true, description: 'A property of an entity or relationship; underline the key (Attribut).' },
  { kind: 'structogram', label: 'Structogram', size: { w: 440, h: 0 }, resizable: true, named: true, description: 'A Nassi-Shneiderman diagram. Edit its blocks in the outline on the right or click a block.' },
];

export function elementMeta(kind: UMLElementKind): ElementMeta {
  return ELEMENT_KINDS.find(k => k.kind === kind) ?? ELEMENT_KINDS[0];
}

export function createElement(kind: UMLElementKind, partial: Partial<UMLElement> = {}): UMLElement {
  const defaults: Partial<Record<UMLElementKind, Partial<UMLElement>>> = {
    actor: { name: 'Actor' }, useCase: { name: 'Use case' }, subject: { name: 'System' },
    action: { name: 'Action' }, objectNode: { name: 'object' }, sendSignal: { name: 'Signal' }, acceptEvent: { name: 'Event' },
    partition: { name: 'Partition' }, state: { name: 'State' }, component: { name: 'Component' }, artifact: { name: 'artifact.jar' },
    node: { name: 'Node' }, port: { name: 'p' }, part: { name: 'part', type: 'Type' }, collaboration: { name: 'Collaboration' },
    object: { name: 'obj', type: 'Class' }, lifeline: { name: 'a', type: 'A' }, fragment: { operator: 'alt', body: 'condition\nelse' },
    interactionUse: { name: 'Interaction' }, timingLifeline: { name: 'object', body: 'Idle\nBusy', timeline: 'Idle 120, Busy 160, Idle 200' },
    stereotype: { name: 'Stereotype' }, metaclass: { name: 'Class' },
    terminator: { name: 'Start' }, process: { name: 'Operation' }, branch: { name: 'Condition?' }, io: { name: 'Input x' },
    subroutine: { name: 'Subroutine' }, connector: { name: 'A' }, loopStart: { name: 'Loop' }, loopEnd: { name: 'Loop' },
    structogram: { name: 'Program', blocks: [createNSBlock('statement', 'Statement')] },
    entity: { name: 'Entity' }, erRelationship: { name: 'has' }, erAttribute: { name: 'attribute' },
  };
  return { __type__: 'element', kind, name: '', ...defaults[kind], ...partial };
}

/** Lines of a multi-line body field, trimmed, without empty lines. */
export function bodyLines(body?: string): string[] {
  return (body ?? '').split('\n').map(l => l.trim()).filter(Boolean);
}

/** "name : Type" (either part may be missing). */
export function typedName(name?: string, type?: string, multiplicity?: string): string {
  const n = name?.trim() ?? '';
  const t = type?.trim();
  const m = multiplicity?.trim();
  return `${n}${t ? ` : ${t}` : ''}${m ? ` [${m.replace(/^\[|\]$/g, '')}]` : ''}`;
}

/** Timing lifeline timeline "Idle 40, Busy 80" → segments. Unknown durations default to 80. */
export function parseTimeline(timeline?: string): { state: string; duration: number }[] {
  return (timeline ?? '').split(',').map(s => s.trim()).filter(Boolean).map(seg => {
    const m = /^(.*?)\s+(\d+(?:\.\d+)?)$/.exec(seg);
    return m ? { state: m[1].trim(), duration: Math.min(10_000, Number(m[2])) } : { state: seg, duration: 80 };
  });
}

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
  | 'anchor'
  // use case
  | 'include'
  | 'extend'
  // activity / interaction overview
  | 'controlFlow'
  | 'objectFlow'
  // state machine
  | 'transition'
  // sequence / communication
  | 'message'
  // object / composite structure / deployment / profile
  | 'link'
  | 'connector'
  | 'deployment'
  | 'communicationPath'
  | 'extension'
  // program flowchart
  | 'flow'
  // entity-relationship model
  | 'erLink';

export type UMLMessageSort = 'synchCall' | 'asynchCall' | 'reply' | 'createMessage' | 'deleteMessage';
export const MESSAGE_SORTS: { value: UMLMessageSort; label: string }[] = [
  { value: 'synchCall', label: 'Synchronous call' },
  { value: 'asynchCall', label: 'Asynchronous' },
  { value: 'reply', label: 'Reply' },
  { value: 'createMessage', label: 'Create' },
  { value: 'deleteMessage', label: 'Delete' },
];

export type UMLNavigability = 'unspecified' | 'navigable' | 'nonNavigable';

export type UMLAssociationEnd = {
  role?: string;
  multiplicity?: string;
  navigability?: UMLNavigability;
  visibility?: UMLVisibility;
  isOrdered?: boolean;
  isUnique?: boolean;
  isReadOnly?: boolean;
  isID?: boolean;
  /**
   * Ownership dot (§11.5.4): this end is owned by the classifier at the OTHER end
   * (i.e. it is an attribute of that classifier). Drawn as a small filled dot at this end.
   */
  ownedByOpposite?: boolean;
};

export type UMLRelationship = {
  __type__: 'relationship';
  kind: UMLRelationshipKind;
  name?: string;
  /** Stereotype/keyword shown as «…» e.g. "use", "create", "import". */
  stereotype?: string;
  /** Derived association: name is prefixed with '/'. */
  isDerived?: boolean;
  /** Id of a class node that is the association class of this association (dashed line). */
  associationClassId?: string;
  /** Constraint on the relationship, shown as {…} near its middle. */
  constraint?: string;
  /** Control/object flows and transitions: [guard]; extend: condition. */
  guard?: string;
  /** Transition: trigger event(s), e.g. "click". */
  trigger?: string;
  /** Transition: effect behaviour, e.g. "save()". */
  effect?: string;
  /** Message kind (sequence and communication diagrams). */
  messageSort?: UMLMessageSort;
  /** Position of a message in the interaction; messages are drawn top to bottom by it. */
  order?: number;
  /** ER line between an entity and a relationship: total participation (double line). The cardinality is the `name`. */
  isTotal?: boolean;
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
  { kind: 'include', label: 'Include', description: 'The source use case always includes the target.', dashed: true, keyword: 'include', hasEnds: false },
  { kind: 'extend', label: 'Extend', description: 'The source use case optionally extends the target (condition).', dashed: true, keyword: 'extend', hasEnds: false },
  { kind: 'controlFlow', label: 'Control flow', description: 'Passes control to the next node; [guard] on decisions.', dashed: false, hasEnds: false },
  { kind: 'objectFlow', label: 'Object flow', description: 'Passes objects or data to the next node.', dashed: false, hasEnds: false },
  { kind: 'transition', label: 'Transition', description: 'trigger [guard] / effect — changes from source to target state.', dashed: false, hasEnds: false },
  { kind: 'message', label: 'Message', description: 'Communication between two lifelines.', dashed: false, hasEnds: false },
  { kind: 'link', label: 'Link', description: 'An instance of an association between two objects.', dashed: false, hasEnds: true },
  { kind: 'connector', label: 'Connector', description: 'Links parts or ports so they can communicate.', dashed: false, hasEnds: true },
  { kind: 'deployment', label: 'Deployment', description: 'The artifact (source) is deployed on the node (target).', dashed: true, keyword: 'deploy', hasEnds: false },
  { kind: 'communicationPath', label: 'Communication path', description: 'Nodes can exchange signals and messages.', dashed: false, hasEnds: true },
  { kind: 'extension', label: 'Extension', description: 'The stereotype (source) extends the metaclass (target).', dashed: false, hasEnds: false },
  { kind: 'erLink', label: 'ER line', description: 'Connects an entity with a relationship (write the cardinality: 1, n, m) or an attribute with its owner.', dashed: false, hasEnds: false },
  { kind: 'flow', label: 'Flow line', description: 'Order of execution; label the lines leaving a decision (Ablauflinie).', dashed: false, hasEnds: false },
];

/** Relationship kinds whose ends carry role names and multiplicities. Only associations take association classes. */
export const isAssociationLike = (kind: UMLRelationshipKind) => kind === 'association' || kind === 'aggregation' || kind === 'composition';

/**
 * Relationships that connect a pair of elements regardless of direction: a second one in the opposite
 * direction is still a duplicate. For directed kinds (flows, dependencies, generalization, …) the
 * opposite direction is a different relationship, e.g. the line back to a loop's decision.
 */
export const isSymmetricRelationship = (kind: UMLRelationshipKind) =>
  isAssociationLike(kind) || kind === 'link' || kind === 'connector' || kind === 'communicationPath' || kind === 'erLink' || kind === 'anchor';

export function relationshipMeta(kind: UMLRelationshipKind): RelationshipMeta {
  return RELATIONSHIP_KINDS.find(r => r.kind === kind) ?? RELATIONSHIP_KINDS[0];
}

/** Common standard dependency stereotypes from UML 2.5 Annex C. */
export const DEPENDENCY_STEREOTYPES = [
  'use', 'call', 'create', 'instantiate', 'send', 'import', 'access', 'merge',
  'abstraction', 'derive', 'refine', 'trace', 'substitute', 'responsibility', 'flow',
];

export type StereotypeInfo = { name: string; description: string };

/** Class stereotypes from the UML 2.5 standard profile plus the common analysis (ECB) stereotypes. */
export const CLASS_STEREOTYPES: StereotypeInfo[] = [
  { name: 'entity', description: 'Persistent information the system keeps track of' },
  { name: 'control', description: 'Coordinates the behaviour of a use case' },
  { name: 'boundary', description: 'Interface between the system and an actor' },
  { name: 'utility', description: 'Only static attributes and operations, no instances' },
  { name: 'focus', description: 'Core logic that auxiliary classes support' },
  { name: 'auxiliary', description: 'Supports a more central «focus» class' },
  { name: 'type', description: 'Specifies a domain of objects without implementation' },
  { name: 'implementationClass', description: 'Implementation of a «type» in a programming language' },
  { name: 'specification', description: 'Specifies objects without defining their implementation' },
  { name: 'metaclass', description: 'Its instances are classes' },
];

export const PACKAGE_STEREOTYPES: StereotypeInfo[] = [
  { name: 'framework', description: 'Reusable architectural elements and patterns' },
  { name: 'modelLibrary', description: 'Elements meant to be reused by other models' },
  { name: 'systemModel', description: 'Top-level model of the whole system' },
  { name: 'subsystem', description: 'Large unit of decomposition of the system' },
  { name: 'metamodel', description: 'Model that defines a modelling language' },
];

/** Standard dependency stereotypes (UML 2.5 Annex C) with their meaning. */
export const DEPENDENCY_STEREOTYPE_INFO: StereotypeInfo[] = [
  { name: 'use', description: 'Client needs the supplier to work' },
  { name: 'call', description: 'An operation calls an operation of the supplier' },
  { name: 'create', description: 'Client creates instances of the supplier' },
  { name: 'instantiate', description: 'Operations of the client create supplier instances' },
  { name: 'send', description: 'Client sends the supplier signal' },
  { name: 'import', description: 'Public package import' },
  { name: 'access', description: 'Private package import' },
  { name: 'merge', description: 'Package merge' },
  { name: 'abstraction', description: 'Same concept at different levels of abstraction' },
  { name: 'derive', description: 'Client can be computed from the supplier' },
  { name: 'refine', description: 'Client is a more detailed version of the supplier' },
  { name: 'trace', description: 'Historical link between versions of a concept' },
  { name: 'substitute', description: 'Client can replace the supplier at runtime' },
  { name: 'responsibility', description: 'Client has an obligation towards the supplier' },
  { name: 'flow', description: 'Information flows from client to supplier' },
];

export const COMMON_MULTIPLICITIES = ['0..1', '1', '0..*', '1..*', '*'];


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

/** {readOnly, ordered, unique, id} — the property flags StarUML supports on attributes and association ends. */
function flagsToProperties(f: { isReadOnly?: boolean; isOrdered?: boolean; isUnique?: boolean; isID?: boolean }): string[] {
  return [f.isReadOnly && 'readOnly', f.isOrdered && 'ordered', f.isUnique && 'unique', f.isID && 'id'].filter((x): x is string => !!x);
}

function splitList(list?: string): string[] {
  return (list ?? '').split(',').map(s => s.trim()).filter(Boolean);
}

/** Wraps a multiplicity in brackets unless it already is. */
function formatMultiplicity(m?: string): string {
  const v = m?.trim();
  if (!v) return '';
  return v.startsWith('[') ? v : `[${v}]`;
}

/**
 * Level of detail of a class diagram: OOA (analysis: the domain, without visibility, types, parameters,
 * navigability) or OOD (design: everything needed for implementation).
 */
export type ClassLevel = 'ooa' | 'ood';

/** `analysis`: the OOA form, name (and multiplicity) only. */
export function attributeToString(a: UMLAttribute, analysis = false): string {
  if (analysis) {
    const m = formatMultiplicity(a.multiplicity);
    return `${a.isDerived ? '/' : ''}${a.name}${m ? ` ${m}` : ''}`;
  }
  const parts: string[] = [];
  if (a.visibility) parts.push(a.visibility, ' ');
  if (a.isDerived) parts.push('/');
  parts.push(a.name);
  if (a.type?.trim()) parts.push(' : ', a.type.trim());
  const m = formatMultiplicity(a.multiplicity);
  if (m) parts.push(' ', m);
  if (a.defaultValue?.trim()) parts.push(' = ', a.defaultValue.trim());
  const mods = flagsToProperties(a);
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

export function operationToString(o: UMLOperation, analysis = false): string {
  if (analysis) return `${o.name}()`;
  const parts: string[] = [];
  if (o.visibility) parts.push(o.visibility, ' ');
  parts.push(o.name, '(', o.parameters.filter(p => p.direction !== 'return').map(parameterToString).join(', '), ')');
  if (o.returnType?.trim()) {
    parts.push(' : ', o.returnType.trim());
    const m = formatMultiplicity(o.returnMultiplicity);
    if (m) parts.push(' ', m);
  }
  if (o.isQuery) parts.push(' {query}');
  return parts.join('');
}

export function constraintToString(c: UMLConstraint): string {
  const body = c.body.trim();
  return `{${c.name?.trim() ? `${c.name.trim()}: ` : ''}${body}}`;
}

/** `{ordered, subsets x}` for an association end, or undefined. */
export function endPropertiesToString(end: UMLAssociationEnd): string | undefined {
  const items = flagsToProperties(end);
  return items.length ? `{${items.join(', ')}}` : undefined;
}

/** Transition label: `trigger [guard] / effect`. */
export function transitionLabel(r: Pick<UMLRelationship, 'trigger' | 'guard' | 'effect'>): string | undefined {
  const t = r.trigger?.trim();
  const g = r.guard?.trim();
  const e = r.effect?.trim();
  const text = [t, g ? `[${g}]` : '', e ? `/ ${e}` : ''].filter(Boolean).join(' ');
  return text || undefined;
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
/** Only the plain-object entries of an untrusted array (drops null, numbers, strings, nested arrays). */
export const objects = (v: unknown): Loose[] =>
  Array.isArray(v) ? v.filter((x): x is Loose => typeof x === 'object' && x !== null && !Array.isArray(x)) : [];

/** Lower-cased entries of a legacy comma separated modifier list (e.g. "ordered, unique"). */
const legacyList = (v: unknown) => new Set(splitList(str(v)).map(x => x.toLowerCase()));
const flagOr = (v: unknown, legacy: Set<string>, key: string) => bool(v) ?? (legacy.has(key) || undefined);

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

  const attrs = objects(raw.attributes);
  const ops = objects(Array.isArray(raw.methods) ? raw.methods : raw.methodes);
  const lits = objects(raw.literals);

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
    attributes: attrs.map(a => { const mods = legacyList(a.modifiers); return {
      __type__: 'attribute',
      id: str(a.id) ?? newId('attr'),
      name: str(a.name) ?? '',
      visibility: normVisibility(a.visibility ?? a.accessModifier),
      type: str(a.type),
      multiplicity: str(a.multiplicity),
      defaultValue: str(a.defaultValue),
      isStatic: bool(a.isStatic),
      isDerived: bool(a.isDerived),
      isReadOnly: bool(a.isReadOnly) ?? bool(a.isConstant) ?? (mods.has('readonly') || undefined),
      isOrdered: flagOr(a.isOrdered, mods, 'ordered'),
      isUnique: flagOr(a.isUnique, mods, 'unique'),
      isID: flagOr(a.isID, mods, 'id'),
    } satisfies UMLAttribute; }),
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
      implementation: str(o.implementation)?.slice(0, 200),
      parameters: objects(o.parameters).map(p => ({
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
    constraints: objects(raw.constraints).map(c => ({
      __type__: 'constraint', id: str(c.id) ?? newId('cons'), name: str(c.name), body: str(c.body) ?? '',
    })),
  };
}

const ELEMENT_KIND_SET = new Set<string>(ELEMENT_KINDS.map(k => k.kind));

/** Element data from an untrusted file: unknown kinds become actions, every field is type-checked. */
export function normalizeElement(raw: Loose): UMLElement {
  const kind = (typeof raw.kind === 'string' && ELEMENT_KIND_SET.has(raw.kind) ? raw.kind : 'action') as UMLElementKind;
  const op = str(raw.operator);
  const cap = (v: unknown, n: number) => str(v)?.slice(0, n);
  return {
    __type__: 'element',
    kind,
    name: cap(raw.name, 1000) ?? '',
    stereotype: cap(raw.stereotype, 200),
    type: cap(raw.type, 200),
    multiplicity: cap(raw.multiplicity, 50),
    body: cap(raw.body, 20_000),
    timeline: cap(raw.timeline, 5000),
    operator: (INTERACTION_OPERATORS as readonly string[]).includes(op ?? '') ? op as UMLInteractionOperator : undefined,
    isDeep: bool(raw.isDeep),
    isVertical: bool(raw.isVertical),
    isAbstract: bool(raw.isAbstract),
    blocks: kind === 'structogram' ? normalizeNSBlocks(raw.blocks) : undefined,
    isWeak: bool(raw.isWeak),
    isKey: bool(raw.isKey),
    isMultivalued: bool(raw.isMultivalued),
    isDerived: bool(raw.isDerived),
  };
}

const NS_KIND_SET = new Set<string>(NS_KINDS.map(k => k.type));

/** Structogram blocks from an untrusted file: depth and total size are limited, every field is checked. */
export function normalizeNSBlocks(raw: unknown): NSBlock[] {
  let budget = 5000;
  const ids = new Set<string>();
  const id = (v: unknown, prefix: string) => {
    const s = typeof v === 'string' && v && v.length < 100 && !ids.has(v) ? v : newId(prefix);
    ids.add(s);
    return s;
  };
  const seq = (list: unknown, depth: number): NSBlock[] => {
    if (depth > 40) return [];
    const out: NSBlock[] = [];
    for (const b of objects(list)) {
      if (--budget < 0) break;
      const type = (typeof b.type === 'string' && NS_KIND_SET.has(b.type) ? b.type : 'statement') as NSKind;
      const block: NSBlock = { id: id(b.id, 'ns'), type, text: str(b.text)?.slice(0, 2000) ?? '' };
      const shape = createNSBlock(type).branches;
      if (shape) {
        const given = objects(b.branches).slice(0, 64);
        // if needs exactly two branches, loops exactly one; switch / parallel at least one.
        const count = type === 'if' ? 2 : type === 'switch' || type === 'parallel' ? Math.max(1, given.length) : 1;
        block.branches = Array.from({ length: count }, (_, i) => ({
          id: id(given[i]?.id, 'nsb'),
          label: str(given[i]?.label)?.slice(0, 200) ?? shape[i]?.label ?? '',
          blocks: seq(given[i]?.blocks, depth + 1),
        }));
      }
      out.push(block);
    }
    return out;
  };
  return seq(raw, 0);
}

export function normalizeRelationship(raw: unknown): UMLRelationship {
  const kinds = RELATIONSHIP_KINDS.map(k => k.kind) as string[];
  const isObj = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);
  const r: Loose = isObj(raw) ? raw : {};
  const end = (e: unknown): UMLAssociationEnd => {
    const x: Loose = isObj(e) ? e : {};
    const nav = str(x.navigability);
    const props = legacyList(x.properties);
    return {
      role: str(x.role),
      multiplicity: str(x.multiplicity),
      visibility: normVisibility(x.visibility),
      navigability: nav === 'navigable' || nav === 'nonNavigable' ? nav : 'unspecified',
      isOrdered: flagOr(x.isOrdered, props, 'ordered'),
      isUnique: flagOr(x.isUnique, props, 'unique'),
      isReadOnly: flagOr(x.isReadOnly, props, 'readonly'),
      isID: flagOr(x.isID, props, 'id'),
      ownedByOpposite: bool(x.ownedByOpposite),
    };
  };
  return {
    __type__: 'relationship',
    kind: (typeof r.kind === 'string' && kinds.includes(r.kind) ? r.kind : 'association') as UMLRelationshipKind,
    name: str(r.name),
    stereotype: str(r.stereotype),
    isDerived: bool(r.isDerived),
    associationClassId: str(r.associationClassId),
    guard: str(r.guard),
    trigger: str(r.trigger),
    effect: str(r.effect),
    messageSort: MESSAGE_SORTS.some(m => m.value === r.messageSort) ? r.messageSort as UMLMessageSort : undefined,
    isTotal: bool(r.isTotal),
    order: typeof r.order === 'number' && Number.isFinite(r.order) ? Math.max(-1e6, Math.min(1e6, r.order)) : undefined,
    constraint: str(r.constraint),
    source: end(r.source),
    target: end(r.target),
  };
}
