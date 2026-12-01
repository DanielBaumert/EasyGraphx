/**
 * The built-in documentation (Help → Documentation, F1). One page per diagram type and one per feature.
 * The element and relationship lists of a diagram page are generated from the diagram metadata, so they
 * always match what the editor offers; the pages add purpose, notation, a walkthrough and pitfalls.
 *
 * Inline markup in all texts: `code`, **bold**, [[page-id]] or [[page-id|link text]].
 */
import type { DiagramKind } from './Diagrams';
import type { SnippetLang } from './DocExamples';
import { PRINCIPLE_DOCS } from './PrinciplesDocs';
import { PATTERNS } from './Patterns';
import { PATTERN_DOCS } from './PatternDocs';

export type DocBlock =
  | { p: string }
  | { list: string[] }
  | { steps: string[] }
  | { table: { head: string[]; rows: string[][] } }
  | { code: string }
  | { tip: string }
  | { warn: string }
  /** A foldable code example in several languages. */
  | { snippet: { caption: string; code: Partial<Record<SnippetLang, string>> } };

export type DocSection = { title: string; blocks: DocBlock[] };

export type DocGroup = 'Basics' | 'Structure' | 'Behavior' | 'Interaction' | 'Programming & data' | 'Design principles' | 'Design patterns' | 'Features';

export type DocPage = {
  id: string;
  title: string;
  group: DocGroup;
  /** Diagram pages: the type, for the generated element/relationship lists and the "Open example" button. */
  kind?: DiagramKind;
  summary: string;
  /** Hand-written sections; diagram pages get "Elements" and "Relationships" inserted after the first one. */
  sections: DocSection[];
  /** Extra words for the search. */
  keywords?: string;
  /** Design pattern pages: the pattern id (structure preview, insert button, code). */
  pattern?: string;
};

export const DOC_GROUPS: DocGroup[] = ['Basics', 'Structure', 'Behavior', 'Interaction', 'Programming & data', 'Design principles', 'Design patterns', 'Features'];

const DECORATION_AT_TARGET = 'Connections are drawn **from** the source **to** the target; the decoration (triangle, diamond, arrow head) is always drawn at the **target**.';

export const DOCS: DocPage[] = [
  // ======================================================================== Basics
  {
    id: 'start', title: 'Getting started', group: 'Basics',
    summary: 'How the editor works: projects, diagrams, elements, connections and the property panel.',
    keywords: 'help intro editor basics project sidebar',
    sections: [
      { title: 'Projects and diagrams', blocks: [
        { p: 'A **project** holds any number of diagrams of any type. The sidebar on the left lists them: click to open, double-click to rename, use the buttons to duplicate or delete. **+** adds a new diagram; *File → New diagram from example* adds a ready-made example of any type.' },
        { p: 'The project is saved automatically in the browser. Use *File → Save project as JSON* (Ctrl+S) to keep a file, and *File → Open* to load it again (also StarUML `.mdj`). See [[export]].' },
      ] },
      { title: 'Adding and connecting elements', blocks: [
        { steps: [
          'Pick an element in the **toolbar** (or right-click the canvas) – it is placed in the middle of the view.',
          'Drag elements to move them. Elements inside a package, system boundary, swimlane or node move with it.',
          'To connect two elements, choose the relationship kind in the toolbar (the list next to the connector icon), then drag from one of the **dots on the border** of an element onto another element.',
          'Only connections that are allowed between these two elements in this diagram type can be made; otherwise a message explains why.',
          'Click an element or line to edit it in the **property panel** on the right.',
        ] },
        { tip: DECORATION_AT_TARGET },
        { tip: 'The same relationship twice between the same two elements is refused, because it is almost always an accidental second drag. Hold **Alt** while dragging if you really want two (e.g. a billing and a delivery address).' },
      ] },
      { title: 'Checks', blocks: [
        { p: 'The status in the top-right corner shows **Valid**, or the number of errors and warnings. Click it to see the list, and click a problem to select the element. See [[validation]].' },
      ] },
      { title: 'Arranging', blocks: [
        { list: [
          '**Auto layout** arranges the diagram hierarchically (superclasses and wholes on top).',
          '**Fit** zooms so that the whole diagram is visible.',
          'Undo and redo with Ctrl+Z / Ctrl+Shift+Z – every diagram has its own history.',
        ] },
      ] },
    ],
  },
  {
    id: 'shortcuts', title: 'Keyboard shortcuts', group: 'Basics',
    summary: 'All shortcuts of the editor.',
    keywords: 'keys keyboard hotkeys',
    sections: [
      { title: 'Shortcuts', blocks: [
        { table: { head: ['Keys', 'Action'], rows: [
          ['F1', 'Open this documentation (at the page of the open diagram type)'],
          ['Ctrl+F', '[[search|Find]] in all diagrams, rename classes everywhere'],
          ['Ctrl+Z', 'Undo'],
          ['Ctrl+Shift+Z / Ctrl+Y', 'Redo'],
          ['Ctrl+D', 'Duplicate the selection'],
          ['Ctrl+S', 'Save the project as JSON'],
          ['Delete / Backspace', 'Delete the selection'],
          ['Esc', 'Clear the selection, close dialogs'],
          ['Alt + drag', 'Add a second relationship of the same kind between two elements'],
          ['Shift + drag', 'Select several elements with a rectangle'],
          ['Mouse wheel', 'Zoom; drag the empty canvas to pan'],
        ] } },
      ] },
    ],
  },

  // ======================================================================== Structure
  {
    id: 'class', kind: 'class', title: 'Class diagram', group: 'Structure',
    summary: 'The static structure of a system: classes with their attributes and operations, and the relationships between them.',
    keywords: 'klassendiagramm attribute operation method inheritance association aggregation composition interface enumeration ooa ood',
    sections: [
      { title: 'Purpose', blocks: [
        { p: 'The most used UML diagram. In **analysis (OOA)** it describes the concepts of the domain and how they relate; in **design (OOD)** it describes the classes of the program with types, visibility and signatures – precise enough to [[codegen|generate code]].' },
        { p: 'Switch between the two levels with **OOA | OOD** in the toolbar. OOA hides types, visibility and parameters and offers only the relationships that make sense in analysis.' },
      ] },
      { title: 'Notation of features', blocks: [
        { table: { head: ['Feature', 'Syntax', 'Example'], rows: [
          ['Attribute', '`visibility /name : Type [multiplicity] = default {properties}`', '`- email : String [0..1]`'],
          ['Operation', '`visibility name(dir param : Type, …) : ReturnType {properties}`', '`+ total() : Real {query}`'],
          ['Static feature', 'underlined', '`+ count : Integer = 0`'],
          ['Abstract operation / class', 'name in *italics* or `{abstract}`', '`+ area() : Real`'],
          ['Derived attribute', '`/` before the name', '`/age : Integer`'],
        ] } },
        { table: { head: ['Symbol', 'Visibility', 'Meaning'], rows: [
          ['`+`', 'public', 'visible everywhere'],
          ['`-`', 'private', 'only inside the class'],
          ['`#`', 'protected', 'the class and its subclasses'],
          ['`~`', 'package', 'classes of the same package'],
        ] } },
        { p: 'Properties in braces: `{readOnly}`, `{ordered}`, `{unique}`, `{id}` on attributes, `{query}` on operations (does not change the object).' },
      ] },
      { title: 'Relationships at a glance', blocks: [
        { p: DECORATION_AT_TARGET },
        { table: { head: ['Relationship', 'Drawn as', 'Read as', 'Drag from → to'], rows: [
          ['Association', 'solid line', '"knows / is linked to"', 'either way'],
          ['Aggregation', 'line with hollow ◇', '"has" (shared part)', 'part → whole'],
          ['Composition', 'line with filled ◆', '"consists of" – the part lives and dies with the whole', 'part → whole'],
          ['Generalization', 'solid line, hollow △', '"is a" (inheritance)', 'subclass → superclass'],
          ['Interface realization', 'dashed line, hollow △', '"implements"', 'class → interface'],
          ['Dependency / usage', 'dashed arrow', '"uses / depends on"', 'client → supplier'],
        ] } },
        { p: '**Multiplicities** at the ends say how many objects take part: `1`, `0..1`, `*` (any number), `1..*` (at least one), `2..4`. They are written at the end that is counted: "a customer places `*` orders, an order is placed by `1` customer".' },
        { p: '**Role names** name the end (e.g. `billing`, `delivery`); **navigability** (arrow / ×) says which side knows the other – it decides which class gets the reference in generated code.' },
      ] },
      { title: 'Step by step', blocks: [
        { steps: [
          'Collect the nouns of the problem description – candidates for classes (and attributes).',
          'Add the classes; give each one its attributes (OOA: names only).',
          'Connect them: associations for "knows", composition for "consists of", generalization for "is a". Add multiplicities.',
          'Add operations – the verbs: what can an object do or what is done with it?',
          'For the design (OOD): add types, visibility, parameters and return types; introduce interfaces.',
          'Check the status in the toolbar and fix the reported problems.',
        ] },
      ] },
      { title: 'Common mistakes', blocks: [
        { warn: 'Generalization drawn the wrong way: the triangle points to the **general** class (drag from the subclass to the superclass).' },
        { warn: 'Attribute and association for the same thing: if `Order` is connected to `Customer`, `Order` needs no attribute `customer : Customer` – the association end is that attribute.' },
        { warn: 'Composition with a multiplicity above 1 at the whole: a part can belong to only one whole at a time.' },
        { warn: 'Classes named in the plural (`Customers`): a class describes **one** object.' },
      ] },
    ],
  },
  {
    id: 'package', kind: 'package', title: 'Package diagram', group: 'Structure',
    summary: 'How the model is organised into packages, and the dependencies between them.',
    keywords: 'paket namespace module import access merge layer',
    sections: [
      { title: 'Purpose', blocks: [
        { p: 'Packages group model elements – like folders or namespaces. A package diagram shows the large-scale structure (layers, modules) and which package needs which.' },
        { p: 'Put elements **inside** a package to make them its members; nested packages are allowed. Resize a package by dragging its corner.' },
      ] },
      { title: 'Package dependencies', blocks: [
        { table: { head: ['Stereotype', 'Meaning'], rows: [
          ['«import»', 'the public members of the target become visible in the source without qualification (public import)'],
          ['«access»', 'like import, but private (not passed on)'],
          ['«merge»', 'the content of the target is merged into the source'],
          ['«use»', 'the source needs the target to work'],
        ] } },
        { tip: 'Dependencies between layers should point in one direction only (e.g. ui → domain → persistence). A cycle is a sign of a design problem.' },
      ] },
    ],
  },
  {
    id: 'object', kind: 'object', title: 'Object diagram', group: 'Structure',
    summary: 'A snapshot: concrete objects with their values and the links between them at one moment.',
    keywords: 'objektdiagramm instance snapshot slot link',
    sections: [
      { title: 'Purpose', blocks: [
        { p: 'An object diagram shows an example situation of a class diagram – useful to explain or check a class model with concrete data ("Alice has two orders").' },
      ] },
      { title: 'Notation', blocks: [
        { list: [
          'An object is written `name : Class`, **underlined**. Name or class may be omitted (`: Order`, `alice`).',
          'Slots list the attribute values, one per line: `name = "Alice"`.',
          'A **link** is an instance of an association; it has no multiplicities.',
          'A dependency «instanceOf» can show which class an object belongs to.',
        ] },
        { tip: 'Every link must correspond to an association of the class diagram, and the number of links must respect its multiplicities.' },
      ] },
    ],
  },
  {
    id: 'component', kind: 'component', title: 'Component diagram', group: 'Structure',
    summary: 'The system as replaceable components that provide and require interfaces.',
    keywords: 'komponente interface provided required port artifact manifest',
    sections: [
      { title: 'Purpose', blocks: [
        { p: 'Components are modular parts of a system (services, libraries, subsystems) that are only connected through **interfaces**. The diagram shows what each component offers and needs.' },
      ] },
      { title: 'Notation', blocks: [
        { list: [
          '**Provided interface**: interface realization from the component to the interface ("WebShop implements IOrders").',
          '**Required interface**: usage dependency «use» from the component to the interface.',
          '**Port**: an interaction point on the border of a component.',
          '**Artifact**: a physical file (`orders.jar`); a dependency «manifest» says which component it contains.',
          'Components can be nested by placing one inside another (e.g. a «subsystem»).',
        ] },
      ] },
    ],
  },
  {
    id: 'deployment', kind: 'deployment', title: 'Deployment diagram', group: 'Structure',
    summary: 'Hardware and runtime environments (nodes), and which artifacts run where.',
    keywords: 'verteilungsdiagramm node device execution environment artifact server',
    sections: [
      { title: 'Purpose', blocks: [
        { p: 'Shows the physical architecture: servers, devices and runtime environments, how they communicate, and which files (artifacts) are deployed on them.' },
      ] },
      { title: 'Notation', blocks: [
        { list: [
          '**Node** (3D box) with a stereotype: «device» for hardware, «executionEnvironment» for software such as an application server or a database server.',
          'Nodes can be nested: an execution environment inside a device.',
          '**Artifact** inside a node, or connected with a «deploy» dependency (artifact → node).',
          '**Communication path** between nodes; write the protocol as its name (`HTTPS`, `TCP/IP`).',
        ] },
      ] },
    ],
  },
  {
    id: 'compositeStructure', kind: 'compositeStructure', title: 'Composite structure diagram', group: 'Structure',
    summary: 'The inside of a class: its parts, ports and how they are connected.',
    keywords: 'kompositionsstrukturdiagramm part port connector collaboration',
    sections: [
      { title: 'Purpose', blocks: [
        { p: 'Where a class diagram says *that* a `Car` has an `Engine` and four `Wheel`s, a composite structure diagram shows *how* they work together inside one car.' },
      ] },
      { title: 'Notation', blocks: [
        { list: [
          '**Part**: `name : Type [multiplicity]`, e.g. `w : Wheel [4]` – a role inside the structured class.',
          '**Port**: small square on the border; the point through which the class interacts with its environment.',
          '**Connector**: a link between parts or ports at run time.',
          '**Collaboration** (dashed ellipse): roles that work together to fulfil a task.',
        ] },
      ] },
    ],
  },
  {
    id: 'profile', kind: 'profile', title: 'Profile diagram', group: 'Structure',
    summary: 'Extends UML for a domain: stereotypes that extend metaclasses, with tag definitions.',
    keywords: 'profil stereotype metaclass extension tagged value',
    sections: [
      { title: 'Purpose', blocks: [
        { p: 'A profile adapts UML to a platform or domain – e.g. «Entity» and «Id» for a persistence framework. Stereotypes can then be used on the elements of other diagrams.' },
      ] },
      { title: 'Notation', blocks: [
        { list: [
          '**Metaclass**: the UML element type that is extended, e.g. `Class` or `Property`.',
          '**Stereotype**: a new kind of element; its tag definitions (`table : String`) are listed in the body.',
          '**Extension**: line with a **filled** triangle from the stereotype to the metaclass.',
          'Stereotypes can specialise each other with generalizations.',
        ] },
      ] },
    ],
  },

  // ======================================================================== Behavior
  {
    id: 'useCase', kind: 'useCase', title: 'Use case diagram', group: 'Behavior',
    summary: 'What a system does for whom: actors, use cases and the system boundary.',
    keywords: 'anwendungsfalldiagramm actor include extend requirements boundary',
    sections: [
      { title: 'Purpose', blocks: [
        { p: 'A use case diagram describes the requirements from the outside: who (actor) uses the system for what goal (use case). It does not show how or in which order – use an [[activity]] or [[sequence]] diagram for that.' },
      ] },
      { title: 'Notation', blocks: [
        { list: [
          '**Actor**: a role played by a person or an external system – outside the system boundary.',
          '**Use case** (ellipse): a goal of an actor, named with a verb phrase ("Place order").',
          '**System boundary**: the rectangle with the system name; use cases lie inside it.',
          '**Association** between actor and use case: the actor takes part.',
        ] },
        { table: { head: ['Relationship', 'Meaning', 'Arrow'], rows: [
          ['«include»', 'the base use case **always** contains the included one ("Place order" includes "Pay")', 'base → included'],
          ['«extend»', 'the extension **optionally** adds behaviour, under a condition ("Apply voucher" extends "Place order")', 'extension → base'],
          ['Generalization', 'a special actor or use case ("Premium customer" is a "Customer")', 'special → general'],
        ] } },
      ] },
      { title: 'Common mistakes', blocks: [
        { warn: 'Use cases as single steps ("Click button", "Enter password"): a use case is a complete goal of value for the actor.' },
        { warn: '«include» and «extend» arrows mixed up: include points to the part that is always used, extend points to the base use case.' },
        { warn: 'Using the diagram to show an order of steps – there is no sequence in a use case diagram.' },
      ] },
    ],
  },
  {
    id: 'activity', kind: 'activity', title: 'Activity diagram', group: 'Behavior',
    summary: 'A flow of actions with decisions, parallelism and responsibilities (swimlanes).',
    keywords: 'aktivitätsdiagramm action decision merge fork join swimlane partition token flow',
    sections: [
      { title: 'Purpose', blocks: [
        { p: 'Activity diagrams model processes: business workflows, the steps of a use case, or an algorithm. The flow is thought of as **tokens** travelling along the edges.' },
      ] },
      { title: 'Notation', blocks: [
        { list: [
          '**Initial node** (filled circle): where the token starts.',
          '**Action** (rounded rectangle): one step, named with a verb ("Ship order").',
          '**Decision / merge** (diamond): one incoming, several outgoing edges with **guards** `[paid]`, `[else]` – or several incoming and one outgoing to merge.',
          '**Fork / join** (bar): splits into parallel flows / waits until all have arrived.',
          '**Activity final** (bullseye) ends the whole activity; **flow final** (⊗) ends only this one flow.',
          '**Object node**, **send signal**, **accept event**: data, signals and events.',
          '**Partitions** (swimlanes) group actions by who performs them.',
        ] },
        { tip: 'The guards after a decision must not overlap and should cover all cases – use `[else]` for the rest.' },
      ] },
      { title: 'Common mistakes', blocks: [
        { warn: 'Using a decision to wait for parallel flows: to join concurrent flows use a **join** bar, a merge would let each token through separately.' },
        { warn: 'Forgetting the guards on the edges leaving a decision.' },
      ] },
    ],
  },
  {
    id: 'stateMachine', kind: 'stateMachine', title: 'State machine diagram', group: 'Behavior',
    summary: 'The states an object goes through during its life, and the events that change them.',
    keywords: 'zustandsdiagramm zustandsautomat state transition trigger guard effect entry exit do history',
    sections: [
      { title: 'Purpose', blocks: [
        { p: 'A state machine describes the behaviour of **one** object (an order, a traffic light, a connection) over its lifetime: in which states it can be and how it reacts to events.' },
      ] },
      { title: 'Notation', blocks: [
        { list: [
          '**State** (rounded rectangle) with internal activities: `entry / …` on entering, `do / …` while in the state, `exit / …` on leaving.',
          '**Transition**: `trigger [guard] / effect` – e.g. `pay [amount = total] / sendInvoice()`. All three parts are optional.',
          '**Initial** pseudostate (filled circle), **final** state (bullseye), **terminate** (×).',
          '**Choice** (diamond) branches on guards; **junction** (small dot) chains transitions; **fork/join** for concurrent regions.',
          '**History** `H` returns to the last active sub-state, `H*` (deep) to the last nested one.',
        ] },
        { tip: 'Name states with adjectives or participles ("Paid", "Waiting"), transitions with the event that causes them.' },
      ] },
      { title: 'Common mistakes', blocks: [
        { warn: 'Actions drawn as states ("Send invoice") – that is an activity diagram. Put actions as `entry`/`effect`.' },
        { warn: 'Two transitions with the same trigger leaving a state without (exclusive) guards: the behaviour is not deterministic.' },
      ] },
    ],
  },

  // ======================================================================== Interaction
  {
    id: 'sequence', kind: 'sequence', title: 'Sequence diagram', group: 'Interaction',
    summary: 'Messages between participants in time order, from top to bottom.',
    keywords: 'sequenzdiagramm lifeline message synchronous asynchronous reply fragment alt opt loop par ref',
    sections: [
      { title: 'Purpose', blocks: [
        { p: 'Shows one scenario: which objects exchange which messages in which order – e.g. the checkout of an order. Ideal to design or explain the collaboration of classes.' },
      ] },
      { title: 'Notation', blocks: [
        { list: [
          '**Lifeline**: head `name : Type` with a dashed line downwards. New lifelines line up to the right.',
          'Messages are ordered **top to bottom**. Change the order with the arrows in the message panel.',
          '**Combined fragment**: a frame around a part of the interaction with an operator and operand guards (one per line in the panel).',
          '**Interaction use** (`ref`): refers to another sequence diagram.',
        ] },
        { table: { head: ['Message', 'Arrow', 'Meaning'], rows: [
          ['Synchronous call', 'solid line, filled head', 'the caller waits for the answer'],
          ['Asynchronous', 'solid line, open head', 'the caller continues at once'],
          ['Reply', 'dashed line, open head', 'the answer to a synchronous call'],
          ['Create', 'dashed, ends at the head', 'creates the target object'],
          ['Delete', 'ends with ×', 'destroys the target object'],
        ] } },
        { table: { head: ['Fragment', 'Meaning'], rows: [
          ['alt', 'alternatives: exactly one operand whose guard is true runs (`[ok]`, `[else]`)'],
          ['opt', 'optional: runs only if the guard is true'],
          ['loop', 'repeats while the guard holds, e.g. `loop [for each item]`'],
          ['par', 'operands run in parallel'],
          ['break', 'runs instead of the rest of the enclosing fragment'],
          ['critical', 'must not be interrupted'],
        ] } },
      ] },
      { title: 'Common mistakes', blocks: [
        { warn: 'A message to an object for which the class (class diagram) has no such operation.' },
        { warn: 'Too much in one diagram: one sequence diagram per scenario; use `ref` for repeated parts.' },
      ] },
    ],
  },
  {
    id: 'communication', kind: 'communication', title: 'Communication diagram', group: 'Interaction',
    summary: 'The same information as a sequence diagram, organised by the links between the participants.',
    keywords: 'kommunikationsdiagramm collaboration numbered messages',
    sections: [
      { title: 'Purpose', blocks: [
        { p: 'Emphasises **who talks to whom**. The order is given by numbers instead of the vertical position – good when the structure matters more than the timing.' },
      ] },
      { title: 'Notation', blocks: [
        { list: [
          'Lifelines are boxes `name : Type`, connected by links.',
          'Messages are written along the link with their sequence number and an arrow for the direction: `1: login(user) →`.',
          'The numbers follow the order of the messages; change it in the message panel.',
        ] },
      ] },
    ],
  },
  {
    id: 'timing', kind: 'timing', title: 'Timing diagram', group: 'Interaction',
    summary: 'How the state of participants changes over time.',
    keywords: 'zeitverlaufsdiagramm timing state timeline',
    sections: [
      { title: 'Purpose', blocks: [
        { p: 'Used where exact timing matters – embedded systems, protocols, signals. Each lifeline shows its state on the vertical axis over time on the horizontal axis.' },
      ] },
      { title: 'How to fill it in', blocks: [
        { list: [
          '**States**: one per line, from top to bottom (`Idle`, `Busy`, `Off`).',
          '**Timeline**: the state and how long it lasts, comma separated: `Idle 120, Busy 160, Idle 200`.',
        ] },
      ] },
    ],
  },
  {
    id: 'interactionOverview', kind: 'interactionOverview', title: 'Interaction overview diagram', group: 'Interaction',
    summary: 'An activity diagram whose steps are whole interactions.',
    keywords: 'interaktionsübersichtsdiagramm ref interaction use control flow',
    sections: [
      { title: 'Purpose', blocks: [
        { p: 'Combines several sequence diagrams into a larger flow: "Authenticate, then – if successful – Place order". The control nodes are those of the [[activity]] diagram.' },
      ] },
      { title: 'Notation', blocks: [
        { list: [
          '**Interaction use** (`ref` frame): refers to another interaction by its name.',
          'Initial node, decision / merge with guards, fork / join and final node as in activity diagrams.',
        ] },
      ] },
    ],
  },

  // ======================================================================== Programming & data
  {
    id: 'flowchart', kind: 'flowchart', title: 'Program flowchart (PAP)', group: 'Programming & data',
    summary: 'Program flow with the symbols of DIN 66001 (Programmablaufplan). Converts to a structogram and to code.',
    keywords: 'programmablaufplan pap din 66001 flussdiagramm flowchart algorithm verzweigung schleife',
    sections: [
      { title: 'Purpose', blocks: [
        { p: 'A flowchart shows an algorithm as symbols connected by flow lines. It is easy to read, but allows any jumps – unlike a [[structogram]], which forces structured programming.' },
      ] },
      { title: 'Symbols (DIN 66001)', blocks: [
        { table: { head: ['Symbol', 'German name', 'Use'], rows: [
          ['Rounded rectangle', 'Grenzstelle', 'Start and end – exactly one start per program'],
          ['Rectangle', 'Operation', 'a processing step: `sum := sum + i`'],
          ['Diamond', 'Verzweigung', 'a condition: `b ≠ 0?` – label the outgoing lines `yes` / `no`'],
          ['Parallelogram', 'Ein-/Ausgabe', '`input a, b` / `output a`'],
          ['Rectangle with double sides', 'Unterprogramm', 'calls a subroutine defined elsewhere'],
          ['Circle', 'Übergangsstelle', 'continues at the connector with the same label (avoids long lines)'],
          ['Loop start / end', 'Schleifenbegrenzung', 'a loop; both parts carry the same name, the condition in the start or the end'],
        ] } },
        { p: 'Write the steps as [[pseudocode]]; then the flowchart can be turned into code.' },
      ] },
      { title: 'Step by step', blocks: [
        { steps: [
          'Place a terminal **Start** (or the program name, e.g. `Start: Euclid`).',
          'Add the steps top to bottom and connect them with flow lines in execution order.',
          'For a decision, connect both outgoing lines and set their label to `yes` / `no` in the line panel.',
          'For a loop, draw the line back to the decision (or use loop start / end).',
          'End every path at a terminal **End**.',
          'Click **Code** to see the program in Java, C#, Python, TypeScript or Rust, or **Convert to structogram**.',
        ] },
        { tip: 'The conversion recognises `while` loops (decision before the body), `do … while` loops (decision after it), loops with exits and nested decisions. Unstructured jumps are reported.' },
      ] },
    ],
  },
  {
    id: 'structogram', kind: 'structogram', title: 'Structogram (Nassi-Shneiderman)', group: 'Programming & data',
    summary: 'Structured program logic as nested blocks (DIN 66261, Struktogramm). Generates code.',
    keywords: 'struktogramm nassi shneiderman din 66261 block if switch loop schleife',
    sections: [
      { title: 'Purpose', blocks: [
        { p: 'A structogram shows an algorithm as nested blocks – every block has exactly one entry and one exit, so it maps directly to the control structures of a programming language. It is the standard notation in German school computer science.' },
      ] },
      { title: 'Block types', blocks: [
        { table: { head: ['Block', 'German name', 'Example text'], rows: [
          ['Statement', 'Anweisung', '`x := x + 1`, `input n`, `output sum`'],
          ['Subroutine call', 'Unterprogrammaufruf', '`sort(list)`'],
          ['If / else', 'Verzweigung', '`x > 0` – the two branches are yes / no'],
          ['Case selection', 'Fallauswahl', '`choice` – one branch per value, the last may be `else`'],
          ['While loop', 'kopfgesteuerte Schleife', '`while i < n`'],
          ['Counting loop', 'Zählschleife', '`for i := 1 to n`'],
          ['Do-while loop', 'fußgesteuerte Schleife', '`until i >= n`'],
          ['Endless loop', 'Endlosschleife', 'left only with an exit block'],
          ['Exit', 'Aussprung', '`exit loop`'],
          ['Parallel', 'Parallelverarbeitung', 'branches run concurrently'],
        ] } },
      ] },
      { title: 'Editing', blocks: [
        { steps: [
          'Add a **Structogram** from the toolbar; its name is the name of the program.',
          'Select it: the **outline** on the right lists all blocks. Insert blocks after the selected one, change their type, move them up and down.',
          'Click a block in the diagram to select it in the outline; double-click to edit its text.',
          'Write the texts as [[pseudocode]] – then **Code** generates a program from it.',
        ] },
        { tip: 'Link a structogram to an operation of a class (class panel → operation → Implementation): the generated class then contains the algorithm as the method body. See [[codegen]].' },
      ] },
    ],
  },
  {
    id: 'er', kind: 'er', title: 'Entity-relationship model', group: 'Programming & data',
    summary: 'Data modelling in Chen notation: entities, relationships, attributes and cardinalities. Generates SQL tables.',
    keywords: 'er modell erm chen entity relationship attribute key cardinality database datenbank sql weak',
    sections: [
      { title: 'Purpose', blocks: [
        { p: 'The ER model describes the data of an application independently of a database: which things (entities) exist, which properties (attributes) they have and how they are related. EasyGraphx turns it into a relational schema and SQL – see [[ersql]].' },
      ] },
      { title: 'Notation (Chen)', blocks: [
        { table: { head: ['Symbol', 'Meaning'], rows: [
          ['Rectangle', '**Entity type**, e.g. `Student`'],
          ['Double rectangle', '**Weak entity**: identified only together with its owner (an `Exam` of a `Course`)'],
          ['Diamond', '**Relationship type**, e.g. `attends`'],
          ['Double diamond', '**Identifying relationship** of a weak entity'],
          ['Ellipse', '**Attribute**; set its SQL type in the panel (`VARCHAR(80)`)'],
          ['Underlined name', '**Key** attribute (dashed underline: partial key of a weak entity)'],
          ['Double ellipse', '**Multivalued** attribute (several phone numbers)'],
          ['Dashed ellipse', '**Derived** attribute (age from the date of birth) – not stored'],
          ['Attribute on an attribute', '**Composite** attribute (address → street, city)'],
        ] } },
      ] },
      { title: 'Cardinalities', blocks: [
        { p: 'Write the cardinality on each line between an entity and a relationship (select the line):' },
        { table: { head: ['Notation', 'Example', 'Meaning'], rows: [
          ['Chen', '`1` and `n`', 'a professor teaches **n** courses, a course is taught by **1** professor'],
          ['Chen', '`n` and `m`', 'students attend many courses, courses have many students'],
          ['(min,max)', '`(0,*)` and `(1,1)`', 'how often **this entity** takes part: a course takes part in exactly one "teaches"'],
        ] } },
        { p: '**Total participation** (double line, *Total* in the panel): every entity must take part, e.g. every course must have a teacher.' },
        { warn: 'Chen and (min,max) read in opposite directions: in Chen the `n` at the course says "many courses"; in (min,max) the `(1,1)` at the course says "each course once". Do not mix both in one model.' },
      ] },
      { title: 'Step by step', blocks: [
        { steps: [
          'Add the entities and mark one key attribute for each (`matrNo`).',
          'Add relationships between them and connect entity → relationship → entity.',
          'Select each line and write its cardinality; tick *Total* where participation is mandatory.',
          'Add the remaining attributes; attributes of a relationship (the `grade` of "attends") attach to the diamond.',
          'Click **SQL** to see the tables.',
        ] },
      ] },
    ],
  },

  // ======================================================================== Features
  {
    id: 'codegen', title: 'Code generation', group: 'Features',
    summary: 'From class diagrams, structograms and flowcharts to Java, C#, Python, TypeScript and Rust.',
    keywords: 'code generieren java c# csharp python typescript rust implementation method body',
    sections: [
      { title: 'What is generated', blocks: [
        { table: { head: ['Diagram', 'Result'], rows: [
          ['[[class|Class diagram]]', 'one file per class (Python and Rust: one file): fields, methods, inheritance, interfaces, enumerations; associations become references or lists'],
          ['[[structogram|Structogram]]', 'a program with one function per structogram'],
          ['[[flowchart|Flowchart]]', 'a program; the flowchart is first converted into structured blocks'],
          ['[[er|ER model]]', 'SQL `CREATE TABLE` statements – see [[ersql]]'],
        ] } },
        { p: 'Click **Code** (or **SQL**) in the toolbar, choose the language and copy the code or download it (several files as `.zip`).' },
      ] },
      { title: 'Methods with a body', blocks: [
        { steps: [
          'Draw the algorithm of an operation as a structogram or flowchart (in its own diagram).',
          'In the class diagram select the class, open the operation and choose the structogram / flowchart under **Implementation**.',
          'The generated method now contains the algorithm. Parameters and attributes are recognised in the pseudo code.',
        ] },
        { tip: 'Without a linked implementation, a method gets a `TODO` stub that returns a default value.' },
      ] },
      { title: 'Types', blocks: [
        { table: { head: ['Model', 'Java', 'C#', 'Python', 'TypeScript', 'Rust'], rows: [
          ['Integer', '`int`', '`int`', '`int`', '`number`', '`i64`'],
          ['Real', '`double`', '`double`', '`float`', '`number`', '`f64`'],
          ['Boolean', '`boolean`', '`bool`', '`bool`', '`boolean`', '`bool`'],
          ['String', '`String`', '`string`', '`str`', '`string`', '`String`'],
          ['Date', '`LocalDate`', '`DateOnly`', '`date`', '`Date`', '`String`'],
          ['`[*]` multiplicity', '`List<T>`', '`List<T>`', '`list[T]`', '`T[]`', '`Vec<T>`'],
        ] } },
      ] },
    ],
  },
  {
    id: 'pseudocode', title: 'Pseudo code', group: 'Features',
    summary: 'How to write the texts in structograms and flowcharts so that they become code.',
    keywords: 'pseudocode eingabe ausgabe zuweisung schleife for while',
    sections: [
      { title: 'Recognised forms', blocks: [
        { table: { head: ['Write', 'Means', 'German also'], rows: [
          ['`x := 5`, `x ← 5`, `x = 5`', 'assignment (new variables are declared)', ''],
          ['`input x`, `read x`', 'read a value', '`Eingabe x`, `lies x`'],
          ['`output a, b`, `print a`', 'print values', '`Ausgabe a`, `gib aus a`'],
          ['`return x`', 'return a result', '`Rückgabe x`'],
          ['`for i := 1 to n`, `for i := 1 to n step 2`', 'counting loop', '`für i von 1 bis n`'],
          ['`for each x in list`, `repeat n times`', 'loops over a list / n times', ''],
          ['`while i < n`', 'pre-test loop', '`solange i < n`'],
          ['`until i >= n`', 'post-test loop (repeat until)', '`bis i >= n`'],
          ['`=` `≠` `<>` `≤` `≥` `and` `or` `not`', 'in conditions', '`und`, `oder`, `nicht`'],
          ['`a mod b`, `a div b`', 'remainder, integer division', ''],
        ] } },
        { p: 'Anything else is copied as it is; plain sentences ("check the stock") become `TODO` comments.' },
      ] },
      { title: 'Example', blocks: [
        { code: 'input n\nsum := 0\nfor i := 1 to n\n    sum := sum + i\noutput sum' },
      ] },
    ],
  },
  {
    id: 'ersql', title: 'ER model to SQL', group: 'Features',
    summary: 'The rules by which an ER model becomes tables.',
    keywords: 'sql tables relational schema foreign key primary key mapping',
    sections: [
      { title: 'Mapping rules', blocks: [
        { table: { head: ['ER model', 'Becomes'], rows: [
          ['Entity', 'a table; key attributes become the `PRIMARY KEY`'],
          ['1:n relationship', 'a foreign key in the table of the **n** side'],
          ['1:1 relationship', 'a `UNIQUE` foreign key'],
          ['n:m relationship', 'its own table with both keys as primary key (plus the attributes of the relationship)'],
          ['Relationship of degree 3 or more', 'its own table'],
          ['Weak entity', 'key = owner key + partial key, `ON DELETE CASCADE`'],
          ['Multivalued attribute', 'its own table (owner key + value)'],
          ['Composite attribute', 'its parts become columns'],
          ['Derived attribute', 'no column (it is computed)'],
          ['Total participation of the entity that holds the foreign key', 'the foreign key is `NOT NULL`'],
        ] } },
        { p: 'Names that are SQL keywords (`Order`, `User`) are quoted. An entity without a key attribute gets a surrogate key `<table>_id`, and a warning tells you.' },
      ] },
    ],
  },
  {
    id: 'validation', title: 'Checks', group: 'Features',
    summary: 'What the live checks look at, and how to read them.',
    keywords: 'validation errors warnings checks well-formed',
    sections: [
      { title: 'Errors and warnings', blocks: [
        { p: '**Errors** break a rule of UML, DIN or the ER model (e.g. a cycle of generalizations, an invalid multiplicity, a flowchart without a start). **Warnings** point to something that is probably not intended (an element without a name, two identical relationships, a type in an OOA model).' },
        { p: 'Click the status in the toolbar to see the list; click a problem to select the element or line.' },
      ] },
      { title: 'Examples of what is checked', blocks: [
        { list: [
          'Class diagrams: cyclic or self generalization, specialisation of `{leaf}` or incompatible kinds, `{abstract}` and `{leaf}` together, duplicate or unnamed members, invalid multiplicities, the whole of a composition with an upper bound above 1, realizations of non-interfaces, association classes.',
          'OOA: interfaces, data types and design relationships; OOD: attributes and parameters without a type.',
          'Activity and state machine: a missing initial node, decisions whose flows have no `[guard]`, the transition leaving an initial state.',
          'Flowcharts: start and end terminals, decisions with fewer than two or unlabeled flow lines, unreachable symbols, loop starts without a matching end.',
          'Structograms: conditions missing in if / loop blocks, case selections with only one case.',
          'ER models: entities without a key, weak entities without an identifying relationship, relationships with fewer than two entities, lines without a cardinality, attributes that belong to nothing.',
          'All diagrams: identical duplicate relationships.',
          'Design (OOD class diagrams): very large classes, inheritance deeper than four levels, classes that depend on each other – see [[smells|code smells]].',
        ] },
      ] },
    ],
  },
  {
    id: 'export', title: 'Saving, import and export', group: 'Features',
    summary: 'JSON projects, StarUML, PNG, SVG and PDF.',
    keywords: 'save open file json png svg pdf staruml mdj print',
    sections: [
      { title: 'Files', blocks: [
        { table: { head: ['Menu', 'Result'], rows: [
          ['File → Save project as JSON (Ctrl+S)', 'the whole project; open it again with File → Open'],
          ['File → Open…', 'EasyGraphx JSON, StarUML `.mdj`, and `config.json` of the old version'],
          ['Export → PNG / SVG', 'an image of the open diagram'],
          ['Export → PDF (this diagram / all diagrams)', 'A4 pages, one diagram per page – for printing and handing in'],
          ['Export → StarUML project', 'all UML diagrams as `.mdj` (flowcharts, structograms and ER models are not part of UML and are skipped)'],
        ] } },
        { tip: 'The project is also saved automatically in this browser. Clearing the browser data deletes it – keep a JSON file of important work.' },
      ] },
    ],
  },
  {
    id: 'patterns', title: 'Overview', group: 'Design patterns',
    summary: 'What design patterns are, and all patterns of the library: the GoF patterns, MVC and Entity Component System.',
    keywords: 'design pattern entwurfsmuster gof observer strategy singleton factory adapter decorator composite mvc ecs entity component system game',
    sections: [
      { title: 'Inserting a pattern', blocks: [
        { steps: [
          'Open a class diagram at the design level (OOD).',
          'Choose *File → Insert design pattern…* or right-click the canvas → *Insert design pattern…*.',
          'Pick a pattern: the preview shows its structure, with its intent and when to use it.',
          'Click **Insert**: the classes and relationships appear (at the right-click position or in the middle of the view), selected so you can move them together.',
          'Rename the participants to your domain, e.g. *Strategy* → *PaymentMethod*, *ConcreteStrategyA* → *CreditCard* – [[search|Find and rename]] renames a class everywhere.',
        ] },
      ] },
      { title: 'What design patterns are', blocks: [
        { p: 'A design pattern is a proven solution to a problem that comes up again and again when designing object-oriented software. It is not finished code but a **structure of classes and their roles** that you adapt to your program. Most of them were collected by the "Gang of Four" (Gamma, Helm, Johnson, Vlissides, 1994).' },
        { list: [
          '**Creational** patterns decide how objects are created.',
          '**Structural** patterns put classes and objects together into larger structures.',
          '**Behavioral** patterns distribute responsibilities and the flow of control between objects.',
          '**Architectural** patterns structure a whole application (Model-View-Controller, Entity Component System).',
        ] },
      ] },
      { title: 'The patterns', blocks: [
        { table: { head: ['Group', 'Pattern', 'Intent'], rows: PATTERNS.map(p => [p.category, `[[pattern-${p.id}|${p.name}]]`, p.intent]) } },
        { tip: 'An AI assistant can insert them, too: the MCP tool `insert_pattern`.' },
      ] },
    ],
  },
  {
    id: 'search', title: 'Find and rename', group: 'Features',
    summary: 'Search all diagrams at once, and rename a class everywhere it is used.',
    keywords: 'search find suchen rename umbenennen refactoring ctrl+f',
    sections: [
      { title: 'Searching', blocks: [
        { p: 'Press **Ctrl+F** (or *File → Find and rename…*) and type. The search covers every diagram: classes, attributes, operations, literals, elements and their types, notes, structogram texts and the names, guards, triggers and roles of relationships.' },
        { p: 'Use ↑ ↓ and **Enter** (or click) to open the diagram and select the element.' },
      ] },
      { title: 'Renaming a class everywhere', blocks: [
        { p: 'Classes in the results have **Rename everywhere**. It renames the class in all class diagrams and every place where it is used as a type: attribute and parameter types, return types (also inside `List<Order>`), lifelines (`s : Server`), objects, parts and ports.' },
        { tip: 'The change can be undone with Ctrl+Z in the diagram that is open; for the others, use the [[history|version history]].' },
      ] },
    ],
  },
  {
    id: 'history', title: 'Version history', group: 'Features',
    summary: 'Save states of the project, compare them with the current one and go back.',
    keywords: 'version history verlauf snapshot compare vergleichen restore wiederherstellen',
    sections: [
      { title: 'Saving versions', blocks: [
        { p: 'Open *File → Version history…*, give the state a name (e.g. *before refactoring*) and click **Save version**. EasyGraphx also saves **automatic** versions every 10 minutes while you work, and before the whole project is replaced (opening a file, a new project, restoring a version, joining a co-work session).' },
        { warn: 'Versions are kept in this browser only. Save the project as a file (Ctrl+S) to keep it elsewhere.' },
      ] },
      { title: 'Comparing', blocks: [
        { p: '**Compare** shows what changed since that version: in the open diagram new elements get a green outline, changed or moved ones a dashed orange one; new and changed relationships are colored the same way. A bar at the top lists removed elements and the other diagrams with changes – click one to open it.' },
      ] },
      { title: 'Going back', blocks: [
        { p: '**Restore** replaces the project with the version. The current state is saved as an automatic version first, so restoring can itself be undone.' },
      ] },
    ],
  },
  {
    id: 'cowork', title: 'Co-working', group: 'Features',
    summary: 'Edit a project together with others, live – directly from browser to browser.',
    keywords: 'collaboration together share webrtc stun live cursor team zusammenarbeiten',
    sections: [
      { title: 'How it works', blocks: [
        { p: 'One person **hosts** the session; the others join. The browsers connect directly (WebRTC data channel – no camera, no microphone, no account). Everybody sees the changes of the others at once and their mouse pointers with name and color.' },
        { p: 'Changes travel per element: two people can edit different classes of the same diagram at the same time without overwriting each other.' },
      ] },
      { title: 'Starting a session', blocks: [
        { steps: [
          'Host: click **Co-work** in the toolbar, enter your name and click **Invite someone**. Send the invite code to your guest (e.g. in a chat).',
          'Guest: click **Co-work → Join a session**, paste the invite code and click **Join**. Send the answer code back to the host.',
          'Host: paste the answer code and click **Connect**. The guest now sees the host\'s project.',
          'For more people: the host clicks **Invite another person** – one invite per guest.',
        ] },
        { warn: 'Joining replaces the project open in the guest\'s browser with the host\'s. Save it first (Ctrl+S) if you need it.' },
        { tip: 'The participant list shows which diagram everybody has open – click it to go there.' },
      ] },
      { title: 'Following and presenting', blocks: [
        { list: [
          '**Follow** next to a participant shows what they see: their diagram, scroll position and zoom. Panning or zooming yourself stops following.',
          '**Present** makes everybody else follow you – for teaching or a review. A bar shows who is presenting; everybody can leave with *Stop*.',
        ] },
      ] },
      { title: 'When the connection fails', blocks: [
        { p: 'Direct connections need the help of a STUN server (Google\'s are used). Some networks block them; then a **TURN server** relays the encrypted data. Enter its address and login under **Network settings** in the co-work panel, on both sides, before starting the session.' },
      ] },
      { title: 'Good to know', blocks: [
        { list: [
          'Google\'s STUN servers help the browsers find each other and see your IP address; the diagrams themselves go directly between the browsers, encrypted (DTLS).',
          'Very strict networks (some company or mobile networks) block direct connections; the panel then reports that the connection failed.',
          'The host relays everything: when the host leaves, the session ends. Every guest keeps a copy of the project.',
          'Undo (Ctrl+Z) works on the diagram as you see it, including changes of the others.',
        ] },
      ] },
    ],
  },
  {
    id: 'mcp', title: 'AI assistants (MCP)', group: 'Features',
    summary: 'Let Claude or another AI assistant create and edit your diagrams.',
    keywords: 'ai ki claude mcp model context protocol assistant live',
    sections: [
      { title: 'What it does', blocks: [
        { p: 'The EasyGraphx MCP server gives an AI assistant tools to read, create and change diagrams, run the checks and generate code. With the **live connection** it works on the project open in this app; you see every change at once and can undo it with Ctrl+Z.' },
        { p: 'Example request to the assistant: *"Model a library as a class diagram with books, members and loans, then add a state machine for a loan."*' },
      ] },
      { title: 'Setting it up', blocks: [
        { steps: [
          'Build the server once in the project folder: `npm run build:mcp`.',
          'Register it in your AI client, e.g. Claude Code: `claude mcp add easygraphx -- node /path/to/EasyGraphx/dist-mcp/easygraphx-mcp.mjs` (the MCP button shows the exact commands).',
          'Click **MCP** in the toolbar and switch on **Live connection**. The dot turns green when the server is found.',
        ] },
        { tip: 'Only the app on this computer can connect (`127.0.0.1`). Without the live connection the server can work on a project file (`--file project.json`).' },
      ] },
    ],
  },
];

DOCS.push(...PRINCIPLE_DOCS);

/** One page per design pattern, from the pattern's structure and its explanation. */
const relatedLink = (id: string) => (PATTERNS.some(p => p.id === id) ? `[[pattern-${id}|${PATTERNS.find(p => p.id === id)!.name}]]` : `[[${id}]]`);
for (const pat of PATTERNS) {
  const d = PATTERN_DOCS[pat.id];
  if (!d) continue;
  const participants = pat.elements.filter(e => e.note === undefined);
  DOCS.push({
    id: `pattern-${pat.id}`, title: pat.name, group: 'Design patterns', pattern: pat.id,
    summary: pat.intent,
    keywords: `pattern ${pat.category} ${participants.map(e => e.name).join(' ')}${pat.id === 'ecs' ? ' ecs game engine spiel bevy unity' : ''}`,
    sections: [
      { title: 'Problem', blocks: [{ p: d.problem }] },
      { title: 'Solution', blocks: [
        { p: d.solution },
        { list: participants.map(e => `**${e.name}**${e.kind === 'interface' ? ' «interface»' : e.abstract ? ' {abstract}' : ''} – ${d.roles[e.name] ?? ''}`) },
      ] },
      { title: 'Example', blocks: [{ p: d.example }, { p: `**Use it for:** ${pat.use}` }] },
      { title: 'Advantages and disadvantages', blocks: [{ p: '**Advantages**' }, { list: d.pros }, { p: '**Disadvantages**' }, { list: d.cons }] },
      ...(d.related?.length ? [{ title: 'Related', blocks: [{ p: d.related.map(relatedLink).join(' · ') }] }] : []),
    ],
  });
}

export const docPage = (id: string): DocPage | undefined => DOCS.find(d => d.id === id);
export const docForKind = (kind: DiagramKind): DocPage | undefined => DOCS.find(d => d.kind === kind);
