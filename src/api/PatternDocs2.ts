/** Explanations of the remaining GoF patterns (see PatternDocs.ts for the format). */
import type { PatternDoc } from './PatternDocs';

export const GOF_DOCS: Record<string, PatternDoc> = {
  prototype: {
    problem: 'An object has to be copied, but its class is unknown to the copying code (only an interface is known), or building it from scratch is expensive – it was loaded from a file or configured step by step.',
    solution: 'Every copyable class implements a `clone()` method that returns a copy of itself. Code that needs a new object asks an existing one, the **prototype**, to clone itself and then changes what differs.',
    roles: {
      Client: 'Creates new objects by cloning a prototype.',
      Prototype: 'Interface with `clone()`.',
      ConcretePrototype1: 'Copies itself, including its fields (also ConcretePrototype2).',
      ConcretePrototype2: 'Another class that can copy itself.',
    },
    example: 'Copy and paste in a drawing program; spawning many enemies from one configured template in a game.',
    pros: ['New objects without knowing their concrete class.', 'Expensive set-up is done once, copies are cheap.'],
    cons: ['Deep copies of objects with references (and cycles) need care.'],
    related: ['abstractFactory', 'factoryMethod', 'memento'],
    code: {
      java: `interface Shape {
    Shape copy();
}

class Circle implements Shape {

    int x, y, radius;

    Circle(int x, int y, int radius) {
        this.x = x;
        this.y = y;
        this.radius = radius;
    }

    // clone
    public Circle copy() {
        return new Circle(x, y, radius);
    }
}

Circle template = new Circle(10, 10, 5);
Circle another = template.copy();
another.x = 50; // change only what differs`,
      python: `import copy


class Circle:
    def __init__(self, x: int, y: int, radius: int) -> None:
        self.x, self.y, self.radius = x, y, radius

    def clone(self) -> "Circle":
        return copy.deepcopy(self)


template = Circle(10, 10, 5)
another = template.clone()
another.x = 50  # change only what differs`,
      typescript: `interface Shape {
  clone(): Shape;
}

class Circle implements Shape {
  constructor(
    public x: number,
    public y: number,
    public radius: number,
  ) {}
  clone(): Circle {
    return new Circle(this.x, this.y, this.radius);
  }
}

const template = new Circle(10, 10, 5);
const another = template.clone();
another.x = 50; // change only what differs`,
    },
  },

  bridge: {
    problem: 'A class varies in two independent dimensions – shapes (circle, square) and the way they are drawn (on screen, as SVG, for print). With inheritance every combination needs its own subclass: `ScreenCircle`, `SvgCircle`, `ScreenSquare`, …',
    solution: 'The two dimensions are separated into two hierarchies. The **abstraction** (the shape) holds a reference to an **implementor** (the renderer) and delegates the low-level work to it. Both can be extended independently: n + m classes instead of n × m.',
    roles: {
      Abstraction: 'The high-level part; holds the implementor and uses it.',
      RefinedAbstraction: 'A variant of the abstraction.',
      Implementor: 'Interface of the low-level operations.',
      ConcreteImplementorA: 'One implementation (ConcreteImplementorB: another).',
      ConcreteImplementorB: 'Another implementation.',
    },
    example: 'Shapes × renderers; remote controls × TV brands; JDBC: the API × the database drivers.',
    pros: ['n + m instead of n × m classes.', 'Implementation can be switched at run time.'],
    cons: ['More indirection; worth it only when both sides really vary.'],
    related: ['adapter', 'strategy', 'abstractFactory'],
    code: {
      java: `// Implementor
interface Renderer {
    void circle(double r);
}

class SvgRenderer implements Renderer {

    public void circle(double r) {
        System.out.println("<circle r='" + r + "'/>");
    }
}

class TextRenderer implements Renderer {

    public void circle(double r) {
        System.out.println("circle of radius " + r);
    }
}

// Abstraction
abstract class Shape {

    protected final Renderer renderer;

    Shape(Renderer r) {
        renderer = r;
    }

    abstract void draw();
}

// RefinedAbstraction
class Circle extends Shape {

    private final double radius;

    Circle(Renderer r, double radius) {
        super(r);
        this.radius = radius;
    }

    void draw() {
        renderer.circle(radius);
    }
}

new Circle(new SvgRenderer(), 5).draw();`,
      python: `class SvgRenderer:  # implementors
    def circle(self, r: float) -> None:
        print(f"<circle r='{r}'/>")


class TextRenderer:
    def circle(self, r: float) -> None:
        print(f"circle of radius {r}")


class Circle:  # abstraction, holds the implementor
    def __init__(self, renderer, radius: float) -> None:
        self.renderer, self.radius = renderer, radius

    def draw(self) -> None:
        self.renderer.circle(self.radius)


Circle(SvgRenderer(), 5).draw()`,
      typescript: `// Implementor
interface Renderer {
  circle(r: number): void;
}
class SvgRenderer implements Renderer {
  circle(r: number) {
    console.log(\`<circle r='\${r}'/>\`);
  }
}

// Abstraction
abstract class Shape {
  constructor(protected renderer: Renderer) {}
  abstract draw(): void;
}
class Circle extends Shape {
  constructor(
    renderer: Renderer,
    private radius: number,
  ) {
    super(renderer);
  }
  draw() {
    this.renderer.circle(this.radius);
  }
}

new Circle(new SvgRenderer(), 5).draw();`,
    },
  },

  flyweight: {
    problem: 'A program needs huge numbers of similar objects – every character of a long text, every tree of a forest in a game. If each one stores all of its data (font, texture, mesh), the memory runs out.',
    solution: 'The data is split: the **intrinsic** state that many objects have in common (the tree type with its texture) lives in a shared **flyweight**; the **extrinsic** state that differs (the position) is kept outside and passed in. A **factory** hands out one flyweight per kind and reuses it.',
    roles: {
      Client: 'Keeps the extrinsic state and passes it to the flyweight.',
      FlyweightFactory: 'Creates flyweights and returns the existing one for a key.',
      Flyweight: 'Interface; operations receive the extrinsic state as a parameter.',
      ConcreteFlyweight: 'Stores only the shared (intrinsic) state.',
    },
    example: 'A forest with a million trees but only three tree types; glyphs in a text editor; Java\'s `Integer.valueOf()` cache.',
    pros: ['Much less memory for large numbers of objects.'],
    cons: ['More complex code: the state is split in two places.', 'Shared objects must be immutable.'],
    related: ['composite', 'singleton', 'objectPool'],
    code: {
      java: `// flyweight: shared, immutable
record TreeType(String name, String texture) {}

class TreeFactory {

    private static final Map<String, TreeType> types = new HashMap<>();

    static TreeType get(String name, String texture) {
        return types.computeIfAbsent(name, n -> new TreeType(n, texture));
    }
}

// extrinsic state + reference
record Tree(int x, int y, TreeType type) {}

List<Tree> forest = new ArrayList<>();
for (int i = 0; i < 1_000_000; i++) forest.add(
    new Tree(i % 1000, i / 1000, TreeFactory.get("oak", "oak.png"))
); // one TreeType for all`,
      python: `from dataclasses import dataclass


@dataclass(frozen=True)
class TreeType:  # flyweight: shared, immutable
    name: str
    texture: str


_types: dict[str, TreeType] = {}


def tree_type(name: str, texture: str) -> TreeType:  # factory
    return _types.setdefault(name, TreeType(name, texture))


forest = [(i % 1000, i // 1000, tree_type("oak", "oak.png")) for i in range(100_000)]
assert len(_types) == 1  # one shared object for all trees`,
      typescript: `// flyweight
type TreeType = Readonly<{ name: string; texture: string }>;

const types = new Map<string, TreeType>();
// factory
function treeType(name: string, texture: string): TreeType {
  let t = types.get(name);
  if (!t) {
    t = { name, texture };
    types.set(name, t);
  }
  return t;
}

const forest = Array.from({ length: 100_000 }, (_, i) => ({
  x: i % 1000,
  y: Math.floor(i / 1000),
  type: treeType('oak', 'oak.png'),
}));`,
    },
  },

  iterator: {
    problem: 'Different collections – an array, a linked list, a tree – should be walked through in the same way, without the client knowing how they are built inside, and several walks should be possible at the same time.',
    solution: 'The collection creates an **iterator** object that knows the current position and offers `hasNext()` and `next()`. Every collection provides its own iterator; the client only uses the iterator interface. Most languages build this into the for-each loop.',
    roles: {
      Aggregate: 'Interface: creates an iterator.',
      Iterator: 'Interface: `hasNext()` and `next()`.',
      ConcreteAggregate: 'A collection; creates its own iterator.',
      ConcreteIterator: 'Remembers the position in its collection.',
    },
    example: 'Java\'s `Iterable` / `Iterator` (for-each), Python\'s `__iter__` / `__next__` and generators, JavaScript\'s `Symbol.iterator`.',
    pros: ['One way to traverse all collections.', 'Several independent traversals at once; the collection stays encapsulated.'],
    cons: ['Changing a collection while iterating over it is a common error.'],
    related: ['composite', 'visitor'],
    code: {
      java: `// ConcreteAggregate
class Countdown implements Iterable<Integer> {

    private final int from;

    Countdown(int from) {
        this.from = from;
    }

    public Iterator<Integer> iterator() {
        // ConcreteIterator
        return new Iterator<>() {
            int current = from;

            public boolean hasNext() {
                return current > 0;
            }

            public Integer next() {
                return current--;
            }
        };
    }
}

for (int n : new Countdown(3)) System.out.println(n); // 3 2 1`,
      python: `class Countdown:  # aggregate
    def __init__(self, start: int) -> None:
        self.start = start

    def __iter__(self):  # creates the iterator (a generator)
        n = self.start
        while n > 0:
            yield n
            n -= 1


for n in Countdown(3):
    print(n)  # 3 2 1`,
      typescript: `// aggregate
class Countdown implements Iterable<number> {
  constructor(private from: number) {}
  // iterator (generator)
  *[Symbol.iterator](): Iterator<number> {
    for (let n = this.from; n > 0; n--) yield n;
  }
}

for (const n of new Countdown(3)) console.log(n); // 3 2 1`,
    },
  },

  chainOfResponsibility: {
    problem: 'A request may be handled by one of several objects – a support ticket by first level, second level or a developer; an HTTP request by authentication, logging, caching, the actual handler. The sender should not have to know which one, and the order should be configurable.',
    solution: 'The handlers form a **chain**: every handler has a reference to the next one. It either handles the request itself or passes it on. The client only sends the request to the first handler.',
    roles: {
      Client: 'Sends the request to the first handler of the chain.',
      Handler: 'Knows the next handler; by default passes the request on.',
      ConcreteHandler1: 'Handles the requests it is responsible for, passes the others on (also ConcreteHandler2).',
      ConcreteHandler2: 'Another link of the chain.',
    },
    example: 'Middleware in web frameworks (Express, ASP.NET), event bubbling in the browser, approval of expenses by amount.',
    pros: ['Sender and receivers are decoupled.', 'Handlers can be added, removed or reordered.'],
    cons: ['A request may fall off the end of the chain unhandled.', 'Harder to debug: who handled it?'],
    related: ['composite', 'command', 'decorator'],
    code: {
      java: `abstract class Approver {

    private Approver next;

    Approver then(Approver next) {
        this.next = next;
        return next;
    }

    void approve(double amount) {
        if (next != null) next.approve(amount);
        else System.out.println("nobody may approve " + amount);
    }
}

class TeamLead extends Approver {

    void approve(double amount) {
        if (amount <= 1000) System.out.println("team lead approves");
        else super.approve(amount);
    }
}

class Director extends Approver {

    void approve(double amount) {
        if (amount <= 10000) System.out.println("director approves");
        else super.approve(amount);
    }
}

Approver chain = new TeamLead();
chain.then(new Director());
chain.approve(5000); // director approves`,
      python: `class Approver:
    def __init__(self, limit: float, name: str, next: "Approver | None" = None) -> None:
        self.limit, self.name, self.next = limit, name, next

    def approve(self, amount: float) -> None:
        if amount <= self.limit:
            print(f"{self.name} approves {amount}")
        elif self.next:
            self.next.approve(amount)  # pass it on
        else:
            print(f"nobody may approve {amount}")


chain = Approver(1000, "team lead", Approver(10000, "director"))
chain.approve(5000)  # director approves 5000`,
      typescript: `type Handler = (amount: number, next: () => void) => void;

const teamLead: Handler = (a, next) =>
  a <= 1000 ? console.log('team lead approves') : next();
const director: Handler = (a, next) =>
  a <= 10000 ? console.log('director approves') : next();

function run(chain: Handler[], amount: number, i = 0): void {
  if (i < chain.length) chain[i](amount, () => run(chain, amount, i + 1));
  else console.log('nobody may approve', amount);
}

run([teamLead, director], 5000); // director approves`,
    },
  },

  mediator: {
    problem: 'Many objects depend on each other: in a dialog, ticking a checkbox enables a text field, a selection changes a list, the OK button is only active when everything is valid. If every element knows the others, a tangle of references grows that nobody can change.',
    solution: 'The objects (the **colleagues**) no longer talk to each other. They only tell a **mediator** what happened; the mediator contains the rules and calls the colleagues it concerns.',
    roles: {
      Colleague: 'Knows only the mediator and notifies it of events.',
      Mediator: 'Interface: receives the notifications.',
      ConcreteColleague1: 'A participant, e.g. a checkbox (also ConcreteColleague2).',
      ConcreteColleague2: 'Another participant, e.g. a text field.',
      ConcreteMediator: 'Knows the colleagues and coordinates them.',
    },
    example: 'The control tower that coordinates aircraft; a dialog that coordinates its fields; a chat room.',
    pros: ['Colleagues are decoupled and reusable.', 'The interaction rules are in one place.'],
    cons: ['The mediator can grow into a large, complicated class.'],
    related: ['observer', 'facade', 'eventBus'],
    code: {
      java: `// Mediator
interface Dialog {
    void changed(Object sender);
}

class CheckBox {

    boolean checked;
    Dialog dialog;

    void toggle() {
        checked = !checked;
        dialog.changed(this);
    }
}

class TextField {

    boolean enabled;
}

// ConcreteMediator
class SignupDialog implements Dialog {

    final CheckBox newsletter = new CheckBox();
    final TextField email = new TextField();

    SignupDialog() {
        newsletter.dialog = this;
    }

    public void changed(Object sender) {
        if (sender == newsletter) email.enabled = newsletter.checked; // the rule lives here
    }
}`,
      python: `class SignupDialog:  # mediator
    def __init__(self) -> None:
        self.newsletter = CheckBox(self)
        self.email = TextField()

    def changed(self, sender) -> None:
        if sender is self.newsletter:  # the rule lives here
            self.email.enabled = self.newsletter.checked


class CheckBox:  # colleague: knows only the mediator
    def __init__(self, dialog) -> None:
        self.dialog, self.checked = dialog, False

    def toggle(self) -> None:
        self.checked = not self.checked
        self.dialog.changed(self)


class TextField:
    enabled = False`,
      typescript: `// Mediator
interface Dialog {
  changed(sender: object): void;
}

class CheckBox {
  checked = false;
  constructor(private dialog: Dialog) {}
  toggle() {
    this.checked = !this.checked;
    this.dialog.changed(this);
  }
}
class TextField {
  enabled = false;
}

// ConcreteMediator
class SignupDialog implements Dialog {
  newsletter = new CheckBox(this);
  email = new TextField();
  changed(sender: object) {
    if (sender === this.newsletter) this.email.enabled = this.newsletter.checked;
  }
}`,
    },
  },

  memento: {
    problem: 'The state of an object should be saved and restored later – for undo or a save game – but its fields are private. Making them public to copy them would break encapsulation.',
    solution: 'The object itself (the **originator**) creates a **memento**: a small, immutable object with a copy of its state that only the originator can read. A **caretaker** keeps the mementos (e.g. a history stack) without looking inside, and hands one back to restore.',
    roles: {
      Originator: 'Creates a memento of its state and restores itself from one.',
      Memento: 'Immutable snapshot of the state; only the originator reads it.',
      Caretaker: 'Keeps the mementos, e.g. for undo; never looks inside.',
    },
    example: 'Undo in an editor, save games, "restore point" of a form.',
    pros: ['Snapshots without breaking encapsulation.', 'The originator stays simple; the history is kept elsewhere.'],
    cons: ['Many or large snapshots cost memory.'],
    related: ['command', 'prototype', 'history'],
    code: {
      java: `// Originator
class Editor {

    private String text = "";

    void type(String s) {
        text += s;
    }

    Snapshot save() {
        return new Snapshot(text);
    }

    void restore(Snapshot s) {
        text = s.text();
    }

    // Memento (immutable)
    record Snapshot(String text) {}
}

Deque<Editor.Snapshot> history = new ArrayDeque<>(); // Caretaker
Editor editor = new Editor();
editor.type("Hello");
history.push(editor.save());
editor.type(" world");
editor.restore(history.pop()); // back to "Hello"`,
      python: `from dataclasses import dataclass


class Editor:  # originator
    @dataclass(frozen=True)
    class Snapshot:  # memento
        text: str

    def __init__(self) -> None:
        self._text = ""

    def type(self, s: str) -> None:
        self._text += s

    def save(self) -> "Editor.Snapshot":
        return Editor.Snapshot(self._text)

    def restore(self, s: "Editor.Snapshot") -> None:
        self._text = s.text


history: list[Editor.Snapshot] = []  # caretaker
editor = Editor()
editor.type("Hello")
history.append(editor.save())
editor.type(" world")
editor.restore(history.pop())  # back to "Hello"`,
      typescript: `// Originator
class Editor {
  private text = '';
  type(s: string) {
    this.text += s;
  }
  // Memento
  save(): Readonly<{ text: string }> {
    return Object.freeze({ text: this.text });
  }
  restore(m: { text: string }) {
    this.text = m.text;
  }
}

// Caretaker
const history: Array<{ text: string }> = [];
const editor = new Editor();
editor.type('Hello');
history.push(editor.save());
editor.type(' world');
editor.restore(history.pop()!); // back to "Hello"`,
    },
  },

  visitor: {
    problem: 'A structure of objects – the nodes of a syntax tree, the shapes of a drawing – stays the same, but new operations keep being added: export as XML, compute the area, print. Adding a method to every class each time spreads the operation over many classes.',
    solution: 'Each operation becomes a **visitor** class with one `visit…` method per element class. The elements only get an `accept(visitor)` method that calls the right `visit` method on it (**double dispatch**). A new operation is a new visitor – the element classes stay unchanged.',
    roles: {
      Element: 'Interface with `accept(visitor)`.',
      ElementA: 'An element; `accept` calls `visitor.visitElementA(this)` (also ElementB).',
      ElementB: 'Another element class.',
      Visitor: 'One `visit` method per element class.',
      ConcreteVisitor: 'One operation over all elements.',
    },
    example: 'Compilers (type checking, code generation over the syntax tree), exporting a document to several formats.',
    pros: ['New operations without changing the element classes.', 'Everything of one operation is in one class.'],
    cons: ['A new element class changes every visitor.', 'Elements may have to expose data the visitors need.'],
    related: ['composite', 'iterator', 'interpreter'],
    code: {
      java: `interface Shape {
    <R> R accept(ShapeVisitor<R> v);
}

interface ShapeVisitor<R> {
    R visitCircle(Circle c);
    R visitSquare(Square s);
}

record Circle(double r) implements Shape {
    public <R> R accept(ShapeVisitor<R> v) {
        return v.visitCircle(this);
    }
}

record Square(double a) implements Shape {
    public <R> R accept(ShapeVisitor<R> v) {
        return v.visitSquare(this);
    }
}

// a new operation, shapes unchanged
class AreaVisitor implements ShapeVisitor<Double> {

    public Double visitCircle(Circle c) {
        return Math.PI * c.r() * c.r();
    }

    public Double visitSquare(Square s) {
        return s.a() * s.a();
    }
}

double total = List.of(new Circle(1), new Square(2))
    .stream()
    .mapToDouble(s -> s.accept(new AreaVisitor()))
    .sum();`,
      python: `import math


class Circle:
    def __init__(self, r: float) -> None:
        self.r = r

    def accept(self, v):
        return v.visit_circle(self)


class Square:
    def __init__(self, a: float) -> None:
        self.a = a

    def accept(self, v):
        return v.visit_square(self)


class AreaVisitor:  # a new operation, shapes unchanged
    def visit_circle(self, c: Circle) -> float:
        return math.pi * c.r**2

    def visit_square(self, s: Square) -> float:
        return s.a**2


total = sum(s.accept(AreaVisitor()) for s in [Circle(1), Square(2)])`,
      typescript: `interface ShapeVisitor<R> {
  visitCircle(c: Circle): R;
  visitSquare(s: Square): R;
}
interface Shape {
  accept<R>(v: ShapeVisitor<R>): R;
}

class Circle implements Shape {
  constructor(readonly r: number) {}
  accept<R>(v: ShapeVisitor<R>) {
    return v.visitCircle(this);
  }
}
class Square implements Shape {
  constructor(readonly a: number) {}
  accept<R>(v: ShapeVisitor<R>) {
    return v.visitSquare(this);
  }
}

// a new operation
const area: ShapeVisitor<number> = {
  visitCircle: c => Math.PI * c.r ** 2,
  visitSquare: s => s.a ** 2,
};
const total = [new Circle(1), new Square(2)].reduce((sum, s) => sum + s.accept(area), 0);`,
    },
  },

  interpreter: {
    problem: 'A program has to evaluate sentences of a small language – arithmetic expressions, search filters such as `price < 20 and category = book`, rules in a configuration.',
    solution: 'Every rule of the grammar becomes a class. A sentence is represented as a **tree** of these objects (usually built by a parser). Each node implements `interpret(context)`: leaves (numbers, variables) return their value, inner nodes (plus, and, …) interpret their children and combine the results.',
    roles: {
      Context: 'Global information for the evaluation, e.g. the values of variables.',
      Expression: 'Abstract base class with `interpret(context)`.',
      Number: 'A terminal expression (a leaf of the tree).',
      Add: 'A non-terminal expression: combines the results of its operands.',
    },
    example: 'Calculators, SQL WHERE clauses, regular expressions, rule engines; the Composite tree of an expression.',
    pros: ['The grammar is easy to extend: a new rule is a new class.', 'Simple languages are implemented quickly.'],
    cons: ['Large grammars lead to many classes – then a parser generator is the better choice.'],
    related: ['composite', 'visitor'],
    code: {
      java: `interface Expr {
    int eval(Map<String, Integer> ctx);
}

record Num(int value) implements Expr {
    public int eval(Map<String, Integer> ctx) {
        return value;
    }
}

record Var(String name) implements Expr {
    public int eval(Map<String, Integer> ctx) {
        return ctx.get(name);
    }
}

record Add(Expr left, Expr right) implements Expr {
    public int eval(Map<String, Integer> ctx) {
        return left.eval(ctx) + right.eval(ctx);
    }
}

Expr e = new Add(new Num(2), new Var("x")); // 2 + x
int result = e.eval(Map.of("x", 40)); // 42`,
      python: `from dataclasses import dataclass


@dataclass
class Num:
    value: int

    def eval(self, ctx: dict) -> int:
        return self.value


@dataclass
class Var:
    name: str

    def eval(self, ctx: dict) -> int:
        return ctx[self.name]


@dataclass
class Add:
    left: "Num | Var | Add"
    right: "Num | Var | Add"

    def eval(self, ctx: dict) -> int:
        return self.left.eval(ctx) + self.right.eval(ctx)


print(Add(Num(2), Var("x")).eval({"x": 40}))  # 42`,
      typescript: `type Expr = { kind: 'num'; value: number } | { kind: 'var'; name: string } | { kind: 'add'; left: Expr; right: Expr };

function evaluate(e: Expr, ctx: Record<string, number>): number {
  switch (e.kind) {
    case 'num': return e.value;
    case 'var': return ctx[e.name];
    case 'add': return evaluate(e.left, ctx) + evaluate(e.right, ctx);
  }
}

evaluate({ kind: 'add', left: { kind: 'num', value: 2 }, right: { kind: 'var', name: 'x' } }, { x: 40 });   // 42`,
    },
  },
};
