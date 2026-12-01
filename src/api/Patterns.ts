/**
 * Design patterns (GoF and MVC) as ready-made class structures that can be inserted into a class diagram.
 * Elements sit on a grid (col, row); features are written in UML notation.
 */
import { createClassifier, createLiteral, newId, type UMLClassifierKind, type UMLRelationshipKind } from './Uml';
import { parseAttribute, parseOperation } from './Notation';
import { makeEdge, type UMLFlowEdge, type UMLFlowNode } from './Storage';

export type PatternCategory = 'Creational' | 'Structural' | 'Behavioral' | 'Architectural' | 'Game programming';

type PEl = {
  key: string; name: string; col: number; row: number;
  kind?: UMLClassifierKind; abstract?: boolean; stereotype?: string;
  attrs?: string[]; ops?: string[];
  /** A note instead of a class. */
  note?: string;
};
type PRel = {
  s: string; t: string; kind: UMLRelationshipKind;
  name?: string; stereotype?: string;
  /** Role / multiplicity at the target end, navigable towards the target. */
  role?: string; mult?: string; nav?: boolean;
  /** Role / multiplicity at the source end (the parts of an aggregation). */
  srole?: string; smult?: string;
};

export type Pattern = {
  id: string; name: string; category: PatternCategory;
  intent: string;
  /** When to use it. */
  use: string;
  elements: PEl[];
  relationships: PRel[];
};

const I = 'interface' as const;

export const PATTERNS: Pattern[] = [
  {
    id: 'singleton', name: 'Singleton', category: 'Creational',
    intent: 'A class has exactly one instance and a global access point to it.',
    use: 'A single shared resource: configuration, logger, connection pool.',
    elements: [
      { key: 's', name: 'Singleton', col: 0, row: 0, attrs: ['- static instance : Singleton'], ops: ['- Singleton()', '+ static getInstance() : Singleton'] },
      { key: 'n', name: '', col: 1, row: 0, note: 'getInstance() creates the instance\non the first call and then always\nreturns the same one.' },
    ],
    relationships: [{ s: 'n', t: 's', kind: 'anchor' }],
  },
  {
    id: 'factoryMethod', name: 'Factory Method', category: 'Creational',
    intent: 'A method creates objects; subclasses decide which class is instantiated.',
    use: 'A class cannot know in advance which objects it has to create.',
    elements: [
      { key: 'creator', name: 'Creator', col: 0, row: 0, abstract: true, ops: ['+ abstract factoryMethod() : Product', '+ someOperation()'] },
      { key: 'cc', name: 'ConcreteCreator', col: 0, row: 1, ops: ['+ factoryMethod() : Product'] },
      { key: 'product', name: 'Product', col: 1, row: 0, kind: I, ops: ['+ operation()'] },
      { key: 'cp', name: 'ConcreteProduct', col: 1, row: 1, ops: ['+ operation()'] },
    ],
    relationships: [
      { s: 'cc', t: 'creator', kind: 'generalization' },
      { s: 'cp', t: 'product', kind: 'realization' },
      { s: 'creator', t: 'product', kind: 'dependency' },
      { s: 'cc', t: 'cp', kind: 'dependency', stereotype: 'create' },
    ],
  },
  {
    id: 'abstractFactory', name: 'Abstract Factory', category: 'Creational',
    intent: 'An interface creates families of related objects without naming their concrete classes.',
    use: 'Exchangeable product families, e.g. widgets for different look-and-feels.',
    elements: [
      { key: 'client', name: 'Client', col: 1, row: 0 },
      { key: 'af', name: 'AbstractFactory', col: 0, row: 1, kind: I, ops: ['+ createProductA() : ProductA', '+ createProductB() : ProductB'] },
      { key: 'f1', name: 'ConcreteFactory1', col: 0, row: 2, ops: ['+ createProductA() : ProductA', '+ createProductB() : ProductB'] },
      { key: 'f2', name: 'ConcreteFactory2', col: 1, row: 2, ops: ['+ createProductA() : ProductA', '+ createProductB() : ProductB'] },
      { key: 'pa', name: 'ProductA', col: 2, row: 1, kind: I },
      { key: 'pb', name: 'ProductB', col: 3, row: 1, kind: I },
      { key: 'a1', name: 'ProductA1', col: 2, row: 2 },
      { key: 'b1', name: 'ProductB1', col: 3, row: 2 },
    ],
    relationships: [
      { s: 'client', t: 'af', kind: 'association', nav: true },
      { s: 'client', t: 'pa', kind: 'usage' },
      { s: 'client', t: 'pb', kind: 'usage' },
      { s: 'f1', t: 'af', kind: 'realization' },
      { s: 'f2', t: 'af', kind: 'realization' },
      { s: 'a1', t: 'pa', kind: 'realization' },
      { s: 'b1', t: 'pb', kind: 'realization' },
      { s: 'f1', t: 'a1', kind: 'dependency', stereotype: 'create' },
      { s: 'f1', t: 'b1', kind: 'dependency', stereotype: 'create' },
    ],
  },
  {
    id: 'builder', name: 'Builder', category: 'Creational',
    intent: 'Builds a complex object step by step; the same steps can create different representations.',
    use: 'Objects with many optional parts, or the same construction process for different results.',
    elements: [
      { key: 'director', name: 'Director', col: 0, row: 0, ops: ['+ construct()'] },
      { key: 'builder', name: 'Builder', col: 1, row: 0, kind: I, ops: ['+ buildPartA()', '+ buildPartB()', '+ getResult() : Product'] },
      { key: 'cb', name: 'ConcreteBuilder', col: 1, row: 1, ops: ['+ buildPartA()', '+ buildPartB()', '+ getResult() : Product'] },
      { key: 'product', name: 'Product', col: 2, row: 1, attrs: ['- parts : String [*]'] },
    ],
    relationships: [
      { s: 'builder', t: 'director', kind: 'aggregation', srole: 'builder', smult: '1' },
      { s: 'cb', t: 'builder', kind: 'realization' },
      { s: 'cb', t: 'product', kind: 'dependency', stereotype: 'create' },
    ],
  },
  {
    id: 'adapter', name: 'Adapter', category: 'Structural',
    intent: 'Converts the interface of a class into the interface a client expects.',
    use: 'Using an existing class (e.g. a library) whose interface does not fit.',
    elements: [
      { key: 'client', name: 'Client', col: 0, row: 0 },
      { key: 'target', name: 'Target', col: 1, row: 0, kind: I, ops: ['+ request()'] },
      { key: 'adapter', name: 'Adapter', col: 1, row: 1, ops: ['+ request()'] },
      { key: 'adaptee', name: 'Adaptee', col: 2, row: 1, ops: ['+ specificRequest()'] },
      { key: 'n', name: '', col: 0, row: 1, note: 'request() calls\nadaptee.specificRequest()' },
    ],
    relationships: [
      { s: 'client', t: 'target', kind: 'association', nav: true },
      { s: 'adapter', t: 'target', kind: 'realization' },
      { s: 'adapter', t: 'adaptee', kind: 'association', nav: true, role: 'adaptee', mult: '1' },
      { s: 'n', t: 'adapter', kind: 'anchor' },
    ],
  },
  {
    id: 'composite', name: 'Composite', category: 'Structural',
    intent: 'Composes objects into trees; single objects and groups are treated alike.',
    use: 'Part-whole hierarchies: file systems, GUI containers, drawings made of shapes.',
    elements: [
      { key: 'client', name: 'Client', col: 0, row: 0 },
      { key: 'component', name: 'Component', col: 1, row: 0, abstract: true, ops: ['+ abstract operation()', '+ add(c : Component)', '+ remove(c : Component)', '+ getChild(i : Integer) : Component'] },
      { key: 'leaf', name: 'Leaf', col: 0, row: 1, ops: ['+ operation()'] },
      { key: 'composite', name: 'Composite', col: 2, row: 1, ops: ['+ operation()', '+ add(c : Component)', '+ remove(c : Component)'] },
    ],
    relationships: [
      { s: 'client', t: 'component', kind: 'association', nav: true },
      { s: 'leaf', t: 'component', kind: 'generalization' },
      { s: 'composite', t: 'component', kind: 'generalization' },
      { s: 'component', t: 'composite', kind: 'aggregation', srole: 'children', smult: '*' },
    ],
  },
  {
    id: 'decorator', name: 'Decorator', category: 'Structural',
    intent: 'Adds responsibilities to an object dynamically by wrapping it.',
    use: 'Combinable extras without a subclass for every combination (streams, UI borders).',
    elements: [
      { key: 'component', name: 'Component', col: 1, row: 0, kind: I, ops: ['+ operation()'] },
      { key: 'cc', name: 'ConcreteComponent', col: 0, row: 1, ops: ['+ operation()'] },
      { key: 'decorator', name: 'Decorator', col: 2, row: 1, abstract: true, ops: ['+ operation()'] },
      { key: 'da', name: 'ConcreteDecoratorA', col: 1, row: 2, ops: ['+ operation()'] },
      { key: 'db', name: 'ConcreteDecoratorB', col: 2, row: 2, ops: ['+ operation()', '- addedBehavior()'] },
    ],
    relationships: [
      { s: 'cc', t: 'component', kind: 'realization' },
      { s: 'decorator', t: 'component', kind: 'realization' },
      { s: 'decorator', t: 'component', kind: 'association', nav: true, role: 'wrappee', mult: '1' },
      { s: 'da', t: 'decorator', kind: 'generalization' },
      { s: 'db', t: 'decorator', kind: 'generalization' },
    ],
  },
  {
    id: 'facade', name: 'Facade', category: 'Structural',
    intent: 'One simple interface to a complex subsystem.',
    use: 'Clients need only a few typical operations of a large subsystem.',
    elements: [
      { key: 'client', name: 'Client', col: 1, row: 0 },
      { key: 'facade', name: 'Facade', col: 1, row: 1, ops: ['+ operation()'] },
      { key: 'a', name: 'SubsystemA', col: 0, row: 2, ops: ['+ stepA()'] },
      { key: 'b', name: 'SubsystemB', col: 1, row: 2, ops: ['+ stepB()'] },
      { key: 'c', name: 'SubsystemC', col: 2, row: 2, ops: ['+ stepC()'] },
    ],
    relationships: [
      { s: 'client', t: 'facade', kind: 'association', nav: true },
      { s: 'facade', t: 'a', kind: 'association', nav: true },
      { s: 'facade', t: 'b', kind: 'association', nav: true },
      { s: 'facade', t: 'c', kind: 'association', nav: true },
    ],
  },
  {
    id: 'proxy', name: 'Proxy', category: 'Structural',
    intent: 'A placeholder controls access to another object.',
    use: 'Lazy loading, access control, caching, remote objects.',
    elements: [
      { key: 'client', name: 'Client', col: 0, row: 0 },
      { key: 'subject', name: 'Subject', col: 1, row: 0, kind: I, ops: ['+ request()'] },
      { key: 'real', name: 'RealSubject', col: 0, row: 1, ops: ['+ request()'] },
      { key: 'proxy', name: 'Proxy', col: 2, row: 1, ops: ['+ request()'] },
    ],
    relationships: [
      { s: 'client', t: 'subject', kind: 'association', nav: true },
      { s: 'real', t: 'subject', kind: 'realization' },
      { s: 'proxy', t: 'subject', kind: 'realization' },
      { s: 'proxy', t: 'real', kind: 'association', nav: true, role: 'realSubject', mult: '1' },
    ],
  },
  {
    id: 'observer', name: 'Observer', category: 'Behavioral',
    intent: 'When one object changes, all dependent objects are notified automatically.',
    use: 'Views that show a model, event listeners, publish / subscribe.',
    elements: [
      { key: 'subject', name: 'Subject', col: 0, row: 0, ops: ['+ attach(o : Observer)', '+ detach(o : Observer)', '+ notify()'] },
      { key: 'observer', name: 'Observer', col: 1, row: 0, kind: I, ops: ['+ update()'] },
      { key: 'cs', name: 'ConcreteSubject', col: 0, row: 1, attrs: ['- state : String'], ops: ['+ getState() : String'] },
      { key: 'co', name: 'ConcreteObserver', col: 1, row: 1, attrs: ['- observerState : String'], ops: ['+ update()'] },
    ],
    relationships: [
      { s: 'subject', t: 'observer', kind: 'association', nav: true, role: 'observers', mult: '*' },
      { s: 'cs', t: 'subject', kind: 'generalization' },
      { s: 'co', t: 'observer', kind: 'realization' },
      { s: 'co', t: 'cs', kind: 'association', nav: true, role: 'subject', mult: '1' },
    ],
  },
  {
    id: 'strategy', name: 'Strategy', category: 'Behavioral',
    intent: 'A family of interchangeable algorithms; the client picks one at run time.',
    use: 'Several ways to do the same thing: sorting, pricing, routing.',
    elements: [
      { key: 'context', name: 'Context', col: 0, row: 0, ops: ['+ setStrategy(s : Strategy)', '+ execute()'] },
      { key: 'strategy', name: 'Strategy', col: 1, row: 0, kind: I, ops: ['+ algorithm()'] },
      { key: 'a', name: 'ConcreteStrategyA', col: 0, row: 1, ops: ['+ algorithm()'] },
      { key: 'b', name: 'ConcreteStrategyB', col: 1, row: 1, ops: ['+ algorithm()'] },
    ],
    relationships: [
      { s: 'strategy', t: 'context', kind: 'aggregation', srole: 'strategy', smult: '1' },
      { s: 'a', t: 'strategy', kind: 'realization' },
      { s: 'b', t: 'strategy', kind: 'realization' },
    ],
  },
  {
    id: 'state', name: 'State', category: 'Behavioral',
    intent: 'An object changes its behaviour when its state changes; each state is a class.',
    use: 'Behaviour that depends on many states (instead of large switch statements).',
    elements: [
      { key: 'context', name: 'Context', col: 0, row: 0, ops: ['+ request()', '+ setState(s : State)'] },
      { key: 'state', name: 'State', col: 1, row: 0, kind: I, ops: ['+ handle(c : Context)'] },
      { key: 'a', name: 'ConcreteStateA', col: 0, row: 1, ops: ['+ handle(c : Context)'] },
      { key: 'b', name: 'ConcreteStateB', col: 1, row: 1, ops: ['+ handle(c : Context)'] },
    ],
    relationships: [
      { s: 'state', t: 'context', kind: 'aggregation', srole: 'state', smult: '1' },
      { s: 'a', t: 'state', kind: 'realization' },
      { s: 'b', t: 'state', kind: 'realization' },
    ],
  },
  {
    id: 'command', name: 'Command', category: 'Behavioral',
    intent: 'A request becomes an object, so it can be queued, logged or undone.',
    use: 'Undo / redo, menus and buttons, job queues.',
    elements: [
      { key: 'invoker', name: 'Invoker', col: 0, row: 0, ops: ['+ setCommand(c : Command)', '+ run()'] },
      { key: 'command', name: 'Command', col: 1, row: 0, kind: I, ops: ['+ execute()', '+ undo()'] },
      { key: 'cc', name: 'ConcreteCommand', col: 1, row: 1, ops: ['+ execute()', '+ undo()'] },
      { key: 'receiver', name: 'Receiver', col: 2, row: 1, ops: ['+ action()'] },
      { key: 'client', name: 'Client', col: 2, row: 0 },
    ],
    relationships: [
      { s: 'command', t: 'invoker', kind: 'aggregation', srole: 'command', smult: '1' },
      { s: 'cc', t: 'command', kind: 'realization' },
      { s: 'cc', t: 'receiver', kind: 'association', nav: true, role: 'receiver', mult: '1' },
      { s: 'client', t: 'cc', kind: 'dependency', stereotype: 'create' },
      { s: 'client', t: 'receiver', kind: 'dependency' },
    ],
  },
  {
    id: 'templateMethod', name: 'Template Method', category: 'Behavioral',
    intent: 'A method defines the skeleton of an algorithm; subclasses fill in single steps.',
    use: 'Several algorithms share the same structure and differ in details.',
    elements: [
      { key: 'abs', name: 'AbstractClass', col: 0, row: 0, abstract: true, ops: ['+ templateMethod()', '# abstract primitiveOperation1()', '# abstract primitiveOperation2()'] },
      { key: 'cc', name: 'ConcreteClass', col: 0, row: 1, ops: ['# primitiveOperation1()', '# primitiveOperation2()'] },
      { key: 'n', name: '', col: 1, row: 0, note: 'templateMethod() calls\nprimitiveOperation1() and\nprimitiveOperation2() in a fixed order' },
    ],
    relationships: [
      { s: 'cc', t: 'abs', kind: 'generalization' },
      { s: 'n', t: 'abs', kind: 'anchor' },
    ],
  },
  {
    id: 'mvc', name: 'Model-View-Controller', category: 'Architectural',
    intent: 'Separates data (model), presentation (view) and input handling (controller).',
    use: 'User interfaces: several views of the same data, testable logic.',
    elements: [
      { key: 'model', name: 'Model', col: 1, row: 0, attrs: ['- data : String'], ops: ['+ getData() : String', '+ setData(d : String)', '+ attach(v : View)'] },
      { key: 'view', name: 'View', col: 0, row: 1, ops: ['+ render()', '+ update()'] },
      { key: 'controller', name: 'Controller', col: 2, row: 1, ops: ['+ handleInput(e : String)'] },
    ],
    relationships: [
      { s: 'view', t: 'model', kind: 'association', nav: true, name: 'shows' },
      { s: 'controller', t: 'model', kind: 'association', nav: true, name: 'changes' },
      { s: 'controller', t: 'view', kind: 'association', nav: true, name: 'selects' },
      { s: 'model', t: 'view', kind: 'dependency', stereotype: 'notify' },
    ],
  },
  {
    id: 'ecs', name: 'Entity Component System', category: 'Game programming',
    intent: 'Game objects are bare ids (entities) that get data (components); systems hold all the logic and run over every entity with the right components.',
    use: 'Games and simulations with many objects whose abilities are combined freely and change at run time.',
    elements: [
      { key: 'world', name: 'World', col: 1, row: 0, ops: ['+ createEntity() : Entity', '+ addComponent(e : Entity, c : Component)', '+ query(types : String [*]) : Entity [*]', '+ update(dt : Real)'] },
      { key: 'entity', name: 'Entity', col: 0, row: 1, kind: 'dataType', attrs: ['+ id : Integer {readOnly}'] },
      { key: 'component', name: 'Component', col: 1, row: 1, kind: 'interface' },
      { key: 'system', name: 'System', col: 2, row: 1, kind: 'interface', ops: ['+ update(world : World, dt : Real)'] },
      { key: 'position', name: 'Position', col: 0, row: 2, attrs: ['+ x : Real', '+ y : Real'] },
      { key: 'velocity', name: 'Velocity', col: 1, row: 2, attrs: ['+ dx : Real', '+ dy : Real'] },
      { key: 'movement', name: 'MovementSystem', col: 2, row: 2, ops: ['+ update(world : World, dt : Real)'] },
    ],
    relationships: [
      { s: 'entity', t: 'world', kind: 'composition', srole: 'entities', smult: '*' },
      { s: 'system', t: 'world', kind: 'composition', srole: 'systems', smult: '*' },
      { s: 'entity', t: 'component', kind: 'association', nav: true, role: 'components', mult: '*' },
      { s: 'position', t: 'component', kind: 'realization' },
      { s: 'velocity', t: 'component', kind: 'realization' },
      { s: 'movement', t: 'system', kind: 'realization' },
      { s: 'movement', t: 'velocity', kind: 'usage' },
    ],
  },

  // ------------------------------------------------------------------ more creational
  {
    id: 'prototype', name: 'Prototype', category: 'Creational',
    intent: 'New objects are created by copying (cloning) an existing object, the prototype.',
    use: 'Objects that are expensive to build or configured at run time; many similar objects that differ in little.',
    elements: [
      { key: 'client', name: 'Client', col: 0, row: 0, ops: ['+ operation()'] },
      { key: 'proto', name: 'Prototype', col: 1, row: 0, kind: I, ops: ['+ clone() : Prototype'] },
      { key: 'p1', name: 'ConcretePrototype1', col: 0, row: 1, attrs: ['- field : String'], ops: ['+ clone() : Prototype'] },
      { key: 'p2', name: 'ConcretePrototype2', col: 2, row: 1, ops: ['+ clone() : Prototype'] },
    ],
    relationships: [
      { s: 'client', t: 'proto', kind: 'association', nav: true, role: 'prototype', mult: '1' },
      { s: 'p1', t: 'proto', kind: 'realization' },
      { s: 'p2', t: 'proto', kind: 'realization' },
    ],
  },
  // ------------------------------------------------------------------ more structural
  {
    id: 'bridge', name: 'Bridge', category: 'Structural',
    intent: 'Separates an abstraction from its implementation so that both can vary independently.',
    use: 'Two dimensions that would otherwise multiply subclasses: shapes × rendering APIs, devices × remote controls.',
    elements: [
      { key: 'abs', name: 'Abstraction', col: 0, row: 0, ops: ['+ operation()'] },
      { key: 'impl', name: 'Implementor', col: 1, row: 0, kind: I, ops: ['+ operationImpl()'] },
      { key: 'refined', name: 'RefinedAbstraction', col: 0, row: 1, ops: ['+ operation()'] },
      { key: 'a', name: 'ConcreteImplementorA', col: 1, row: 1, ops: ['+ operationImpl()'] },
      { key: 'b', name: 'ConcreteImplementorB', col: 2, row: 1, ops: ['+ operationImpl()'] },
    ],
    relationships: [
      { s: 'impl', t: 'abs', kind: 'aggregation', srole: 'impl', smult: '1' },
      { s: 'refined', t: 'abs', kind: 'generalization' },
      { s: 'a', t: 'impl', kind: 'realization' },
      { s: 'b', t: 'impl', kind: 'realization' },
    ],
  },
  {
    id: 'flyweight', name: 'Flyweight', category: 'Structural',
    intent: 'Many fine-grained objects share their common (intrinsic) state instead of storing it each.',
    use: 'Huge numbers of similar objects: characters of a text, trees or particles in a game.',
    elements: [
      { key: 'client', name: 'Client', col: 0, row: 1 },
      { key: 'factory', name: 'FlyweightFactory', col: 0, row: 0, ops: ['+ getFlyweight(key : String) : Flyweight'] },
      { key: 'fw', name: 'Flyweight', col: 1, row: 0, kind: I, ops: ['+ operation(extrinsicState : String)'] },
      { key: 'cf', name: 'ConcreteFlyweight', col: 1, row: 1, attrs: ['- intrinsicState : String'], ops: ['+ operation(extrinsicState : String)'] },
    ],
    relationships: [
      { s: 'fw', t: 'factory', kind: 'aggregation', srole: 'pool', smult: '*' },
      { s: 'cf', t: 'fw', kind: 'realization' },
      { s: 'client', t: 'factory', kind: 'association', nav: true },
      { s: 'client', t: 'fw', kind: 'usage' },
    ],
  },
  // ------------------------------------------------------------------ more behavioral
  {
    id: 'iterator', name: 'Iterator', category: 'Behavioral',
    intent: 'Walks through the elements of a collection without exposing how it is built.',
    use: 'Lists, trees and other collections that should be traversed the same way (for-each).',
    elements: [
      { key: 'agg', name: 'Aggregate', col: 0, row: 0, kind: I, ops: ['+ createIterator() : Iterator'] },
      { key: 'it', name: 'Iterator', col: 1, row: 0, kind: I, ops: ['+ hasNext() : Boolean', '+ next() : Object'] },
      { key: 'ca', name: 'ConcreteAggregate', col: 0, row: 1, ops: ['+ createIterator() : Iterator'] },
      { key: 'ci', name: 'ConcreteIterator', col: 1, row: 1, attrs: ['- index : Integer'], ops: ['+ hasNext() : Boolean', '+ next() : Object'] },
    ],
    relationships: [
      { s: 'ca', t: 'agg', kind: 'realization' },
      { s: 'ci', t: 'it', kind: 'realization' },
      { s: 'ca', t: 'ci', kind: 'dependency', stereotype: 'create' },
      { s: 'ci', t: 'ca', kind: 'association', nav: true, role: 'collection', mult: '1' },
    ],
  },
  {
    id: 'chainOfResponsibility', name: 'Chain of Responsibility', category: 'Behavioral',
    intent: 'A request is passed along a chain of handlers until one of them handles it.',
    use: 'Several objects may handle a request and the sender should not know which: middleware, event bubbling, approval chains.',
    elements: [
      { key: 'client', name: 'Client', col: 0, row: 0 },
      { key: 'handler', name: 'Handler', col: 1, row: 0, abstract: true, attrs: ['- next : Handler [0..1]'], ops: ['+ setNext(h : Handler)', '+ handle(request : String)'] },
      { key: 'h1', name: 'ConcreteHandler1', col: 0, row: 1, ops: ['+ handle(request : String)'] },
      { key: 'h2', name: 'ConcreteHandler2', col: 2, row: 1, ops: ['+ handle(request : String)'] },
    ],
    relationships: [
      { s: 'client', t: 'handler', kind: 'association', nav: true },
      { s: 'h1', t: 'handler', kind: 'generalization' },
      { s: 'h2', t: 'handler', kind: 'generalization' },
    ],
  },
  {
    id: 'mediator', name: 'Mediator', category: 'Behavioral',
    intent: 'Objects no longer talk to each other directly but through a mediator that coordinates them.',
    use: 'Many objects with many mutual dependencies: the fields of a dialog, aircraft and a control tower, chat rooms.',
    elements: [
      { key: 'colleague', name: 'Colleague', col: 0, row: 0, abstract: true },
      { key: 'mediator', name: 'Mediator', col: 2, row: 0, kind: I, ops: ['+ notify(sender : Colleague, event : String)'] },
      { key: 'c1', name: 'ConcreteColleague1', col: 0, row: 1, ops: ['+ doA()'] },
      { key: 'c2', name: 'ConcreteColleague2', col: 1, row: 1, ops: ['+ doB()'] },
      { key: 'cm', name: 'ConcreteMediator', col: 2, row: 1, ops: ['+ notify(sender : Colleague, event : String)'] },
    ],
    relationships: [
      { s: 'colleague', t: 'mediator', kind: 'association', nav: true, role: 'mediator', mult: '1' },
      { s: 'c1', t: 'colleague', kind: 'generalization' },
      { s: 'c2', t: 'colleague', kind: 'generalization' },
      { s: 'cm', t: 'mediator', kind: 'realization' },
      { s: 'cm', t: 'c2', kind: 'association', nav: true },
    ],
  },
  {
    id: 'memento', name: 'Memento', category: 'Behavioral',
    intent: 'Captures the internal state of an object so that it can be restored later – without breaking encapsulation.',
    use: 'Undo, snapshots, checkpoints in games and editors.',
    elements: [
      { key: 'orig', name: 'Originator', col: 0, row: 0, attrs: ['- state : String'], ops: ['+ save() : Memento', '+ restore(m : Memento)'] },
      { key: 'memento', name: 'Memento', col: 1, row: 1, attrs: ['- state : String {readOnly}'], ops: ['~ getState() : String'] },
      { key: 'caretaker', name: 'Caretaker', col: 2, row: 0, ops: ['+ backup()', '+ undo()'] },
    ],
    relationships: [
      { s: 'orig', t: 'memento', kind: 'dependency', stereotype: 'create' },
      { s: 'memento', t: 'caretaker', kind: 'aggregation', srole: 'history', smult: '*' },
      { s: 'caretaker', t: 'orig', kind: 'association', nav: true, role: 'originator', mult: '1' },
    ],
  },
  {
    id: 'visitor', name: 'Visitor', category: 'Behavioral',
    intent: 'Adds new operations to a structure of objects without changing their classes.',
    use: 'A stable class structure with ever new operations: exporting, printing or analysing an AST or a document.',
    elements: [
      { key: 'element', name: 'Element', col: 0, row: 0, kind: I, ops: ['+ accept(v : Visitor)'] },
      { key: 'visitor', name: 'Visitor', col: 2, row: 0, kind: I, ops: ['+ visitElementA(e : ElementA)', '+ visitElementB(e : ElementB)'] },
      { key: 'a', name: 'ElementA', col: 0, row: 1, ops: ['+ accept(v : Visitor)'] },
      { key: 'b', name: 'ElementB', col: 1, row: 1, ops: ['+ accept(v : Visitor)'] },
      { key: 'cv', name: 'ConcreteVisitor', col: 2, row: 1, ops: ['+ visitElementA(e : ElementA)', '+ visitElementB(e : ElementB)'] },
    ],
    relationships: [
      { s: 'a', t: 'element', kind: 'realization' },
      { s: 'b', t: 'element', kind: 'realization' },
      { s: 'cv', t: 'visitor', kind: 'realization' },
      { s: 'element', t: 'visitor', kind: 'usage' },
    ],
  },
  {
    id: 'interpreter', name: 'Interpreter', category: 'Behavioral',
    intent: 'Represents the sentences of a small language as a tree of expression objects that evaluate themselves.',
    use: 'Simple languages and rules: calculators, search queries, configuration rules.',
    elements: [
      { key: 'ctx', name: 'Context', col: 0, row: 0, attrs: ['- variables : String [*]'] },
      { key: 'expr', name: 'Expression', col: 1, row: 0, abstract: true, ops: ['+ abstract interpret(ctx : Context) : Integer'] },
      { key: 'num', name: 'Number', col: 0, row: 1, attrs: ['- value : Integer'], ops: ['+ interpret(ctx : Context) : Integer'] },
      { key: 'add', name: 'Add', col: 2, row: 1, ops: ['+ interpret(ctx : Context) : Integer'] },
    ],
    relationships: [
      { s: 'num', t: 'expr', kind: 'generalization' },
      { s: 'add', t: 'expr', kind: 'generalization' },
      { s: 'expr', t: 'add', kind: 'aggregation', srole: 'operands', smult: '2' },
      { s: 'expr', t: 'ctx', kind: 'usage' },
    ],
  },
  {
    id: 'nullObject', name: 'Null Object', category: 'Behavioral',
    intent: 'An object that does nothing stands in for "no object", so callers need no null checks.',
    use: 'Optional collaborators: a logger that may be switched off, a missing customer, a neutral strategy.',
    elements: [
      { key: 'client', name: 'Client', col: 0, row: 0, ops: ['+ work()'] },
      { key: 'logger', name: 'Logger', col: 1, row: 0, kind: I, ops: ['+ log(msg : String)'] },
      { key: 'console', name: 'ConsoleLogger', col: 0, row: 1, ops: ['+ log(msg : String)'] },
      { key: 'null', name: 'NullLogger', col: 2, row: 1, ops: ['+ log(msg : String)'] },
      { key: 'n', name: '', col: 2, row: 0, note: 'NullLogger.log() does\nnothing – no null checks\nin the client' },
    ],
    relationships: [
      { s: 'client', t: 'logger', kind: 'association', nav: true, role: 'logger', mult: '1' },
      { s: 'console', t: 'logger', kind: 'realization' },
      { s: 'null', t: 'logger', kind: 'realization' },
      { s: 'n', t: 'null', kind: 'anchor' },
    ],
  },
  {
    id: 'specification', name: 'Specification', category: 'Behavioral',
    intent: 'Business rules become objects that can be combined with and, or and not.',
    use: 'Filters and validation rules that are combined in many ways: "overdue and not paid", search criteria.',
    elements: [
      { key: 'spec', name: 'Specification', col: 1, row: 0, kind: I, ops: ['+ isSatisfiedBy(o : Object) : Boolean', '+ and(other : Specification) : Specification', '+ not() : Specification'] },
      { key: 'concrete', name: 'ConcreteSpecification', col: 0, row: 1, ops: ['+ isSatisfiedBy(o : Object) : Boolean'] },
      { key: 'and', name: 'AndSpecification', col: 1, row: 1, ops: ['+ isSatisfiedBy(o : Object) : Boolean'] },
      { key: 'not', name: 'NotSpecification', col: 2, row: 1, ops: ['+ isSatisfiedBy(o : Object) : Boolean'] },
    ],
    relationships: [
      { s: 'concrete', t: 'spec', kind: 'realization' },
      { s: 'and', t: 'spec', kind: 'realization' },
      { s: 'not', t: 'spec', kind: 'realization' },
      { s: 'spec', t: 'and', kind: 'aggregation', srole: 'parts', smult: '2' },
    ],
  },
  // ------------------------------------------------------------------ more architectural
  {
    id: 'layers', name: 'Layered Architecture', category: 'Architectural',
    intent: 'The application is divided into layers – presentation, business logic, data access – and each layer only uses the one below.',
    use: 'Almost every business application; the basic structure of web and desktop programs.',
    elements: [
      { key: 'ui', name: 'OrderController', col: 0, row: 0, stereotype: 'presentation', ops: ['+ showOrder(id : Integer)'] },
      { key: 'service', name: 'OrderService', col: 0, row: 1, stereotype: 'business logic', ops: ['+ placeOrder(cart : Cart) : Order'] },
      { key: 'repo', name: 'OrderRepository', col: 0, row: 2, kind: I, ops: ['+ findById(id : Integer) : Order', '+ save(o : Order)'] },
      { key: 'sql', name: 'SqlOrderRepository', col: 1, row: 2, stereotype: 'data access', ops: ['+ findById(id : Integer) : Order', '+ save(o : Order)'] },
      { key: 'db', name: 'Database', col: 1, row: 3, ops: ['+ query(sql : String)'] },
    ],
    relationships: [
      { s: 'ui', t: 'service', kind: 'usage' },
      { s: 'service', t: 'repo', kind: 'usage' },
      { s: 'sql', t: 'repo', kind: 'realization' },
      { s: 'sql', t: 'db', kind: 'usage' },
    ],
  },
  {
    id: 'mvvm', name: 'Model-View-ViewModel', category: 'Architectural',
    intent: 'A view model prepares the data and commands for the view; the view binds to it and updates itself.',
    use: 'User interfaces with data binding: WPF, Android Jetpack, Vue, Angular, SwiftUI.',
    elements: [
      { key: 'view', name: 'View', col: 0, row: 0, ops: ['+ bind(vm : ViewModel)'] },
      { key: 'vm', name: 'ViewModel', col: 1, row: 0, attrs: ['+ name : String', '+ canSave : Boolean'], ops: ['+ save()'] },
      { key: 'model', name: 'Model', col: 2, row: 0, attrs: ['- data : String'], ops: ['+ load()', '+ store()'] },
      { key: 'n', name: '', col: 0, row: 1, note: 'data binding: the view updates\nitself when a property of the\nview model changes' },
    ],
    relationships: [
      { s: 'view', t: 'vm', kind: 'association', nav: true, name: 'binds to' },
      { s: 'vm', t: 'model', kind: 'association', nav: true },
      { s: 'vm', t: 'view', kind: 'dependency', stereotype: 'notify' },
      { s: 'n', t: 'view', kind: 'anchor' },
    ],
  },
  {
    id: 'repository', name: 'Repository', category: 'Architectural',
    intent: 'A collection-like interface hides how domain objects are stored and loaded.',
    use: 'Business logic that should not depend on the database; exchanging the storage (SQL, in memory for tests).',
    elements: [
      { key: 'service', name: 'OrderService', col: 0, row: 0, ops: ['+ placeOrder(cart : Cart) : Order'] },
      { key: 'repo', name: 'OrderRepository', col: 1, row: 0, kind: I, ops: ['+ findById(id : Integer) : Order', '+ findAll() : Order [*]', '+ save(o : Order)', '+ delete(o : Order)'] },
      { key: 'order', name: 'Order', col: 0, row: 1, stereotype: 'entity', attrs: ['- id : Integer {id}'] },
      { key: 'sql', name: 'SqlOrderRepository', col: 1, row: 1, ops: ['+ findById(id : Integer) : Order', '+ save(o : Order)'] },
      { key: 'mem', name: 'InMemoryOrderRepository', col: 2, row: 1, attrs: ['- orders : Order [*]'], ops: ['+ findById(id : Integer) : Order', '+ save(o : Order)'] },
    ],
    relationships: [
      { s: 'service', t: 'repo', kind: 'association', nav: true, role: 'orders', mult: '1' },
      { s: 'sql', t: 'repo', kind: 'realization' },
      { s: 'mem', t: 'repo', kind: 'realization' },
      { s: 'repo', t: 'order', kind: 'usage' },
    ],
  },
  {
    id: 'unitOfWork', name: 'Unit of Work', category: 'Architectural',
    intent: 'Collects all changes of a business transaction and writes them to the database together.',
    use: 'Business operations that change several objects and must succeed or fail as a whole (ORMs such as Hibernate, Entity Framework).',
    elements: [
      { key: 'service', name: 'TransferService', col: 0, row: 0, ops: ['+ transfer(from : Account, to : Account, amount : Real)'] },
      { key: 'uow', name: 'UnitOfWork', col: 1, row: 0, ops: ['+ registerNew(e : Object)', '+ registerDirty(e : Object)', '+ registerDeleted(e : Object)', '+ commit()', '+ rollback()'] },
      { key: 'db', name: 'Database', col: 1, row: 1, ops: ['+ begin()', '+ write(e : Object)', '+ commit()'] },
    ],
    relationships: [
      { s: 'service', t: 'uow', kind: 'association', nav: true },
      { s: 'uow', t: 'db', kind: 'usage' },
    ],
  },
  {
    id: 'dependencyInjection', name: 'Dependency Injection', category: 'Architectural',
    intent: 'An object gets the objects it needs from outside (usually through its constructor) instead of creating them itself.',
    use: 'Exchangeable and testable dependencies; frameworks such as Spring, ASP.NET, Angular.',
    elements: [
      { key: 'injector', name: 'Injector', col: 0, row: 0, stereotype: 'container', ops: ['+ resolve(type : String) : Object'] },
      { key: 'client', name: 'Client', col: 1, row: 0, ops: ['+ Client(service : Service)', '+ work()'] },
      { key: 'service', name: 'Service', col: 2, row: 0, kind: I, ops: ['+ execute()'] },
      { key: 'impl', name: 'ServiceImpl', col: 2, row: 1, ops: ['+ execute()'] },
    ],
    relationships: [
      { s: 'client', t: 'service', kind: 'association', nav: true, role: 'service', mult: '1' },
      { s: 'impl', t: 'service', kind: 'realization' },
      { s: 'injector', t: 'client', kind: 'dependency', stereotype: 'create' },
      { s: 'injector', t: 'impl', kind: 'dependency', stereotype: 'create' },
    ],
  },
  {
    id: 'eventBus', name: 'Event Bus', category: 'Architectural',
    intent: 'Publishers send events to a central bus; subscribers register for topics – neither side knows the other.',
    use: 'Loosely coupled modules, plugins, micro-frontends, game events, message brokers (Kafka, RabbitMQ).',
    elements: [
      { key: 'pub', name: 'Publisher', col: 0, row: 0, ops: ['+ placeOrder()'] },
      { key: 'bus', name: 'EventBus', col: 1, row: 0, ops: ['+ subscribe(topic : String, h : Handler)', '+ publish(topic : String, e : Event)'] },
      { key: 'handler', name: 'Handler', col: 2, row: 0, kind: I, ops: ['+ onEvent(e : Event)'] },
      { key: 'event', name: 'Event', col: 0, row: 1, kind: 'dataType', attrs: ['+ topic : String', '+ payload : String'] },
      { key: 'sub', name: 'MailSender', col: 2, row: 1, ops: ['+ onEvent(e : Event)'] },
    ],
    relationships: [
      { s: 'pub', t: 'bus', kind: 'association', nav: true },
      { s: 'handler', t: 'bus', kind: 'aggregation', srole: 'subscribers', smult: '*' },
      { s: 'sub', t: 'handler', kind: 'realization' },
      { s: 'pub', t: 'event', kind: 'dependency', stereotype: 'create' },
    ],
  },
  {
    id: 'serviceLocator', name: 'Service Locator', category: 'Architectural',
    intent: 'A central registry hands out services by name; objects ask it for what they need.',
    use: 'Plugins and game engines that look up services at run time (often replaced by dependency injection today).',
    elements: [
      { key: 'client', name: 'Client', col: 0, row: 0, ops: ['+ work()'] },
      { key: 'locator', name: 'ServiceLocator', col: 1, row: 0, ops: ['+ static register(name : String, s : Service)', '+ static get(name : String) : Service'] },
      { key: 'service', name: 'Service', col: 2, row: 0, kind: I, ops: ['+ execute()'] },
      { key: 'impl', name: 'AudioService', col: 2, row: 1, ops: ['+ execute()'] },
    ],
    relationships: [
      { s: 'client', t: 'locator', kind: 'usage' },
      { s: 'service', t: 'locator', kind: 'aggregation', srole: 'services', smult: '*' },
      { s: 'impl', t: 'service', kind: 'realization' },
      { s: 'client', t: 'service', kind: 'usage' },
    ],
  },
  // ------------------------------------------------------------------ game programming
  {
    id: 'gameLoop', name: 'Game Loop', category: 'Game programming',
    intent: 'A loop runs for the whole game: read input, update the world by the elapsed time, draw – again and again.',
    use: 'Every game and real-time simulation; the update is decoupled from the speed of the machine.',
    elements: [
      { key: 'game', name: 'Game', col: 0, row: 0, attrs: ['- running : Boolean'], ops: ['+ run()', '- processInput()', '- update(dt : Real)', '- render()'] },
      { key: 'clock', name: 'Clock', col: 1, row: 0, ops: ['+ now() : Real'] },
      { key: 'world', name: 'World', col: 0, row: 1, ops: ['+ update(dt : Real)'] },
      { key: 'renderer', name: 'Renderer', col: 1, row: 1, ops: ['+ draw(w : World)'] },
      { key: 'n', name: '', col: 2, row: 0, note: 'run(): while running {\n  processInput()\n  update(elapsed time)\n  render() }' },
    ],
    relationships: [
      { s: 'game', t: 'clock', kind: 'association', nav: true },
      { s: 'game', t: 'world', kind: 'association', nav: true },
      { s: 'game', t: 'renderer', kind: 'association', nav: true },
      { s: 'renderer', t: 'world', kind: 'usage' },
      { s: 'n', t: 'game', kind: 'anchor' },
    ],
  },
  {
    id: 'doubleBuffer', name: 'Double Buffer', category: 'Game programming',
    intent: 'Two buffers: one is shown while the next frame is drawn into the other; then they are swapped.',
    use: 'Drawing without flicker; simulations whose next state must be computed from a complete previous state.',
    elements: [
      { key: 'scene', name: 'Scene', col: 0, row: 0, ops: ['+ draw()', '+ swap()', '+ getCurrent() : FrameBuffer'] },
      { key: 'fb', name: 'FrameBuffer', col: 1, row: 0, attrs: ['- pixels : Integer [*]'], ops: ['+ clear()', '+ setPixel(x : Integer, y : Integer, c : Integer)'] },
      { key: 'screen', name: 'Screen', col: 0, row: 1, ops: ['+ show(fb : FrameBuffer)'] },
    ],
    relationships: [
      { s: 'fb', t: 'scene', kind: 'composition', srole: 'current', smult: '1' },
      { s: 'fb', t: 'scene', kind: 'composition', srole: 'next', smult: '1' },
      { s: 'screen', t: 'scene', kind: 'usage' },
    ],
  },
  {
    id: 'objectPool', name: 'Object Pool', category: 'Game programming',
    intent: 'Objects are taken from a pool of prepared instances and returned after use instead of being created and destroyed.',
    use: 'Objects that are created and discarded very often or are expensive: bullets and particles, database connections, threads.',
    elements: [
      { key: 'client', name: 'Client', col: 0, row: 0 },
      { key: 'pool', name: 'ObjectPool', col: 1, row: 0, attrs: ['- maxSize : Integer'], ops: ['+ acquire() : Reusable', '+ release(r : Reusable)'] },
      { key: 'reusable', name: 'Reusable', col: 1, row: 1, attrs: ['- inUse : Boolean'], ops: ['+ reset()'] },
    ],
    relationships: [
      { s: 'client', t: 'pool', kind: 'association', nav: true },
      { s: 'reusable', t: 'pool', kind: 'composition', srole: 'available', smult: '*' },
      { s: 'client', t: 'reusable', kind: 'usage' },
    ],
  },
];

export const PATTERN_CATEGORIES: PatternCategory[] = ['Creational', 'Structural', 'Behavioral', 'Architectural', 'Game programming'];

export const COL_W = 280;
export const ROW_H = 230;

/** Nodes and edges of a pattern, placed with its top-left corner at `origin`. */
export function instantiatePattern(p: Pattern, origin: { x: number; y: number }): { nodes: UMLFlowNode[]; edges: UMLFlowEdge[] } {
  const ids = new Map<string, string>();
  const nodes: UMLFlowNode[] = p.elements.map(e => {
    const id = newId(e.note ? 'note' : 'class');
    ids.set(e.key, id);
    const position = { x: Math.round(origin.x + e.col * COL_W), y: Math.round(origin.y + e.row * ROW_H) };
    if (e.note !== undefined) return { id, type: 'note', position, data: { __type__: 'note', text: e.note } };
    const kind = e.kind ?? 'class';
    return {
      id, type: 'class', position,
      data: createClassifier(kind, {
        name: e.name,
        isAbstract: e.abstract || undefined,
        stereotypes: e.stereotype,
        attributes: (e.attrs ?? []).map(parseAttribute),
        methods: (e.ops ?? []).map(parseOperation),
        literals: kind === 'enumeration' ? [createLiteral('VALUE')] : [],
      }),
    };
  });
  const edges = p.relationships.map(r => makeEdge(ids.get(r.s)!, ids.get(r.t)!, r.kind, {
    name: r.name, stereotype: r.stereotype,
    source: { role: r.srole, multiplicity: r.smult },
    target: { role: r.role, multiplicity: r.mult, navigability: r.nav ? 'navigable' : undefined },
  }));
  return { nodes, edges };
}
