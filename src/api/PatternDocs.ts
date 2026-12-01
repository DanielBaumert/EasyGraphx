/**
 * Explanations of the design patterns for the documentation: the problem, the solution with the role of every
 * participant, an everyday example, consequences, and a short implementation.
 */
import type { SnippetLang } from './DocExamples';
import { GOF_DOCS } from './PatternDocs2';
import { MORE_DOCS } from './PatternDocs3';
import { PATTERN_RUST } from './RustExamples';
import { PATTERN_CSHARP } from './CSharpExamples';

export type PatternDoc = {
  problem: string;
  solution: string;
  /** Participant (class name in the pattern) → its role. */
  roles: Record<string, string>;
  example: string;
  pros: string[];
  cons: string[];
  /** Ids of related patterns or doc pages. */
  related?: string[];
  code: Partial<Record<SnippetLang, string>>;
};

export const PATTERN_DOCS: Record<string, PatternDoc> = {
  singleton: {
    problem: 'Some things must exist exactly once in a program – a configuration, a log, a connection pool. If every part of the program could call `new`, there would be several copies; handing one object to every class that needs it is cumbersome.',
    solution: 'The constructor is **private**, so nobody else can create an instance. The class keeps its only instance in a **static attribute**, and the static method `getInstance()` creates it on the first call and returns the same object every time after that.',
    roles: { Singleton: 'Holds the only instance in a static attribute; `getInstance()` is the only way to get it.' },
    example: 'A `Logger` that all parts of a program write to.',
    pros: ['Exactly one instance is guaranteed.', 'It is only created when it is needed for the first time.'],
    cons: ['It is global state in disguise: which classes depend on it is not visible from the outside.', 'Hard to replace in tests.', 'With several threads, creating it needs synchronisation.'],
    code: {
      java: `public final class Logger {

    private static Logger instance;

    // nobody else can call new
    private Logger() {}

    public static synchronized Logger getInstance() {
        if (instance == null) instance = new Logger();
        return instance;
    }

    public void log(String msg) {
        System.out.println(msg);
    }
}

Logger.getInstance().log("started");`,
      python: `class Logger:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def log(self, msg: str) -> None:
        print(msg)


Logger().log("started")  # always the same object`,
      typescript: `class Logger {
  private static instance?: Logger;
  // nobody else can call new
  private constructor() {}

  static getInstance(): Logger {
    return (this.instance ??= new Logger());
  }

  log(msg: string): void {
    console.log(msg);
  }
}

Logger.getInstance().log('started');`,
    },
  },

  factoryMethod: {
    problem: 'A class has to create objects but should not depend on their concrete class. A logistics app, for example, plans deliveries – but whether they go by truck or by ship should be decided elsewhere.',
    solution: 'The creator declares an (abstract) **factory method** that returns the product interface, and its other methods only use that interface. Each **subclass** overrides the factory method and decides which concrete product is created.',
    roles: {
      Creator: 'Declares the factory method and uses the product in its other operations (`someOperation()`).',
      ConcreteCreator: 'Overrides the factory method: decides which product is created.',
      Product: 'Interface of the created objects.',
      ConcreteProduct: 'One implementation of the product.',
    },
    example: '`RoadLogistics` creates a `Truck`, `SeaLogistics` a `Ship`; `planDelivery()` works with any `Transport`.',
    pros: ['The creator does not depend on concrete products.', 'A new product type only needs a new subclass – the existing code stays unchanged (open/closed principle).'],
    cons: ['One creator subclass per product variant.'],
    related: ['abstractFactory', 'templateMethod'],
    code: {
      java: `interface Transport {
    void deliver();
}

class Truck implements Transport {

    public void deliver() {
        System.out.println("by road");
    }
}

class Ship implements Transport {

    public void deliver() {
        System.out.println("by sea");
    }
}

abstract class Logistics {

    abstract Transport createTransport(); // factory method

    void planDelivery() {
        createTransport().deliver();
    }
}

class RoadLogistics extends Logistics {

    Transport createTransport() {
        return new Truck();
    }
}

class SeaLogistics extends Logistics {

    Transport createTransport() {
        return new Ship();
    }
}

new SeaLogistics().planDelivery(); // by sea`,
      python: `class Transport(ABC):
    @abstractmethod
    def deliver(self) -> None: ...


class Truck(Transport):
    def deliver(self) -> None:
        print("by road")


class Ship(Transport):
    def deliver(self) -> None:
        print("by sea")


class Logistics(ABC):
    @abstractmethod
    def create_transport(self) -> Transport: ...  # factory method

    def plan_delivery(self) -> None:
        self.create_transport().deliver()


class SeaLogistics(Logistics):
    def create_transport(self) -> Transport:
        return Ship()


SeaLogistics().plan_delivery()  # by sea`,
      typescript: `interface Transport {
  deliver(): void;
}
class Truck implements Transport {
  deliver() {
    console.log('by road');
  }
}
class Ship implements Transport {
  deliver() {
    console.log('by sea');
  }
}

abstract class Logistics {
  abstract createTransport(): Transport; // factory method
  planDelivery(): void {
    this.createTransport().deliver();
  }
}
class SeaLogistics extends Logistics {
  createTransport(): Transport {
    return new Ship();
  }
}

new SeaLogistics().planDelivery(); // by sea`,
    },
  },

  abstractFactory: {
    problem: 'Products come in **families** that must fit together – the buttons and menus of a dark theme, for example. The client must not mix families and should not know the concrete classes.',
    solution: 'An **abstract factory** interface has one create method per product kind. There is one concrete factory per family. The client only gets a factory and only uses the product interfaces – switching the family means switching the factory.',
    roles: {
      AbstractFactory: 'One create method per product kind.',
      ConcreteFactory1: 'Creates the products of one family (ConcreteFactory2: of another).',
      ConcreteFactory2: 'Creates the products of another family.',
      ProductA: 'Interface of one product kind (ProductB: of another).',
      ProductB: 'Interface of a second product kind.',
      ProductA1: 'Product A of family 1.',
      ProductB1: 'Product B of family 1.',
      Client: 'Works only with the factory and product interfaces.',
    },
    example: 'A GUI toolkit: `LightThemeFactory` creates light buttons and menus, `DarkThemeFactory` dark ones.',
    pros: ['The products of one family always fit together.', 'A family is exchanged in one place.'],
    cons: ['A new product kind changes the interface and every factory.'],
    related: ['factoryMethod', 'singleton'],
    code: {
      java: `interface Button {
    void paint();
}

interface Menu {
    void open();
}

interface UiFactory {
    Button createButton();
    Menu createMenu();
}

class DarkFactory implements UiFactory {

    public Button createButton() {
        return () -> System.out.println("dark button");
    }

    public Menu createMenu() {
        return () -> System.out.println("dark menu");
    }
}

class App {

    private final Button button;

    // never names a concrete class
    App(UiFactory factory) {
        button = factory.createButton();
    }
}

new App(new DarkFactory());`,
      python: `class DarkButton:
    def paint(self) -> None:
        print("dark button")


class DarkMenu:
    def open(self) -> None:
        print("dark menu")


class UiFactory(Protocol):
    def create_button(self) -> Button: ...
    def create_menu(self) -> Menu: ...


class DarkFactory:
    def create_button(self) -> Button:
        return DarkButton()

    def create_menu(self) -> Menu:
        return DarkMenu()


class App:
    def __init__(self, factory: UiFactory) -> None:
        self.button = factory.create_button()  # never names a concrete class


App(DarkFactory())`,
      typescript: `interface Button {
  paint(): void;
}
interface Menu {
  open(): void;
}
interface UiFactory {
  createButton(): Button;
  createMenu(): Menu;
}

class DarkFactory implements UiFactory {
  createButton(): Button {
    return { paint: () => console.log('dark button') };
  }
  createMenu(): Menu {
    return { open: () => console.log('dark menu') };
  }
}

class App {
  private readonly button: Button;
  constructor(factory: UiFactory) {
    this.button = factory.createButton();
  }
}

new App(new DarkFactory());`,
    },
  },

  builder: {
    problem: 'An object has many parts, most of them optional. A constructor with ten parameters is unreadable (`new Pizza("L", true, false, null, …)`), and the same construction steps should sometimes produce different results.',
    solution: 'A **builder** has one method per construction step and `getResult()`. The **director** calls the steps in the right order; a concrete builder assembles the product. In the common "fluent" form the client calls the steps itself, chained, and finishes with `build()`.',
    roles: {
      Director: 'Calls the construction steps in a fixed order (optional in the fluent form).',
      Builder: 'Interface with one method per step and `getResult()`.',
      ConcreteBuilder: 'Implements the steps and assembles the product.',
      Product: 'The complex object that is built.',
    },
    example: '`StringBuilder` in Java, HTTP request builders, or a pizza with size, cheese and toppings.',
    pros: ['Readable: every step has a name.', 'The product can be immutable – it is only created at the end.', 'The same steps can create different representations.'],
    cons: ['An extra class for each product.'],
    related: ['abstractFactory', 'composite'],
    code: {
      java: `class Pizza {

    final String size;
    final boolean cheese;
    final List<String> toppings;

    private Pizza(Builder b) {
        size = b.size;
        cheese = b.cheese;
        toppings = List.copyOf(b.toppings);
    }

    static class Builder {

        private String size = "M";
        private boolean cheese;
        private final List<String> toppings = new ArrayList<>();

        Builder size(String s) {
            size = s;
            return this;
        }

        Builder cheese() {
            cheese = true;
            return this;
        }

        Builder topping(String t) {
            toppings.add(t);
            return this;
        }

        Pizza build() {
            return new Pizza(this);
        }
    }
}

Pizza p = new Pizza.Builder().size("L").cheese().topping("ham").build();`,
      python: `@dataclass(frozen=True)
class Pizza:
    size: str
    cheese: bool
    toppings: tuple[str, ...]


class PizzaBuilder:
    def __init__(self) -> None:
        self._size, self._cheese, self._toppings = "M", False, []

    def size(self, s: str) -> "PizzaBuilder":
        self._size = s
        return self

    def cheese(self) -> "PizzaBuilder":
        self._cheese = True
        return self

    def topping(self, t: str) -> "PizzaBuilder":
        self._toppings.append(t)
        return self

    def build(self) -> Pizza:
        return Pizza(self._size, self._cheese, tuple(self._toppings))


p = PizzaBuilder().size("L").cheese().topping("ham").build()`,
      typescript: `class Pizza {
  constructor(
    readonly size: string,
    readonly cheese: boolean,
    readonly toppings: readonly string[],
  ) {}
}

class PizzaBuilder {
  private s = 'M';
  private c = false;
  private t: string[] = [];
  size(s: string): this {
    this.s = s;
    return this;
  }
  cheese(): this {
    this.c = true;
    return this;
  }
  topping(t: string): this {
    this.t.push(t);
    return this;
  }
  build(): Pizza {
    return new Pizza(this.s, this.c, [...this.t]);
  }
}

const p = new PizzaBuilder().size('L').cheese().topping('ham').build();`,
    },
  },

  adapter: {
    problem: 'An existing class – often from a library – does exactly what is needed, but its interface does not fit what the client expects, and it cannot (or should not) be changed.',
    solution: 'An **adapter** implements the interface the client expects (the target) and translates every call into calls of the existing class (the adaptee).',
    roles: {
      Client: 'Works with the target interface only.',
      Target: 'The interface the client expects.',
      Adapter: 'Implements the target and forwards to the adaptee, converting as needed.',
      Adaptee: 'The existing class with the unsuitable interface.',
    },
    example: 'A travel plug adapter; a sensor library that measures in Fahrenheit behind a `Thermometer` interface in Celsius.',
    pros: ['Existing code is reused without changing it.', 'Client and adaptee stay independent of each other.'],
    cons: ['One more indirection.'],
    related: ['facade', 'decorator', 'proxy'],
    code: {
      java: `// Target
interface Thermometer {
    double celsius();
}

// Adaptee (library)
class FahrenheitSensor {

    double readF() {
        return 98.6;
    }
}

// Adapter
class SensorAdapter implements Thermometer {

    private final FahrenheitSensor sensor;

    SensorAdapter(FahrenheitSensor sensor) {
        this.sensor = sensor;
    }

    public double celsius() {
        return ((sensor.readF() - 32) * 5) / 9;
    }
}

Thermometer t = new SensorAdapter(new FahrenheitSensor()); // 37.0`,
      python: `class FahrenheitSensor:  # Adaptee (library)
    def read_f(self) -> float:
        return 98.6


class SensorAdapter:  # Adapter for the Thermometer interface
    def __init__(self, sensor: FahrenheitSensor) -> None:
        self._sensor = sensor

    def celsius(self) -> float:
        return (self._sensor.read_f() - 32) * 5 / 9


t = SensorAdapter(FahrenheitSensor())  # t.celsius() == 37.0`,
      typescript: `// Target
interface Thermometer {
  celsius(): number;
}

// Adaptee
class FahrenheitSensor {
  readF(): number {
    return 98.6;
  }
}

// Adapter
class SensorAdapter implements Thermometer {
  constructor(private readonly sensor: FahrenheitSensor) {}
  celsius(): number {
    return ((this.sensor.readF() - 32) * 5) / 9;
  }
}

const t: Thermometer = new SensorAdapter(new FahrenheitSensor());`,
    },
  },

  composite: {
    problem: 'Objects form a **tree** – files and folders, shapes and groups of shapes – and the client wants to treat a single object and a whole group the same way, e.g. ask for the size of either.',
    solution: 'Leaves and containers implement the same **component** interface. A **composite** holds child components and implements every operation by forwarding it to its children (and combining the results).',
    roles: {
      Client: 'Works with components – it does not care whether it is a leaf or a group.',
      Component: 'The common interface of leaves and composites.',
      Leaf: 'A single object without children; does the real work.',
      Composite: 'Holds children (components) and forwards operations to them.',
    },
    example: 'A file system: the size of a folder is the sum of the sizes of its files and sub-folders.',
    pros: ['Client code is simple: no distinction between single objects and groups.', 'Recursive structures of any depth.', 'New kinds of components fit in easily.'],
    cons: ['The common interface may be too general (`add()` on a leaf makes no sense).'],
    related: ['decorator', 'builder'],
    code: {
      java: `interface Node {
    long size();
}

// Leaf
class File implements Node {

    private final long bytes;

    File(long bytes) {
        this.bytes = bytes;
    }

    public long size() {
        return bytes;
    }
}

// Composite
class Folder implements Node {

    private final List<Node> children = new ArrayList<>();

    void add(Node n) {
        children.add(n);
    }

    public long size() {
        return children.stream().mapToLong(Node::size).sum();
    }
}`,
      python: `class File:  # Leaf
    def __init__(self, size: int) -> None:
        self._size = size

    def size(self) -> int:
        return self._size


class Folder:  # Composite
    def __init__(self) -> None:
        self.children: list[File | Folder] = []

    def add(self, node: "File | Folder") -> None:
        self.children.append(node)

    def size(self) -> int:
        return sum(c.size() for c in self.children)`,
      typescript: `interface Node {
  size(): number;
}

// Leaf
class File implements Node {
  constructor(private readonly bytes: number) {}
  size(): number {
    return this.bytes;
  }
}

// Composite
class Folder implements Node {
  private readonly children: Node[] = [];
  add(n: Node): void {
    this.children.push(n);
  }
  size(): number {
    return this.children.reduce((s, c) => s + c.size(), 0);
  }
}`,
    },
  },

  decorator: {
    problem: 'Features should be combined freely – milk, sugar and syrup in a coffee; buffering and compression for a stream. A subclass for every combination would explode in number.',
    solution: 'A **decorator** implements the same interface as the object it **wraps**. It adds its behaviour and forwards the rest to the wrapped object. Decorators can be stacked in any order at run time.',
    roles: {
      Component: 'The common interface.',
      ConcreteComponent: 'The basic object that gets decorated.',
      Decorator: 'Implements the interface and holds the wrapped component.',
      ConcreteDecoratorA: 'Adds one feature before / after forwarding.',
      ConcreteDecoratorB: 'Adds another feature.',
    },
    example: 'Java streams: `new BufferedInputStream(new GZIPInputStream(new FileInputStream(f)))`.',
    pros: ['Features are combined at run time, without subclasses for every combination.', 'Every class has one responsibility.'],
    cons: ['Many small objects; the order of the decorators matters.', 'A decorated object is not identical to the original one.'],
    related: ['composite', 'proxy', 'adapter'],
    code: {
      java: `interface Coffee {
    double cost();
    String text();
}

class Espresso implements Coffee {

    public double cost() {
        return 2.0;
    }

    public String text() {
        return "espresso";
    }
}

// Decorator
abstract class Extra implements Coffee {

    protected final Coffee inner;

    Extra(Coffee inner) {
        this.inner = inner;
    }
}

class Milk extends Extra {

    Milk(Coffee c) {
        super(c);
    }

    public double cost() {
        return inner.cost() + 0.5;
    }

    public String text() {
        return inner.text() + " + milk";
    }
}

Coffee c = new Milk(new Milk(new Espresso())); // 3.0, "espresso + milk + milk"`,
      python: `class Espresso:
    def cost(self) -> float:
        return 2.0

    def text(self) -> str:
        return "espresso"


class Milk:  # Decorator
    def __init__(self, inner) -> None:
        self.inner = inner

    def cost(self) -> float:
        return self.inner.cost() + 0.5

    def text(self) -> str:
        return self.inner.text() + " + milk"


c = Milk(Milk(Espresso()))  # 3.0, "espresso + milk + milk"`,
      typescript: `interface Coffee {
  cost(): number;
  text(): string;
}

class Espresso implements Coffee {
  cost() {
    return 2.0;
  }
  text() {
    return 'espresso';
  }
}

// Decorator
class Milk implements Coffee {
  constructor(private readonly inner: Coffee) {}
  cost() {
    return this.inner.cost() + 0.5;
  }
  text() {
    return this.inner.text() + ' + milk';
  }
}

const c = new Milk(new Milk(new Espresso())); // 3, "espresso + milk + milk"`,
    },
  },

  facade: {
    problem: 'A subsystem consists of many classes that must be used in the right order. Most clients only need a few typical tasks and should not have to know all the details.',
    solution: 'A **facade** class offers a few simple methods for these tasks and calls the classes of the subsystem itself. The subsystem stays available for clients that need more.',
    roles: {
      Client: 'Uses only the facade.',
      Facade: 'Simple methods for the typical tasks; knows which subsystem classes to call.',
      SubsystemA: 'One of the classes doing the actual work (also SubsystemB, SubsystemC).',
      SubsystemB: 'Another subsystem class.',
      SubsystemC: 'Another subsystem class.',
    },
    example: 'A home cinema: `watchMovie()` switches on the projector, sets the amplifier and starts the player.',
    pros: ['Easy to use.', 'Clients do not depend on the inner structure of the subsystem.'],
    cons: ['The facade can grow into a class that knows everything ("god object").'],
    related: ['adapter', 'singleton'],
    code: {
      java: `// subsystem
class Projector {

    void on() {
        System.out.println("projector on");
    }
}

class Amplifier {

    void setVolume(int v) {
        System.out.println("volume " + v);
    }
}

class Player {

    void play(String t) {
        System.out.println("playing " + t);
    }
}

// Facade
class HomeCinema {

    private final Projector projector = new Projector();
    private final Amplifier amplifier = new Amplifier();
    private final Player player = new Player();

    void watchMovie(String title) {
        projector.on();
        amplifier.setVolume(5);
        player.play(title);
    }
}

new HomeCinema().watchMovie("Metropolis");`,
      python: `class Projector:  # subsystem classes
    def on(self) -> None:
        print("projector on")


class Amplifier:
    def set_volume(self, v: int) -> None:
        print("volume", v)


class Player:
    def play(self, title: str) -> None:
        print("playing", title)


class HomeCinema:  # Facade
    def __init__(self) -> None:
        self.projector, self.amplifier, self.player = Projector(), Amplifier(), Player()

    def watch_movie(self, title: str) -> None:
        self.projector.on()
        self.amplifier.set_volume(5)
        self.player.play(title)


HomeCinema().watch_movie("Metropolis")`,
      typescript: `// subsystem
class Projector {
  on() {
    console.log('projector on');
  }
}
class Amplifier {
  setVolume(v: number) {
    console.log('volume', v);
  }
}
class Player {
  play(t: string) {
    console.log('playing', t);
  }
}

// Facade
class HomeCinema {
  private projector = new Projector();
  private amplifier = new Amplifier();
  private player = new Player();

  watchMovie(title: string): void {
    this.projector.on();
    this.amplifier.setVolume(5);
    this.player.play(title);
  }
}`,
    },
  },

  proxy: {
    problem: 'Access to an object has to be controlled: it is expensive to create (a large image), lives elsewhere (on a server), or may only be used with permission.',
    solution: 'A **proxy** implements the same interface as the real object and holds a reference to it. It decides when and how calls are forwarded – it can create the real object only on first use, cache results or check permissions.',
    roles: {
      Client: 'Works with the subject interface; does not notice the proxy.',
      Subject: 'The common interface of proxy and real object.',
      RealSubject: 'The real object.',
      Proxy: 'Stands in for the real subject and controls access to it.',
    },
    example: 'An image that is only loaded when it is shown; a caching proxy in front of a web service.',
    pros: ['Transparent for the client.', 'Lazy creation, caching, access control, logging.'],
    cons: ['Answers can be delayed; more code.'],
    related: ['decorator', 'adapter'],
    code: {
      java: `interface Image {
    void show();
}

class RealImage implements Image {

    // expensive
    RealImage(String file) {
        System.out.println("loading " + file);
    }

    public void show() {
        System.out.println("showing");
    }
}

// Proxy
class LazyImage implements Image {

    private final String file;
    private RealImage real;

    LazyImage(String file) {
        this.file = file;
    }

    public void show() {
        if (real == null) real = new RealImage(file); // created on first use
        real.show();
    }
}`,
      python: `class RealImage:
    def __init__(self, file: str) -> None:
        print("loading", file)  # expensive

    def show(self) -> None:
        print("showing")


class LazyImage:  # Proxy
    def __init__(self, file: str) -> None:
        self._file, self._real = file, None

    def show(self) -> None:
        if self._real is None:
            self._real = RealImage(self._file)  # created on first use
        self._real.show()`,
      typescript: `interface Image {
  show(): void;
}

class RealImage implements Image {
  // expensive
  constructor(file: string) {
    console.log('loading', file);
  }
  show() {
    console.log('showing');
  }
}

// Proxy
class LazyImage implements Image {
  private real?: RealImage;
  constructor(private readonly file: string) {}
  // created on first use
  show() {
    (this.real ??= new RealImage(this.file)).show();
  }
}`,
    },
  },

  observer: {
    problem: 'Several objects have to react when one object changes – displays when the measured value changes – but the changing object should not know them concretely, and they should be added or removed at run time.',
    solution: 'The **subject** keeps a list of **observers** (an interface), with `attach()` and `detach()`. When its state changes, `notify()` calls `update()` on all of them. The observers then ask the subject for its new state (or receive it as a parameter).',
    roles: {
      Subject: 'Keeps the list of observers and notifies them.',
      Observer: 'Interface with `update()`.',
      ConcreteSubject: 'Holds the state; calls `notify()` when it changes.',
      ConcreteObserver: 'Reacts in `update()`, e.g. shows the new value.',
    },
    example: 'The cells of a spreadsheet, event listeners in a user interface, a newsletter subscription.',
    pros: ['Loose coupling: the subject only knows the interface.', 'Observers can be added and removed at run time.'],
    cons: ['The order of notification is undefined.', 'Forgotten `detach()` keeps objects alive (memory leaks); chains of updates are hard to follow.'],
    related: ['mvc'],
    code: {
      java: `interface Observer {
    void update(int temperature);
}

// Subject
class WeatherStation {

    private final List<Observer> observers = new ArrayList<>();

    void attach(Observer o) {
        observers.add(o);
    }

    void detach(Observer o) {
        observers.remove(o);
    }

    void setTemperature(int t) {
        for (Observer o : observers) o.update(t); // notify
    }
}

WeatherStation s = new WeatherStation();
s.attach(t -> System.out.println("display: " + t));
s.setTemperature(21);`,
      python: `class WeatherStation:  # Subject
    def __init__(self) -> None:
        self._observers: list[Callable[[int], None]] = []

    def attach(self, o: Callable[[int], None]) -> None:
        self._observers.append(o)

    def set_temperature(self, t: int) -> None:
        for o in self._observers:
            o(t)  # notify


s = WeatherStation()
s.attach(lambda t: print("display:", t))
s.set_temperature(21)`,
      typescript: `type Observer = (temperature: number) => void;

// Subject
class WeatherStation {
  private observers: Observer[] = [];
  attach(o: Observer) {
    this.observers.push(o);
  }
  detach(o: Observer) {
    this.observers = this.observers.filter(x => x !== o);
  }
  // notify
  setTemperature(t: number) {
    this.observers.forEach(o => o(t));
  }
}

const s = new WeatherStation();
s.attach(t => console.log('display:', t));
s.setTemperature(21);`,
    },
  },

  strategy: {
    problem: 'There are several algorithms for the same task – routes by car, bike or on foot; different payment methods – and the choice changes at run time. A growing `if / else` over all variants becomes unmanageable.',
    solution: 'Every algorithm becomes its own class implementing a common **strategy** interface. The **context** holds one strategy and delegates the work to it; the strategy can be exchanged at any time.',
    roles: {
      Context: 'Holds the current strategy and uses it.',
      Strategy: 'The common interface of all algorithms.',
      ConcreteStrategyA: 'One algorithm (ConcreteStrategyB: another).',
      ConcreteStrategyB: 'Another algorithm.',
    },
    example: 'A navigation app that computes the route for car, bike or walking.',
    pros: ['Algorithms can be swapped at run time.', 'A new algorithm does not change the context.', 'No large conditionals.'],
    cons: ['The client has to know the strategies to choose one.', 'For small algorithms, a function (lambda) is enough.'],
    related: ['state', 'templateMethod'],
    code: {
      java: `// Strategy
interface Route {
    int minutes(int km);
}

// Context
class Navigator {

    private Route route;

    void setRoute(Route r) {
        route = r;
    }

    int eta(int km) {
        return route.minutes(km);
    }
}

Navigator nav = new Navigator();
nav.setRoute(km -> km); // by car
nav.setRoute(km -> km * 4); // by bike – exchanged at run time`,
      python: `class Navigator:  # Context
    def __init__(self, route: Callable[[int], int]) -> None:
        self.route = route  # the strategy

    def eta(self, km: int) -> int:
        return self.route(km)


nav = Navigator(lambda km: km)  # by car
nav.route = lambda km: km * 4  # by bike`,
      typescript: `// Strategy
interface Route {
  minutes(km: number): number;
}

// Context
class Navigator {
  constructor(private route: Route) {}
  setRoute(r: Route) {
    this.route = r;
  }
  eta(km: number) {
    return this.route.minutes(km);
  }
}

// by car
const nav = new Navigator({ minutes: km => km });
// by bike
nav.setRoute({ minutes: km => km * 4 });`,
    },
  },

  state: {
    problem: 'The behaviour of an object depends on its state – an order behaves differently when new, paid or shipped. With a state field, every method becomes a large `switch` over all states.',
    solution: 'Every state becomes a class implementing a common **state** interface. The **context** delegates to its current state object; the states themselves switch the context to the next state.',
    roles: {
      Context: 'Holds the current state and delegates to it.',
      State: 'Interface of the state-dependent behaviour.',
      ConcreteStateA: 'Behaviour in one state; switches the context to the next one (also ConcreteStateB).',
      ConcreteStateB: 'Behaviour in another state.',
    },
    example: 'The life cycle of an order, a media player (playing / paused / stopped), a network connection. It implements a [[stateMachine|state machine]].',
    pros: ['The code of one state is in one place.', 'No large conditionals; new states are added easily.'],
    cons: ['Many classes when there are only a few simple states.'],
    related: ['strategy', 'stateMachine'],
    code: {
      java: `interface State {
    void next(Order o);
}

// Context
class Order {

    State state = new New();

    void proceed() {
        state.next(this);
    }
}

class New implements State {

    public void next(Order o) {
        o.state = new Paid();
    }
}

class Paid implements State {

    public void next(Order o) {
        o.state = new Shipped();
    }
}

class Shipped implements State {

    public void next(Order o) {
        System.out.println("already shipped");
    }
}`,
      python: `class New:
    def next(self, order: "Order") -> None:
        order.state = Paid()


class Paid:
    def next(self, order: "Order") -> None:
        order.state = Shipped()


class Shipped:
    def next(self, order: "Order") -> None:
        print("already shipped")


class Order:  # Context
    def __init__(self) -> None:
        self.state = New()

    def proceed(self) -> None:
        self.state.next(self)`,
      typescript: `interface State {
  next(o: Order): void;
}

// Context
class Order {
  state: State = new New();
  proceed() {
    this.state.next(this);
  }
}

class New implements State {
  next(o: Order) {
    o.state = new Paid();
  }
}
class Paid implements State {
  next(o: Order) {
    o.state = new Shipped();
  }
}
class Shipped implements State {
  next() {
    console.log('already shipped');
  }
}`,
    },
  },

  command: {
    problem: 'Actions should be queued, logged or undone, and the elements that trigger them (buttons, menu items, keyboard shortcuts) should not have to know the objects that do the work.',
    solution: 'Every request becomes a **command object** with `execute()` (and `undo()`). The **invoker** only calls commands – it can keep them in a history to undo them. The concrete command knows the **receiver** that does the work.',
    roles: {
      Invoker: 'Triggers commands and may keep a history.',
      Command: 'Interface with `execute()` and `undo()`.',
      ConcreteCommand: 'Calls the receiver and remembers what is needed to undo.',
      Receiver: 'Does the actual work.',
      Client: 'Creates the commands and connects them with their receivers.',
    },
    example: 'Undo and redo in a text editor; menu items and buttons that run the same action; a job queue.',
    pros: ['Undo / redo, queues, logging and macros.', 'The invoker does not depend on the receivers.'],
    cons: ['Many small classes.'],
    related: ['strategy'],
    code: {
      java: `interface Command {
    void execute();
    void undo();
}

class AddText implements Command {

    private final StringBuilder doc;
    private final String text;

    AddText(StringBuilder doc, String text) {
        this.doc = doc;
        this.text = text;
    }

    public void execute() {
        doc.append(text);
    }

    public void undo() {
        doc.setLength(doc.length() - text.length());
    }
}

// Invoker
class Editor {

    private final Deque<Command> history = new ArrayDeque<>();

    void run(Command c) {
        c.execute();
        history.push(c);
    }

    void undo() {
        if (!history.isEmpty()) history.pop().undo();
    }
}`,
      python: `class AddText:  # Command
    def __init__(self, doc: list[str], text: str) -> None:
        self.doc, self.text = doc, text

    def execute(self) -> None:
        self.doc.append(self.text)

    def undo(self) -> None:
        self.doc.pop()


class Editor:  # Invoker
    def __init__(self) -> None:
        self.history: list[AddText] = []

    def run(self, c: AddText) -> None:
        c.execute()
        self.history.append(c)

    def undo(self) -> None:
        if self.history:
            self.history.pop().undo()`,
      typescript: `interface Command {
  execute(): void;
  undo(): void;
}

class AddText implements Command {
  constructor(
    private doc: string[],
    private text: string,
  ) {}
  execute() {
    this.doc.push(this.text);
  }
  undo() {
    this.doc.pop();
  }
}

// Invoker
class Editor {
  private history: Command[] = [];
  run(c: Command) {
    c.execute();
    this.history.push(c);
  }
  undo() {
    this.history.pop()?.undo();
  }
}`,
    },
  },

  templateMethod: {
    problem: 'Several algorithms follow the same structure and only differ in single steps – importing CSV and JSON both means reading, parsing and saving. Writing each one completely duplicates the common part.',
    solution: 'An abstract class defines the **template method** that calls the steps in a fixed order. The varying steps are abstract (primitive operations); subclasses implement them. The template method itself is not overridden (`final`).',
    roles: {
      AbstractClass: 'Implements the template method and declares the varying steps.',
      ConcreteClass: 'Implements the steps.',
    },
    example: 'A data import (read → parse → save) where only parsing differs; the test life cycle `setUp` → test → `tearDown` of test frameworks.',
    pros: ['The common part exists only once.', 'The order of the steps is guaranteed.'],
    cons: ['Based on inheritance: less flexible than composition (see Strategy).', 'The flow is split between super- and subclass.'],
    related: ['factoryMethod', 'strategy'],
    code: {
      java: `abstract class Importer {

    // template method: fixed order
    public final void run(String file) {
        String text = read(file);
        List<String> rows = parse(text); // varies
        rows.forEach(this::save);
    }

    protected abstract List<String> parse(String text); // primitive operation

    private String read(String file) {
        return "a;b\\nc;d";
    }

    private void save(String row) {
        System.out.println(row);
    }
}

class CsvImporter extends Importer {

    protected List<String> parse(String text) {
        return List.of(text.split("\\n"));
    }
}`,
      python: `class Importer(ABC):
    def run(self, file: str) -> None:  # template method: fixed order
        rows = self.parse(self._read(file))  # parse varies
        for row in rows:
            print(row)

    @abstractmethod
    def parse(self, text: str) -> list[str]: ...

    def _read(self, file: str) -> str:
        return "a;b\\nc;d"


class CsvImporter(Importer):
    def parse(self, text: str) -> list[str]:
        return text.split("\\n")`,
      typescript: `abstract class Importer {
  // template method: fixed order
  run(file: string): void {
    this.parse(this.read(file)).forEach(row => console.log(row));
  }
  protected abstract parse(text: string): string[]; // primitive operation
  private read(file: string): string {
    return 'a;b\\nc;d';
  }
}

class CsvImporter extends Importer {
  protected parse(text: string): string[] {
    return text.split('\\n');
  }
}`,
    },
  },

  ecs: {
    problem: 'Games have many kinds of objects that share abilities in ever new combinations – a player moves and can be hit, a crate can be hit but does not move, a projectile moves but cannot be hit. With inheritance (`Enemy`, `FlyingEnemy`, `ShootingFlyingEnemy`, …) the class hierarchy explodes, and an object cannot gain or lose an ability at run time.',
    solution: 'An **entity** is nothing but an id. Its data is split into small **components** – plain data without logic, such as `Position`, `Velocity`, `Health`. All logic lives in **systems**: each system runs over every entity that has the components it needs (the movement system over all entities with `Position` and `Velocity`) and changes their data. The **world** stores the entities and components and runs the systems every frame. Abilities are composed by adding or removing components – composition instead of inheritance.',
    roles: {
      World: 'Creates entities, stores the components and runs the systems in each update.',
      Entity: 'Only an id – everything about it is in its components.',
      Component: 'Plain data of one aspect (no behaviour).',
      System: 'Interface of the logic that runs over all entities with certain components.',
      Position: 'A component: where the entity is.',
      Velocity: 'A component: how fast it moves.',
      MovementSystem: 'Moves every entity that has a Position and a Velocity.',
    },
    example: 'Game engines such as Bevy (Rust), Unity DOTS, EnTT (C++, used by Minecraft), Flecs; also simulations with thousands of particles or agents.',
    pros: ['Abilities are combined freely and can change at run time (add or remove a component).', 'Data and logic are cleanly separated; systems are small and independent.', 'Fast: components of one kind lie next to each other in memory, systems can run in parallel.'],
    cons: ['The behaviour of one kind of object is spread over several systems – harder to follow.', 'More infrastructure than a small program needs.', 'Systems that must run in a certain order need explicit scheduling.'],
    related: ['strategy', 'decorator', 'composite'],
    code: {
      java: `// components: plain data
record Position(double x, double y) {}

record Velocity(double dx, double dy) {}

class World {

    private int next = 0;
    final Map<Integer, Position> positions = new HashMap<>();
    final Map<Integer, Velocity> velocities = new HashMap<>();

    // an entity is just an id
    int createEntity() {
        return next++;
    }
}

// logic for all entities with Position + Velocity
class MovementSystem {

    void update(World w, double dt) {
        w.velocities.forEach((e, v) -> {
            Position p = w.positions.get(e);
            if (p != null) w.positions.put(
                e,
                new Position(p.x() + v.dx() * dt, p.y() + v.dy() * dt)
            );
        });
    }
}

World world = new World();
int ball = world.createEntity();
world.positions.put(ball, new Position(0, 0));
world.velocities.put(ball, new Velocity(1, 2));
int wall = world.createEntity();
world.positions.put(wall, new Position(5, 0)); // no Velocity: the system leaves it alone
new MovementSystem().update(world, 0.016);`,
      python: `@dataclass
class Position:  # components: plain data
    x: float
    y: float


@dataclass
class Velocity:
    dx: float
    dy: float


class World:
    def __init__(self) -> None:
        self.next_id = 0
        self.components: dict[type, dict[int, object]] = {}

    def create_entity(self) -> int:  # an entity is just an id
        self.next_id += 1
        return self.next_id

    def add(self, entity: int, component: object) -> None:
        self.components.setdefault(type(component), {})[entity] = component

    def query(self, *types: type):  # all entities having every given component
        first, *rest = (self.components.get(t, {}) for t in types)
        for e, c in first.items():
            if all(e in other for other in rest):
                yield e, (c, *(other[e] for other in rest))


def movement_system(world: World, dt: float) -> None:
    for _, (pos, vel) in world.query(Position, Velocity):
        pos.x += vel.dx * dt
        pos.y += vel.dy * dt


world = World()
ball = world.create_entity()
world.add(ball, Position(0, 0))
world.add(ball, Velocity(1, 2))
movement_system(world, 0.016)`,
      typescript: `// components: plain data
type Position = { x: number; y: number };
type Velocity = { dx: number; dy: number };

class World {
  private nextId = 0;
  readonly positions = new Map<number, Position>();
  readonly velocities = new Map<number, Velocity>();
  // an entity is just an id
  createEntity(): number {
    return this.nextId++;
  }
}

function movementSystem(world: World, dt: number): void {
  for (const [entity, v] of world.velocities) {
    const p = world.positions.get(entity);
    if (p) {
      p.x += v.dx * dt;
      p.y += v.dy * dt;
    }
  }
}

const world = new World();
const ball = world.createEntity();
world.positions.set(ball, { x: 0, y: 0 });
world.velocities.set(ball, { dx: 1, dy: 2 });
movementSystem(world, 0.016);`,
      rust: `#[derive(Clone, Copy, Debug)]
// components: plain data
struct Position {
    x: f64,
    y: f64,
}
#[derive(Clone, Copy, Debug)]
struct Velocity {
    dx: f64,
    dy: f64,
}

/// One vector per component type; the index is the entity.
#[derive(Default)]
struct World {
    positions: Vec<Option<Position>>,
    velocities: Vec<Option<Velocity>>,
}

impl World {
    // an entity is just an id
    fn create_entity(&mut self) -> usize {
        self.positions.push(None);
        self.velocities.push(None);
        self.positions.len() - 1
    }
}

/// Moves every entity that has a Position and a Velocity.
fn movement_system(world: &mut World, dt: f64) {
    for (pos, vel) in world.positions.iter_mut().zip(&world.velocities) {
        if let (Some(p), Some(v)) = (pos, vel) {
            p.x += v.dx * dt;
            p.y += v.dy * dt;
        }
    }
}

fn main() {
    let mut world = World::default();
    let ball = world.create_entity();
    world.positions[ball] = Some(Position { x: 0.0, y: 0.0 });
    world.velocities[ball] = Some(Velocity { dx: 1.0, dy: 2.0 });
    let wall = world.create_entity();
    // no Velocity: not moved
    world.positions[wall] = Some(Position { x: 5.0, y: 0.0 });
    movement_system(&mut world, 0.5);
    println!("{:?}", world.positions);
}`,
    },
  },

  mvc: {
    problem: 'In a user interface, the data, its display and the handling of input easily get mixed up in one place. That is hard to change and to test, and the same data cannot be shown in several ways.',
    solution: 'The **model** holds the data and the logic and notifies the views when it changes (Observer). The **view** shows the model. The **controller** receives the user input and changes the model accordingly.',
    roles: {
      Model: 'Data and logic; notifies the views of changes.',
      View: 'Shows the model; is updated when it changes.',
      Controller: 'Handles input and changes the model.',
    },
    example: 'Web frameworks such as Spring MVC or Ruby on Rails; a counter app where a click changes the model and the display updates itself.',
    pros: ['Clear separation of data, display and input.', 'Several views of the same model.', 'The model can be tested without a user interface.'],
    cons: ['More structure than a small program needs; many variants (MVP, MVVM).'],
    related: ['observer', 'strategy'],
    code: {
      java: `// Model
class CounterModel {

    private int value;
    private final List<Runnable> views = new ArrayList<>();

    void attach(Runnable view) {
        views.add(view);
    }

    int getValue() {
        return value;
    }

    // notify the views
    void increment() {
        value++;
        views.forEach(Runnable::run);
    }
}

// View
class CounterView {

    CounterView(CounterModel m) {
        m.attach(() -> System.out.println("Count: " + m.getValue()));
    }
}

// Controller
class CounterController {

    private final CounterModel model;

    CounterController(CounterModel model) {
        this.model = model;
    }

    void onClick() {
        model.increment();
    }
}`,
      python: `class CounterModel:  # Model
    def __init__(self) -> None:
        self.value, self._views = 0, []

    def attach(self, view) -> None:
        self._views.append(view)

    def increment(self) -> None:
        self.value += 1
        for v in self._views:
            v.update(self)  # notify the views


class CounterView:  # View
    def update(self, model: CounterModel) -> None:
        print("Count:", model.value)


class CounterController:  # Controller
    def __init__(self, model: CounterModel) -> None:
        self.model = model

    def on_click(self) -> None:
        self.model.increment()`,
      typescript: `// Model
class CounterModel {
  private value = 0;
  private views: Array<() => void> = [];
  attach(view: () => void) {
    this.views.push(view);
  }
  getValue() {
    return this.value;
  }
  // notify the views
  increment() {
    this.value++;
    this.views.forEach(v => v());
  }
}

const model = new CounterModel();
model.attach(() => console.log('Count:', model.getValue())); // View
const onClick = () => model.increment(); // Controller`,
    },
  },
};

// The remaining GoF patterns, the behavioral extras, the architectural and the game programming patterns.
Object.assign(PATTERN_DOCS, GOF_DOCS, MORE_DOCS);
// Rust for every pattern (ECS has its own above).
for (const [id, code] of Object.entries(PATTERN_RUST)) if (PATTERN_DOCS[id] && !PATTERN_DOCS[id].code.rust) PATTERN_DOCS[id].code.rust = code;
// C# for every pattern.
for (const [id, code] of Object.entries(PATTERN_CSHARP)) if (PATTERN_DOCS[id] && !PATTERN_DOCS[id].code.csharp) PATTERN_DOCS[id].code.csharp = code;
