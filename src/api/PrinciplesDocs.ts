/**
 * Documentation pages on object-oriented design: principles (SOLID, GRASP, coupling and cohesion, …),
 * code smells and anti-patterns, and the way from analysis (OOA) to design (OOD).
 */
import type { DocPage } from './Docs';
import { PRINCIPLE_RUST } from './RustExamples';
import { PRINCIPLE_CSHARP } from './CSharpExamples';

export const PRINCIPLE_DOCS: DocPage[] = [
  {
    id: 'principles', title: 'Overview', group: 'Design principles',
    summary: 'What makes a design good, and the principles that lead there.',
    keywords: 'design principles good design quality maintainability',
    sections: [
      { title: 'What good design means', blocks: [
        { p: 'Software changes all the time. A good object-oriented design makes these changes **easy and safe**: you understand quickly where something belongs, a change stays in one place, and parts can be tested and exchanged on their own. Two measures sum it up: **low coupling** (classes depend little on each other) and **high cohesion** (each class has one clear task).' },
        { p: 'The principles below are rules of thumb for getting there. [[patterns|Design patterns]] are concrete, proven applications of them – Strategy, for example, applies the open/closed and the dependency inversion principle.' },
      ] },
      { title: 'The principles', blocks: [
        { table: { head: ['Topic', 'In one sentence'], rows: [
          ['[[solid|SOLID]]', 'Five principles for classes that are easy to extend and change.'],
          ['[[coupling|Coupling and cohesion]]', 'Few dependencies between classes, one clear task inside each; talk only to your direct friends (Law of Demeter).'],
          ['[[composition|Composition over inheritance]]', 'Combine objects instead of building deep class hierarchies.'],
          ['[[simplicity|DRY, KISS, YAGNI]]', 'No duplicated knowledge, no needless complexity, nothing built "just in case".'],
          ['[[grasp|GRASP]]', 'Nine guidelines for deciding which class gets which responsibility.'],
          ['[[smells|Code smells and anti-patterns]]', 'Warning signs of a poor design, and how to fix them.'],
          ['[[ooa-ood|From analysis to design]]', 'How a domain model (OOA) becomes a design (OOD) and code – with EasyGraphx.'],
        ] } },
        { tip: 'The checks of EasyGraphx warn about some design problems in OOD class diagrams: very large classes, deep inheritance and classes that depend on each other. See [[smells]].' },
      ] },
    ],
  },

  {
    id: 'solid', title: 'SOLID', group: 'Design principles',
    summary: 'Five principles by Robert C. Martin for classes that are easy to understand, extend and change.',
    keywords: 'solid single responsibility open closed liskov substitution interface segregation dependency inversion srp ocp lsp isp dip',
    sections: [
      { title: 'S – Single responsibility principle', blocks: [
        { p: 'A class should have **only one reason to change** – one responsibility. A class that calculates an invoice, formats it as PDF and sends it by e-mail changes when tax rules, the layout or the mail server change. Split it, and each change touches one small class.' },
        { snippet: { caption: 'One class per responsibility', code: {
          java: `// Before: three reasons to change
// class Invoice {
//     double total()        – tax rules
//     byte[] toPdf()        – layout
//     void email(String to) – mail server
// }

// After: one responsibility each
class Invoice {

    double total() {
        return 0;
    }
}

class InvoicePdf {

    byte[] render(Invoice i) {
        return new byte[0];
    }
}

class InvoiceMailer {

    void send(Invoice i, String to) {}
}`,
          python: `# Before: three reasons to change
class Invoice:
    def total(self) -> float: ...  # tax rules
    def to_pdf(self) -> bytes: ...  # layout
    def email(self, to: str) -> None: ...  # mail server


# After: one responsibility each
class Invoice:
    def total(self) -> float: ...


class InvoicePdf:
    def render(self, invoice: Invoice) -> bytes: ...


class InvoiceMailer:
    def send(self, invoice: Invoice, to: str) -> None: ...`,
          typescript: `// Before: three reasons to change
class Invoice {
  // tax rules
  total(): number {
    return 0;
  }
  // layout
  toPdf(): Uint8Array {
    return new Uint8Array();
  }
  // mail server
  email(to: string): void {}
}

// After: one responsibility each
class InvoiceData {
  total(): number {
    return 0;
  }
}
class InvoicePdf {
  render(i: InvoiceData): Uint8Array {
    return new Uint8Array();
  }
}
class InvoiceMailer {
  send(i: InvoiceData, to: string): void {}
}`,
        } } },
      ] },
      { title: 'O – Open/closed principle', blocks: [
        { p: 'Classes should be **open for extension, but closed for modification**: new behaviour is added by new code (a new class), not by editing working code. A `switch` over a type that grows with every new case breaks this; polymorphism – e.g. the [[pattern-strategy|Strategy]] pattern – fixes it.' },
        { snippet: { caption: 'A new shape without changing existing code', code: {
          java: `// Before: every new shape changes this method
double area(Object s) {
    if (s instanceof Circle c) return Math.PI * c.r() * c.r();
    if (s instanceof Square q) return q.a() * q.a();
    throw new IllegalArgumentException();
}

// After: a new shape is a new class – nothing else changes
interface Shape {
    double area();
}

record Circle(double r) implements Shape {
    public double area() {
        return Math.PI * r * r;
    }
}

record Square(double a) implements Shape {
    public double area() {
        return a * a;
    }
}`,
          python: `import math


# After: a new shape is a new class – nothing else changes
class Shape:
    def area(self) -> float:
        raise NotImplementedError


class Circle(Shape):
    def __init__(self, r: float) -> None:
        self.r = r

    def area(self) -> float:
        return math.pi * self.r**2


class Square(Shape):
    def __init__(self, a: float) -> None:
        self.a = a

    def area(self) -> float:
        return self.a**2


total = sum(s.area() for s in [Circle(1), Square(2)])  # no type switch`,
          typescript: `// After: a new shape is a new class – nothing else changes
interface Shape {
  area(): number;
}
class Circle implements Shape {
  constructor(private r: number) {}
  area() {
    return Math.PI * this.r ** 2;
  }
}
class Square implements Shape {
  constructor(private a: number) {}
  area() {
    return this.a ** 2;
  }
}

const total = [new Circle(1), new Square(2)].reduce((s, x) => s + x.area(), 0); // no type switch`,
        } } },
      ] },
      { title: 'L – Liskov substitution principle', blocks: [
        { p: 'Objects of a subclass must be usable **wherever the superclass is expected**, without surprises: a subclass may not demand more (stronger preconditions) or promise less (weaker postconditions). The classic counterexample: a `Square` that inherits from `Rectangle` breaks code that sets width and height independently. If a subclass has to throw "not supported", the inheritance is wrong.' },
        { snippet: { caption: 'Square is not a Rectangle in code', code: {
          java: `class Rectangle {

    protected int w, h;

    void setWidth(int w) {
        this.w = w;
    }

    void setHeight(int h) {
        this.h = h;
    }

    int area() {
        return w * h;
    }
}

// violates LSP
class Square extends Rectangle {

    void setWidth(int w) {
        this.w = this.h = w;
    }

    void setHeight(int h) {
        this.w = this.h = h;
    }
}

Rectangle r = new Square();
r.setWidth(2);
r.setHeight(5);
// expected area 10, a Square gives 25 – code written for Rectangle breaks.
// Better: no inheritance between them, both implement an interface Shape { int area(); }`,
          python: `class Rectangle:
    def __init__(self) -> None:
        self.w = self.h = 0

    def set_width(self, w: int) -> None:
        self.w = w

    def set_height(self, h: int) -> None:
        self.h = h

    def area(self) -> int:
        return self.w * self.h


class Square(Rectangle):  # violates LSP
    def set_width(self, w: int) -> None:
        self.w = self.h = w

    def set_height(self, h: int) -> None:
        self.w = self.h = h


r = Square()
r.set_width(2)
r.set_height(5)
print(r.area())  # 25 instead of 10`,
          typescript: `class Rectangle {
  protected w = 0;
  protected h = 0;
  setWidth(w: number) {
    this.w = w;
  }
  setHeight(h: number) {
    this.h = h;
  }
  area() {
    return this.w * this.h;
  }
}
// violates LSP
class Square extends Rectangle {
  setWidth(w: number) {
    this.w = this.h = w;
  }
  setHeight(h: number) {
    this.w = this.h = h;
  }
}

const r: Rectangle = new Square();
r.setWidth(2);
r.setHeight(5);
r.area(); // 25 instead of 10`,
        } } },
      ] },
      { title: 'I – Interface segregation principle', blocks: [
        { p: 'Clients should not depend on methods they do not use. Instead of one large interface, offer **several small, focused ones**. A `Printer` interface with `print`, `scan` and `fax` forces a simple printer to implement fax with an exception.' },
        { snippet: { caption: 'Small interfaces instead of one fat one', code: {
          java: `// Before: a simple printer has to "implement" fax
interface Machine {
    void print(String doc);
    void scan(String doc);
    void fax(String doc);
}

// After
interface Printer {
    void print(String doc);
}

interface Scanner {
    void scan(String doc);
}

class SimplePrinter implements Printer {

    public void print(String doc) {}
}

class OfficeMachine implements Printer, Scanner {

    public void print(String doc) {}

    public void scan(String doc) {}
}`,
          python: `from typing import Protocol


class Printer(Protocol):
    def print(self, doc: str) -> None: ...


class Scanner(Protocol):
    def scan(self, doc: str) -> None: ...


class SimplePrinter:  # only what it can do
    def print(self, doc: str) -> None: ...


class OfficeMachine:  # satisfies both small interfaces
    def print(self, doc: str) -> None: ...
    def scan(self, doc: str) -> None: ...`,
          typescript: `interface Printer {
  print(doc: string): void;
}
interface Scanner {
  scan(doc: string): void;
}

class SimplePrinter implements Printer {
  print(doc: string) {}
}
class OfficeMachine implements Printer, Scanner {
  print(doc: string) {}
  scan(doc: string) {}
}`,
        } } },
      ] },
      { title: 'D – Dependency inversion principle', blocks: [
        { p: 'High-level classes (the business logic) should not depend on low-level classes (database, e-mail); **both should depend on abstractions**. The business logic defines the interface it needs, the technical class implements it. Together with [[pattern-dependencyInjection|Dependency Injection]] this makes the logic independent and testable.' },
        { snippet: { caption: 'The service depends on an interface, not on MySQL', code: {
          java: `// Before: the business logic is tied to MySQL
// class OrderService { private final MySqlDatabase db = new MySqlDatabase(); }

// After: both depend on the abstraction
// owned by the business logic
interface OrderStore {
    void save(String order);
}

class MySqlOrderStore implements OrderStore {

    public void save(String order) {
        /* SQL */
    }
}

class OrderService {

    private final OrderStore store;

    OrderService(OrderStore store) {
        this.store = store;
    }

    void place(String order) {
        store.save(order);
    }
}`,
          python: `from typing import Protocol


class OrderStore(Protocol):  # owned by the business logic
    def save(self, order: str) -> None: ...


class MySqlOrderStore:  # technical detail
    def save(self, order: str) -> None: ...


class OrderService:
    def __init__(self, store: OrderStore) -> None:
        self.store = store

    def place(self, order: str) -> None:
        self.store.save(order)


OrderService(MySqlOrderStore()).place("A-17")`,
          typescript: `// owned by the business logic
interface OrderStore {
  save(order: string): void;
}
class MySqlOrderStore implements OrderStore {
  save(order: string) {
    /* SQL */
  }
}

class OrderService {
  constructor(private store: OrderStore) {}
  place(order: string) {
    this.store.save(order);
  }
}

new OrderService(new MySqlOrderStore()).place('A-17');`,
        } } },
      ] },
    ],
  },

  {
    id: 'coupling', title: 'Coupling and cohesion', group: 'Design principles',
    summary: 'Few dependencies between classes, one clear task inside each – and the Law of Demeter.',
    keywords: 'coupling cohesion kopplung kohäsion law of demeter tell dont ask encapsulation',
    sections: [
      { title: 'Low coupling', blocks: [
        { p: '**Coupling** is how much classes depend on each other. When class A knows the details of B – its fields, its concrete type, the order of its calls – every change in B can break A. Aim for **few and narrow** dependencies: depend on interfaces, pass in what you need, keep fields private.' },
        { p: 'In a class diagram, coupling is visible as lines: many associations and dependencies on one class, or classes that depend on each other in both directions, are warning signs.' },
      ] },
      { title: 'High cohesion', blocks: [
        { p: '**Cohesion** is how well the parts of a class belong together. In a cohesive class, the methods work on the same fields for one purpose. A class with fields and methods that fall into separate groups ("customer data" and "PDF export") does several jobs – split it ([[solid|single responsibility]]).' },
      ] },
      { title: 'Law of Demeter ("talk only to your friends")', blocks: [
        { p: 'A method should only call methods of: its own object, its parameters, objects it creates, and its fields – not of objects returned by them. `order.getCustomer().getAddress().getCity()` ties the code to the whole chain. Instead, ask the object that has the knowledge (**tell, don\'t ask**): `order.shippingCity()`.' },
        { snippet: { caption: 'Chains of getters vs. telling the object', code: {
          java: `// Before: knows the structure of Order, Customer and Address
String city = order.getCustomer().getAddress().getCity();

// After: Order offers what its callers need
class Order {

    private final Customer customer;

    Order(Customer c) {
        customer = c;
    }

    String shippingCity() {
        return customer.city();
    }
}

class Customer {

    private final Address address;

    Customer(Address a) {
        address = a;
    }

    String city() {
        return address.city();
    }
}

record Address(String city) {}`,
          python: `# Before: knows the structure of Order, Customer and Address
# city = order.customer.address.city


class Address:
    def __init__(self, city: str) -> None:
        self._city = city

    def city(self) -> str:
        return self._city


class Customer:
    def __init__(self, address: Address) -> None:
        self._address = address

    def city(self) -> str:
        return self._address.city()


class Order:
    def __init__(self, customer: Customer) -> None:
        self._customer = customer

    def shipping_city(self) -> str:
        return self._customer.city()  # after`,
          typescript: `// Before: order.customer.address.city

class Order {
  constructor(private customer: Customer) {}
  // after
  shippingCity() {
    return this.customer.city();
  }
}
class Customer {
  constructor(private address: { city: string }) {}
  city() {
    return this.address.city;
  }
}`,
        } } },
      ] },
    ],
  },

  {
    id: 'composition', title: 'Composition over inheritance', group: 'Design principles',
    summary: 'Combine objects instead of building deep class hierarchies.',
    keywords: 'composition inheritance vererbung komposition delegation has-a is-a',
    sections: [
      { title: 'The problem with inheritance', blocks: [
        { p: 'Inheritance is the strongest coupling there is: a subclass depends on the implementation of its superclass ("fragile base class"), the hierarchy is fixed at compile time, and abilities that cut across the hierarchy – a duck that can fly, a robot duck that cannot, a toy that can – lead to duplicated code or deep, artificial trees.' },
      ] },
      { title: 'The alternative', blocks: [
        { p: 'Put the varying behaviour into **separate objects** and let the class **have** one (composition, delegation) instead of **being** one. Behaviour can then be combined freely and even exchanged at run time. [[pattern-strategy|Strategy]], [[pattern-decorator|Decorator]], [[pattern-bridge|Bridge]] and [[pattern-ecs|Entity Component System]] are built on this idea.' },
        { p: 'Use inheritance when there is a true, stable **is-a** relationship and the subclass can stand in for the superclass everywhere ([[solid|Liskov]]).' },
        { snippet: { caption: 'Flying as a component instead of a subclass', code: {
          java: `interface FlyBehavior {
    String fly();
}

class Duck {

    private FlyBehavior flying; // has-a instead of is-a

    Duck(FlyBehavior flying) {
        this.flying = flying;
    }

    String fly() {
        return flying.fly();
    }

    // changes at run time
    void setFlying(FlyBehavior f) {
        flying = f;
    }
}

Duck mallard = new Duck(() -> "flaps its wings");
Duck robot = new Duck(() -> "cannot fly");
robot.setFlying(() -> "flies with a rocket");`,
          python: `class Duck:
    def __init__(self, fly_behavior) -> None:
        self.fly_behavior = fly_behavior  # has-a instead of is-a

    def fly(self) -> str:
        return self.fly_behavior()


mallard = Duck(lambda: "flaps its wings")
robot = Duck(lambda: "cannot fly")
robot.fly_behavior = lambda: "flies with a rocket"  # changes at run time`,
          typescript: `type FlyBehavior = () => string;

class Duck {
  // has-a instead of is-a
  constructor(public flying: FlyBehavior) {}
  fly() {
    return this.flying();
  }
}

const robot = new Duck(() => 'cannot fly');
robot.flying = () => 'flies with a rocket'; // changes at run time`,
        } } },
      ] },
    ],
  },

  {
    id: 'simplicity', title: 'DRY, KISS, YAGNI', group: 'Design principles',
    summary: 'No duplicated knowledge, no needless complexity, nothing built just in case – and separation of concerns.',
    keywords: 'dry kiss yagni separation of concerns duplication simplicity',
    sections: [
      { title: 'DRY – Don\'t repeat yourself', blocks: [
        { p: 'Every piece of knowledge should exist **in one place**. When the VAT rate is written into five methods, a change of the rate has to be found and made five times – and one is always forgotten. Extract it into a constant, a method or a class. DRY is about knowledge, not about lines that happen to look alike.' },
        { snippet: { caption: 'One place for the tax rate', code: {
          java: `// Before: the rule in several places
double gross(double net) {
    return net * 1.19;
}

double tax(double net) {
    return net * 0.19;
}

// After
static final double VAT = 0.19;

double gross(double net) {
    return net * (1 + VAT);
}

double tax(double net) {
    return net * VAT;
}`,
          python: `VAT = 0.19  # one place for the rule


def gross(net: float) -> float:
    return net * (1 + VAT)


def tax(net: float) -> float:
    return net * VAT`,
          typescript: `const VAT = 0.19; // one place for the rule

const gross = (net: number) => net * (1 + VAT);
const tax = (net: number) => net * VAT;`,
        } } },
      ] },
      { title: 'KISS – Keep it simple, stupid', blocks: [
        { p: 'Prefer the **simplest solution that works**. A pattern, an extra layer or a framework is only worth it when it solves a problem you actually have. Simple code has fewer bugs and is understood faster – also by yourself in six months.' },
      ] },
      { title: 'YAGNI – You aren\'t gonna need it', blocks: [
        { p: 'Do not build features, parameters or extension points **for a future that may never come**. They cost time now, make the code harder to understand, and are usually wrong when the future finally arrives. Build what is needed today – a good design makes adding the rest easy later.' },
      ] },
      { title: 'Separation of concerns', blocks: [
        { p: 'Different concerns – user interface, business rules, storage, logging – belong in **different parts** of the program, so that each can be understood and changed on its own. [[pattern-layers|Layered architecture]], [[pattern-mvc|MVC]] and [[pattern-repository|Repository]] apply it at the large scale, the [[solid|single responsibility principle]] at the scale of classes.' },
      ] },
    ],
  },

  {
    id: 'grasp', title: 'GRASP', group: 'Design principles',
    summary: 'General Responsibility Assignment Software Patterns: which class should get which responsibility?',
    keywords: 'grasp information expert creator controller low coupling high cohesion polymorphism pure fabrication indirection protected variations larman',
    sections: [
      { title: 'Assigning responsibilities', blocks: [
        { p: 'Moving from an analysis model to a design means deciding **which class does what**. Craig Larman\'s GRASP gives nine guidelines for this. They are most useful while drawing [[sequence|sequence diagrams]]: every message is a responsibility that some class must take.' },
        { table: { head: ['Principle', 'Rule', 'Example'], rows: [
          ['Information Expert', 'Give a responsibility to the class that has the information needed for it.', '`Order` computes its total – it knows its order lines.'],
          ['Creator', 'B creates A if B contains, aggregates or closely uses A, or has the data to initialise it.', '`Order` creates its `OrderLine`s (composition).'],
          ['Controller', 'A non-UI class receives the system events and coordinates the work.', '`CheckoutController` / `OrderService` handles "place order".'],
          ['Low Coupling', 'Assign responsibilities so that dependencies stay few.', 'The UI does not access the database directly.'],
          ['High Cohesion', 'Keep each class focused on one task.', 'Separate `InvoicePdf` from `Invoice`.'],
          ['Polymorphism', 'Behaviour that varies by type goes into the types (no type switches).', '`Shape.area()` instead of `if (shape is Circle)`.'],
          ['Pure Fabrication', 'Invent a class that is not in the domain when it improves cohesion or coupling.', '`OrderRepository`, `PriceCalculator`.'],
          ['Indirection', 'Put an intermediate object between two others to decouple them.', '[[pattern-adapter|Adapter]], [[pattern-mediator|Mediator]], [[pattern-facade|Facade]].'],
          ['Protected Variations', 'Hide points of likely change behind stable interfaces.', 'A `PaymentGateway` interface in front of every payment provider.'],
        ] } },
      ] },
    ],
  },

  {
    id: 'smells', title: 'Code smells and anti-patterns', group: 'Design principles',
    summary: 'Warning signs of a poor design, and what helps against them.',
    keywords: 'code smell anti-pattern god class spaghetti golden hammer magic number primitive obsession feature envy long parameter list shotgun surgery',
    sections: [
      { title: 'Anti-patterns', blocks: [
        { p: 'An **anti-pattern** is a common solution that looks reasonable but causes more problems than it solves.' },
        { table: { head: ['Anti-pattern', 'Sign', 'Remedy'], rows: [
          ['God class (blob)', 'One class knows and does almost everything; dozens of methods and fields.', 'Split by responsibility ([[solid|SRP]]); [[grasp|Information Expert]].'],
          ['Spaghetti code', 'Tangled control flow without structure; everything calls everything.', 'Clear structure, [[pattern-layers|layers]], small methods.'],
          ['Golden hammer', 'One favourite tool or pattern for every problem.', '[[simplicity|KISS]]; choose by the problem.'],
          ['Singletonitis', 'Singletons everywhere as disguised global variables.', '[[pattern-dependencyInjection|Dependency Injection]].'],
          ['Copy-paste programming', 'The same logic copied to several places.', '[[simplicity|DRY]]: extract a method or class.'],
          ['Lava flow', 'Dead or unclear code nobody dares to remove.', 'Tests, then delete; version control remembers.'],
          ['Speculative generality', 'Abstractions and hooks for needs that never came.', '[[simplicity|YAGNI]].'],
        ] } },
      ] },
      { title: 'Code smells', blocks: [
        { p: 'A **code smell** is a hint – not a proof – that the design could be better.' },
        { table: { head: ['Smell', 'Sign', 'Remedy'], rows: [
          ['Long method / large class', 'Hard to read in one go; many responsibilities.', 'Extract methods and classes.'],
          ['Long parameter list', 'Methods with five or more parameters.', 'Group them in an object ([[pattern-builder|Builder]], parameter object).'],
          ['Magic numbers', '`if (status == 3)`, `price * 1.19`.', 'Named constants, enumerations.'],
          ['Primitive obsession', 'Strings and ints for money, e-mail, dates.', 'Small value types (data types in UML).'],
          ['Feature envy', 'A method uses another class\'s data more than its own.', 'Move it there ([[grasp|Information Expert]]).'],
          ['Shotgun surgery', 'One change needs edits in many classes.', 'Bring the related code together.'],
          ['Switch on type', '`switch (shape.type)` in several places.', 'Polymorphism, [[pattern-strategy|Strategy]], [[pattern-state|State]].'],
          ['Train wreck', '`a.getB().getC().doIt()`', '[[coupling|Law of Demeter]].'],
        ] } },
      ] },
      { title: 'What EasyGraphx checks', blocks: [
        { p: 'In class diagrams at the design level (OOD), the [[validation|checks]] warn about:' },
        { list: [
          '**Very large classes** – more than 20 operations or 15 attributes (possible god class).',
          '**Deep inheritance** – more than four levels of superclasses.',
          '**Mutual dependencies** – two classes that depend on each other through dependencies or usages.',
        ] },
      ] },
    ],
  },

  {
    id: 'ooa-ood', title: 'From analysis to design', group: 'Design principles',
    summary: 'How a domain model (OOA) becomes a design (OOD) and finally code – step by step in EasyGraphx.',
    keywords: 'ooa ood analysis design crc cards nouns verbs domain model process',
    sections: [
      { title: 'Analysis (OOA): understand the domain', blocks: [
        { steps: [
          'Collect the requirements and draw a [[useCase|use case diagram]]: who uses the system for what.',
          'Find the classes: the **nouns** of the requirements are candidates ("customer", "order", "product"); drop duplicates, attributes and things outside the system.',
          'Draw a [[class|class diagram]] at the **OOA** level: classes, attribute names, associations with multiplicities, generalizations. No types, no visibility.',
          'Describe important behaviour: [[activity|activity diagrams]] for processes, [[stateMachine|state machines]] for objects with a life cycle.',
        ] },
        { tip: 'CRC cards (class, responsibilities, collaborators) are a quick way to explore the model in a group before drawing it.' },
      ] },
      { title: 'Design (OOD): decide how it works', blocks: [
        { steps: [
          'Switch the class diagram to **OOD** (or duplicate it, to keep the analysis model).',
          'Distribute the responsibilities: draw [[sequence|sequence diagrams]] for the main scenarios and give every message to a class ([[grasp|GRASP]]). The [[validation|checks]] tell you when a message is not yet an operation.',
          'Add types, visibility, parameters and navigability; introduce interfaces where things vary ([[solid|SOLID]]).',
          'Use [[patterns|design patterns]] for recurring problems – insert them and rename the classes to your domain.',
          'Check the design with the [[smells|design checks]], then [[codegen|generate the code]].',
        ] },
      ] },
    ],
  },
];

// Rust and C# versions of the examples, by caption.
for (const page of PRINCIPLE_DOCS) {
  for (const section of page.sections) {
    for (const b of section.blocks) if ('snippet' in b && PRINCIPLE_RUST[b.snippet.caption]) b.snippet.code.rust = PRINCIPLE_RUST[b.snippet.caption];
    for (const b of section.blocks) if ('snippet' in b && PRINCIPLE_CSHARP[b.snippet.caption]) b.snippet.code.csharp = PRINCIPLE_CSHARP[b.snippet.caption];
  }
}
