/** Explanations of the behavioral extras, the architectural and the game programming patterns. */
import type { PatternDoc } from './PatternDocs';

export const MORE_DOCS: Record<string, PatternDoc> = {
  nullObject: {
    problem: 'A collaborator is optional – logging may be switched off, a customer may have no discount. The code fills up with `if (logger != null)` checks, and one forgotten check crashes the program.',
    solution: 'Instead of `null`, a **null object** is used: it implements the same interface and does nothing (or returns a neutral value). The client calls it like any other object and needs no checks.',
    roles: {
      Client: 'Uses the interface without null checks.',
      Logger: 'The common interface.',
      ConsoleLogger: 'The real implementation.',
      NullLogger: 'Does nothing; stands in for "no logger".',
    },
    example: 'A `NullLogger`, an empty list instead of `null`, a `NoDiscount` strategy, `Collections.emptyList()`.',
    pros: ['No null checks; no NullPointerException.', 'The neutral behaviour is explicit and in one place.'],
    cons: ['Errors can stay hidden when "doing nothing" is not really correct.'],
    related: ['strategy', 'state', 'singleton'],
    code: {
      java: `interface Logger {
    void log(String msg);
}

class ConsoleLogger implements Logger {

    public void log(String msg) {
        System.out.println(msg);
    }
}

// does nothing
class NullLogger implements Logger {

    public void log(String msg) {}
}

class Importer {

    private final Logger logger;

    Importer(Logger logger) {
        this.logger = logger;
    }

    void run() {
        logger.log("importing"); /* no null check */
    }
}

new Importer(new NullLogger()).run();`,
      python: `class ConsoleLogger:
    def log(self, msg: str) -> None:
        print(msg)


class NullLogger:  # does nothing
    def log(self, msg: str) -> None:
        pass


class Importer:
    def __init__(self, logger=NullLogger()) -> None:
        self.logger = logger

    def run(self) -> None:
        self.logger.log("importing")  # no None check


Importer().run()`,
      typescript: `interface Logger {
  log(msg: string): void;
}
const consoleLogger: Logger = { log: msg => console.log(msg) };
// does nothing
const nullLogger: Logger = { log: () => {} };

class Importer {
  constructor(private logger: Logger = nullLogger) {}
  // no null check
  run() {
    this.logger.log('importing');
  }
}

new Importer().run();`,
    },
  },

  specification: {
    problem: 'Business rules such as "an invoice is overdue" or "a customer is a VIP" are needed in many places – for filtering, validation, search – and in ever new combinations ("overdue and not reminded"). Written as `if` conditions, they are duplicated and hard to combine.',
    solution: 'Each rule becomes a **specification** object with `isSatisfiedBy(candidate)`. Specifications are combined with `and`, `or` and `not` into new specifications. The rules get names and can be tested on their own.',
    roles: {
      Specification: 'Interface: `isSatisfiedBy()` plus combinators.',
      ConcreteSpecification: 'One business rule.',
      AndSpecification: 'Is satisfied when both parts are.',
      NotSpecification: 'Negates a specification.',
    },
    example: 'Filtering invoices or products; the criteria API of JPA; validation rules.',
    pros: ['Rules have names, are reusable and testable.', 'Free combination with and / or / not.'],
    cons: ['For a few simple conditions, it is more code than an `if`.'],
    related: ['composite', 'strategy', 'interpreter'],
    code: {
      java: `interface Spec<T> {
    boolean isSatisfiedBy(T t);

    default Spec<T> and(Spec<T> o) {
        return t -> isSatisfiedBy(t) && o.isSatisfiedBy(t);
    }

    default Spec<T> not() {
        return t -> !isSatisfiedBy(t);
    }
}

record Invoice(double amount, boolean paid, int daysOpen) {}

Spec<Invoice> overdue = i -> i.daysOpen() > 30;
Spec<Invoice> paid = Invoice::paid;
Spec<Invoice> toRemind = overdue.and(paid.not()); // combined rule

boolean remind = toRemind.isSatisfiedBy(new Invoice(100, false, 45)); // true`,
      python: `class Spec:
    def __init__(self, test) -> None:
        self.test = test

    def is_satisfied_by(self, x) -> bool:
        return self.test(x)

    def __and__(self, other: "Spec") -> "Spec":
        return Spec(lambda x: self.test(x) and other.test(x))

    def __invert__(self) -> "Spec":
        return Spec(lambda x: not self.test(x))


overdue = Spec(lambda inv: inv["days_open"] > 30)
paid = Spec(lambda inv: inv["paid"])
to_remind = overdue & ~paid  # combined rule

print(to_remind.is_satisfied_by({"days_open": 45, "paid": False}))  # True`,
      typescript: `type Spec<T> = (t: T) => boolean;
const and =
  <T>(a: Spec<T>, b: Spec<T>): Spec<T> =>
  t =>
    a(t) && b(t);
const not =
  <T>(a: Spec<T>): Spec<T> =>
  t =>
    !a(t);

type Invoice = { amount: number; paid: boolean; daysOpen: number };
const overdue: Spec<Invoice> = i => i.daysOpen > 30;
const paid: Spec<Invoice> = i => i.paid;
const toRemind = and(overdue, not(paid)); // combined rule

// true
toRemind({ amount: 100, paid: false, daysOpen: 45 });`,
    },
  },

  layers: {
    problem: 'When user interface, business rules and database access are mixed, a change in one place (a new database, a web front end instead of a desktop one) touches the whole program, and nothing can be tested on its own.',
    solution: 'The program is divided into **layers** with a clear task each: the **presentation** layer (user interface, controllers), the **business logic** (services, domain objects) and the **data access** (repositories). Each layer only uses the layer below it; dependencies never point upwards. The data access is reached through an interface, so the business logic does not depend on the database.',
    roles: {
      OrderController: 'Presentation layer: receives input, shows results.',
      OrderService: 'Business logic layer: the rules of the application.',
      OrderRepository: 'Interface of the data access, used by the business logic.',
      SqlOrderRepository: 'Data access layer: implements the repository with SQL.',
      Database: 'The storage.',
    },
    example: 'Typical web applications (Controller → Service → Repository), the three-tier architecture.',
    pros: ['Clear structure; every class has its place.', 'Layers can be exchanged and tested separately.'],
    cons: ['Simple requests pass through all layers ("pass-through" code).', 'Without discipline, layers are bypassed.'],
    related: ['repository', 'mvc', 'dependencyInjection', 'facade'],
    code: {
      java: `// presentation layer
class OrderController {

    private final OrderService service;

    OrderController(OrderService service) {
        this.service = service;
    }

    String show(int id) {
        return "Order " + service.find(id).id();
    }
}

// business logic layer
class OrderService {

    private final OrderRepository repository;

    OrderService(OrderRepository repository) {
        this.repository = repository;
    }

    Order find(int id) {
        return repository.findById(id);
    }
}

// data access layer (behind an interface)
interface OrderRepository {
    Order findById(int id);
}

record Order(int id) {}

OrderController ui = new OrderController(new OrderService(id -> new Order(id)));`,
      python: `class OrderRepository:  # data access layer
    def find_by_id(self, id: int) -> dict:
        return {"id": id}


class OrderService:  # business logic layer
    def __init__(self, repo: OrderRepository) -> None:
        self.repo = repo

    def find(self, id: int) -> dict:
        return self.repo.find_by_id(id)


class OrderController:  # presentation layer
    def __init__(self, service: OrderService) -> None:
        self.service = service

    def show(self, id: int) -> str:
        return f"Order {self.service.find(id)['id']}"


print(OrderController(OrderService(OrderRepository())).show(7))`,
      typescript: `// data access (interface)
interface OrderRepository {
  findById(id: number): { id: number };
}

// business logic
class OrderService {
  constructor(private repo: OrderRepository) {}
  find(id: number) {
    return this.repo.findById(id);
  }
}

// presentation
class OrderController {
  constructor(private service: OrderService) {}
  show(id: number) {
    return \`Order \${this.service.find(id).id}\`;
  }
}

new OrderController(new OrderService({ findById: id => ({ id }) })).show(7);`,
    },
  },

  mvvm: {
    problem: 'In MVC the view still contains logic to read and format the model and to enable or disable controls. That logic cannot be tested without the user interface.',
    solution: 'A **view model** prepares everything the view shows as properties (`name`, `canSave`) and offers the actions as commands (`save()`). The view **binds** to these properties and updates itself when they change; it contains no logic. The view model knows the model but not the view.',
    roles: {
      View: 'Binds to the view model; no logic of its own.',
      ViewModel: 'State and commands for the view; notifies of property changes.',
      Model: 'Data and business logic.',
    },
    example: 'WPF and .NET MAUI, Android Jetpack (ViewModel + LiveData), Vue, Angular, SwiftUI.',
    pros: ['The presentation logic can be tested without a user interface.', 'Designers and developers work on view and view model separately.'],
    cons: ['Needs a data binding mechanism; debugging bindings can be hard.', 'Too much for very simple screens.'],
    related: ['mvc', 'observer'],
    code: {
      java: `// ViewModel
class PersonViewModel {

    private final List<Runnable> listeners = new ArrayList<>();
    private String name = "";

    // the view binds here
    void onChange(Runnable l) {
        listeners.add(l);
    }

    String getName() {
        return name;
    }

    // presentation logic, testable
    boolean canSave() {
        return !name.isBlank();
    }

    void setName(String n) {
        name = n;
        listeners.forEach(Runnable::run);
    }

    void save() {
        /* write to the model */
    }
}

PersonViewModel vm = new PersonViewModel();
vm.onChange(() -> System.out.println("Save enabled: " + vm.canSave())); // "view"
vm.setName("Ada");`,
      python: `class PersonViewModel:
    def __init__(self) -> None:
        self._name, self._listeners = "", []

    def bind(self, listener) -> None:
        self._listeners.append(listener)  # the view binds

    @property
    def can_save(self) -> bool:
        return bool(self._name.strip())  # testable logic

    @property
    def name(self) -> str:
        return self._name

    @name.setter
    def name(self, value: str) -> None:
        self._name = value
        for l in self._listeners:
            l()


vm = PersonViewModel()
vm.bind(lambda: print("Save enabled:", vm.can_save))
vm.name = "Ada"`,
      typescript: `class PersonViewModel {
  private listeners: Array<() => void> = [];
  private _name = '';
  // the view binds
  bind(l: () => void) {
    this.listeners.push(l);
  }
  get name() {
    return this._name;
  }
  set name(v: string) {
    this._name = v;
    this.listeners.forEach(l => l());
  }
  // testable logic
  get canSave() {
    return this._name.trim() !== '';
  }
}

const vm = new PersonViewModel();
vm.bind(() => console.log('Save enabled:', vm.canSave));
vm.name = 'Ada';`,
    },
  },

  repository: {
    problem: 'Business logic is full of SQL or calls of a storage library. It cannot be tested without a database, and changing the storage means changing the business logic.',
    solution: 'A **repository** offers domain objects through a collection-like interface – `findById`, `findAll`, `save`, `delete` – and hides how they are stored. The business logic only uses the interface; there are implementations for SQL, for a web API, or in memory for tests.',
    roles: {
      OrderService: 'Business logic; uses only the repository interface.',
      OrderRepository: 'Interface: stores and finds orders like a collection.',
      Order: 'The domain object (entity).',
      SqlOrderRepository: 'Implementation with a database.',
      InMemoryOrderRepository: 'Implementation in memory, e.g. for tests.',
    },
    example: 'Spring Data repositories, Entity Framework DbSets, repositories in Domain-Driven Design.',
    pros: ['Business logic independent of the storage.', 'Easy to test with an in-memory repository.'],
    cons: ['An extra layer; complex queries may not fit a simple interface.'],
    related: ['layers', 'unitOfWork', 'dependencyInjection'],
    code: {
      java: `record Order(int id, double total) {}

interface OrderRepository {
    Optional<Order> findById(int id);
    void save(Order o);
}

// e.g. for tests
class InMemoryOrderRepository implements OrderRepository {

    private final Map<Integer, Order> orders = new HashMap<>();

    public Optional<Order> findById(int id) {
        return Optional.ofNullable(orders.get(id));
    }

    public void save(Order o) {
        orders.put(o.id(), o);
    }
}

OrderRepository repo = new InMemoryOrderRepository();
repo.save(new Order(1, 42.0));
double total = repo.findById(1).map(Order::total).orElse(0.0);`,
      python: `from dataclasses import dataclass
from typing import Protocol


@dataclass
class Order:
    id: int
    total: float


class OrderRepository(Protocol):
    def find_by_id(self, id: int) -> Order | None: ...
    def save(self, order: Order) -> None: ...


class InMemoryOrderRepository:  # e.g. for tests
    def __init__(self) -> None:
        self._orders: dict[int, Order] = {}

    def find_by_id(self, id: int) -> Order | None:
        return self._orders.get(id)

    def save(self, order: Order) -> None:
        self._orders[order.id] = order


repo: OrderRepository = InMemoryOrderRepository()
repo.save(Order(1, 42.0))`,
      typescript: `type Order = { id: number; total: number };

interface OrderRepository {
  findById(id: number): Order | undefined;
  save(o: Order): void;
}

// e.g. for tests
class InMemoryOrderRepository implements OrderRepository {
  private orders = new Map<number, Order>();
  findById(id: number) {
    return this.orders.get(id);
  }
  save(o: Order) {
    this.orders.set(o.id, o);
  }
}

const repo: OrderRepository = new InMemoryOrderRepository();
repo.save({ id: 1, total: 42 });`,
    },
  },

  unitOfWork: {
    problem: 'A business operation changes several objects – a transfer debits one account and credits another. If every change is written to the database immediately, a failure in the middle leaves inconsistent data, and many small writes are slow.',
    solution: 'A **unit of work** records which objects are new, changed or deleted during the operation. At the end, `commit()` writes all changes together in one transaction; on an error, `rollback()` discards them.',
    roles: {
      TransferService: 'The business operation; registers its changes and commits.',
      UnitOfWork: 'Tracks new, changed and deleted objects; writes them in one transaction.',
      Database: 'The storage with transactions.',
    },
    example: 'ORMs: the Session of Hibernate, the DbContext of Entity Framework, SQLAlchemy\'s Session.',
    pros: ['All or nothing: consistent data.', 'Fewer, bundled writes.'],
    cons: ['More infrastructure; usually provided by an ORM rather than written yourself.'],
    related: ['repository', 'command'],
    code: {
      java: `interface Database {
    void begin();
    void write(Object o);
    void commit();
    void rollback();
}

class UnitOfWork {

    private final List<Object> dirty = new ArrayList<>();

    void registerDirty(Object o) {
        if (!dirty.contains(o)) dirty.add(o);
    }

    void commit(Database db) {
        db.begin();
        // all or nothing
        try {
            dirty.forEach(db::write);
            db.commit();
        } catch (RuntimeException e) {
            db.rollback();
            throw e;
        } finally {
            dirty.clear();
        }
    }
}

// in TransferService.transfer(from, to, amount):
//   from.debit(amount);  uow.registerDirty(from);
//   to.credit(amount);   uow.registerDirty(to);
//   uow.commit(db);`,
      python: `class UnitOfWork:
    def __init__(self, db) -> None:
        self.db, self.dirty = db, []

    def register_dirty(self, obj) -> None:
        if obj not in self.dirty:
            self.dirty.append(obj)

    def __enter__(self):
        return self

    def __exit__(self, exc_type, *_) -> None:
        if exc_type is None:
            self.db.write_all(self.dirty)  # commit: all or nothing
        self.dirty.clear()  # on an error: nothing is written


# with UnitOfWork(db) as uow:
#     a.debit(10); uow.register_dirty(a)
#     b.credit(10); uow.register_dirty(b)`,
      typescript: `class UnitOfWork {
  private dirty = new Set<object>();
  registerDirty(o: object) {
    this.dirty.add(o);
  }
  async commit(db: { transaction(objs: object[]): Promise<void> }) {
    // all or nothing
    try {
      await db.transaction([...this.dirty]);
    } finally {
      this.dirty.clear();
    }
  }
}`,
    },
  },

  dependencyInjection: {
    problem: 'A class creates the objects it needs itself (`new SmtpMailer()`). It is then tied to these concrete classes: in a test the real mailer would send e-mails, and switching to another implementation means changing the class.',
    solution: 'The class declares what it needs – preferably as constructor parameters of an interface type – and gets it **from outside**. Who creates and connects the objects is decided in one place, by hand ("composition root") or by a **container** (injector) that resolves the dependencies automatically.',
    roles: {
      Injector: 'Creates the objects and passes their dependencies in (container or composition root).',
      Client: 'Receives its dependencies in the constructor; never creates them.',
      Service: 'Interface of the dependency.',
      ServiceImpl: 'The concrete implementation that is injected.',
    },
    example: 'Spring (`@Autowired`), ASP.NET Core, Angular, Dagger; in tests a fake implementation is injected.',
    pros: ['Loose coupling; implementations are exchangeable.', 'Easy to test with fakes or mocks.', 'Dependencies are visible in the constructor.'],
    cons: ['With a container, the wiring is less obvious ("magic").'],
    related: ['serviceLocator', 'strategy', 'repository'],
    code: {
      java: `interface Mailer {
    void send(String to, String text);
}

class SmtpMailer implements Mailer {

    public void send(String to, String text) {
        /* real e-mail */
    }
}

class Registration {

    private final Mailer mailer;

    // injected, not created
    Registration(Mailer mailer) {
        this.mailer = mailer;
    }

    void register(String email) {
        mailer.send(email, "Welcome!");
    }
}

// composition root: the only place that knows the concrete classes
Registration registration = new Registration(new SmtpMailer());
// in a test:  new Registration((to, text) -> sent.add(to))`,
      python: `class SmtpMailer:
    def send(self, to: str, text: str) -> None: ...  # real e-mail


class Registration:
    def __init__(self, mailer) -> None:  # injected, not created
        self.mailer = mailer

    def register(self, email: str) -> None:
        self.mailer.send(email, "Welcome!")


registration = Registration(SmtpMailer())  # composition root


class FakeMailer:  # in a test
    def __init__(self) -> None:
        self.sent = []

    def send(self, to: str, text: str) -> None:
        self.sent.append(to)`,
      typescript: `interface Mailer {
  send(to: string, text: string): void;
}
class SmtpMailer implements Mailer {
  send() {
    /* real e-mail */
  }
}

class Registration {
  // injected, not created
  constructor(private readonly mailer: Mailer) {}
  register(email: string) {
    this.mailer.send(email, 'Welcome!');
  }
}

const registration = new Registration(new SmtpMailer()); // composition root
const sent: string[] = [];
// in a test
const testee = new Registration({ send: to => sent.push(to) });`,
    },
  },

  eventBus: {
    problem: 'Modules should react to what happens elsewhere – after an order, send an e-mail, update the stock, write statistics – without the order module knowing all of them. With Observer, every subscriber still has to know the concrete subject.',
    solution: 'All events go through a central **event bus**. Publishers only publish an event under a topic; subscribers register for topics. Neither side knows the other, only the bus and the event types.',
    roles: {
      Publisher: 'Publishes events on the bus.',
      EventBus: 'Keeps the subscriptions per topic and delivers the events.',
      Handler: 'Interface of the subscribers.',
      Event: 'The message: topic and data.',
      MailSender: 'A subscriber that reacts to an event.',
    },
    example: 'Message brokers (Kafka, RabbitMQ), browser `CustomEvent`s, Guava EventBus, events in game engines and plugin systems.',
    pros: ['Very loose coupling; modules can be added without changes elsewhere.', 'Several subscribers per event.'],
    cons: ['The flow of control is hard to follow: who reacts to what?', 'Errors in handlers and the order of delivery need care.'],
    related: ['observer', 'mediator', 'command'],
    code: {
      java: `class EventBus {

    private final Map<String, List<Consumer<String>>> handlers = new HashMap<>();

    void subscribe(String topic, Consumer<String> h) {
        handlers.computeIfAbsent(topic, t -> new ArrayList<>()).add(h);
    }

    void publish(String topic, String payload) {
        handlers.getOrDefault(topic, List.of()).forEach(h -> h.accept(payload));
    }
}

EventBus bus = new EventBus();
bus.subscribe("order.placed", id -> System.out.println("send mail for " + id));
bus.subscribe("order.placed", id -> System.out.println("update stock for " + id));
bus.publish("order.placed", "A-17"); // the publisher knows neither`,
      python: `from collections import defaultdict


class EventBus:
    def __init__(self) -> None:
        self._handlers = defaultdict(list)

    def subscribe(self, topic: str, handler) -> None:
        self._handlers[topic].append(handler)

    def publish(self, topic: str, payload) -> None:
        for h in self._handlers[topic]:
            h(payload)


bus = EventBus()
bus.subscribe("order.placed", lambda id: print("send mail for", id))
bus.subscribe("order.placed", lambda id: print("update stock for", id))
bus.publish("order.placed", "A-17")`,
      typescript: `class EventBus {
  private handlers = new Map<string, Array<(payload: unknown) => void>>();
  subscribe(topic: string, h: (payload: unknown) => void) {
    this.handlers.set(topic, [...(this.handlers.get(topic) ?? []), h]);
  }
  publish(topic: string, payload: unknown) {
    this.handlers.get(topic)?.forEach(h => h(payload));
  }
}

const bus = new EventBus();
bus.subscribe('order.placed', id => console.log('send mail for', id));
bus.publish('order.placed', 'A-17');`,
    },
  },

  serviceLocator: {
    problem: 'Many parts of a program need the same services – audio, logging, configuration – and passing them through every constructor is impractical, e.g. in a game with deep object trees.',
    solution: 'A central **service locator** registry is filled at start-up with the implementations. Objects ask it for a service by name or type when they need it. Implementations can be exchanged by registering others (e.g. a silent audio service in tests).',
    roles: {
      Client: 'Asks the locator for the services it needs.',
      ServiceLocator: 'Registry: register and look up services.',
      Service: 'Interface of a service.',
      AudioService: 'A concrete, registered service.',
    },
    example: 'Game engines (audio, input, physics services), Android `getSystemService()`, older Java EE (JNDI).',
    pros: ['Services are available everywhere without passing them around.', 'Implementations can be exchanged at run time.'],
    cons: ['Hidden dependencies: a class does not show what it needs.', 'Errors (a missing service) only appear at run time – dependency injection is usually preferred.'],
    related: ['dependencyInjection', 'singleton', 'nullObject'],
    code: {
      java: `interface Audio {
    void play(String sound);
}

// ServiceLocator
final class Services {

    // Null Object until registered
    private static Audio audio = sound -> {};

    static void provide(Audio a) {
        audio = a;
    }

    static Audio audio() {
        return audio;
    }
}

Services.provide(sound -> System.out.println("playing " + sound)); // at start-up
Services.audio().play("jump.wav"); // anywhere in the game`,
      python: `class Services:  # service locator
    _services: dict[str, object] = {}

    @classmethod
    def provide(cls, name: str, service: object) -> None:
        cls._services[name] = service

    @classmethod
    def get(cls, name: str):
        return cls._services[name]


class ConsoleAudio:
    def play(self, sound: str) -> None:
        print("playing", sound)


Services.provide("audio", ConsoleAudio())  # at start-up
Services.get("audio").play("jump.wav")  # anywhere`,
      typescript: `interface Audio {
  play(sound: string): void;
}

// ServiceLocator
class Services {
  // Null Object until registered
  private static audio: Audio = { play: () => {} };
  static provide(a: Audio) {
    this.audio = a;
  }
  static getAudio() {
    return this.audio;
  }
}

// at start-up
Services.provide({ play: s => console.log('playing', s) });
Services.getAudio().play('jump.wav'); // anywhere`,
    },
  },

  gameLoop: {
    problem: 'A game must keep running when the player does nothing – enemies move, time passes – and it must run at the same speed on fast and slow computers. Code that only reacts to input (like a normal application) cannot do that.',
    solution: 'A **game loop** runs for as long as the game runs. Each pass reads the input, updates the world by the **elapsed time** (`dt`) and draws it. Because movement is multiplied by `dt`, the game speed no longer depends on the frame rate. A fixed time step for the physics makes the simulation reproducible.',
    roles: {
      Game: 'Contains the loop: input, update, render.',
      Clock: 'Measures the time between frames.',
      World: 'The game state; updated by the elapsed time.',
      Renderer: 'Draws the world.',
    },
    example: 'Every game engine (Unity `Update()`, Godot `_process(delta)`), `requestAnimationFrame` in the browser, simulations.',
    pros: ['The game runs independently of input and at the same speed everywhere.', 'Clear order: input → update → render.'],
    cons: ['A variable time step can make physics unstable – a fixed step with an accumulator is the usual fix.'],
    related: ['doubleBuffer', 'ecs', 'objectPool'],
    code: {
      java: `class Game {

    private boolean running = true;
    private double x,
        speed = 120; // pixels per second

    void run() {
        long last = System.nanoTime();
        while (running) {
            long now = System.nanoTime();
            double dt = (now - last) / 1e9; // elapsed seconds
            last = now;
            processInput();
            update(dt);
            render();
        }
    }

    void processInput() {
        /* keyboard, mouse */
    }

    // same speed on every machine
    void update(double dt) {
        x += speed * dt;
        if (x > 600) running = false;
    }

    void render() {
        /* draw the frame */
    }
}`,
      python: `import time


def game_loop() -> None:
    x, speed = 0.0, 120.0  # pixels per second
    last = time.perf_counter()
    while x < 600:
        now = time.perf_counter()
        dt, last = now - last, now  # elapsed seconds
        # process_input()
        x += speed * dt  # update: same speed on every machine
        # render()
        time.sleep(1 / 60)`,
      typescript: `let x = 0;
const speed = 120; // pixels per second
let last = performance.now();

function frame(now: number) {
  const dt = (now - last) / 1000; // elapsed seconds
  last = now;
  // processInput();
  x += speed * dt; // update
  // render();
  if (x < 600) requestAnimationFrame(frame); // the browser's game loop
}
requestAnimationFrame(frame);`,
    },
  },

  doubleBuffer: {
    problem: 'While a frame is being drawn piece by piece, the screen may already show it – the user sees flickering, half-drawn images. Similarly, a simulation that updates cells in place reads values that were already changed in the same step.',
    solution: 'There are **two buffers**. The current one is shown (or read) while the next frame is written into the other. When it is complete, the buffers are **swapped** – in one step, so a complete image is always visible.',
    roles: {
      Scene: 'Draws into the next buffer and swaps the two.',
      FrameBuffer: 'Holds the pixels of one frame (two instances: current and next).',
      Screen: 'Always shows the current, complete buffer.',
    },
    example: 'Graphics cards (front and back buffer), Conway\'s Game of Life, any state update that must be computed from the complete previous state.',
    pros: ['No flicker, no half-finished states.', 'The next state is computed from a consistent old state.'],
    cons: ['Twice the memory; the swap must be atomic.'],
    related: ['gameLoop', 'memento'],
    code: {
      java: `// Game of Life with two buffers
class Life {

    private boolean[] current = new boolean[100],
        next = new boolean[100];

    void step() {
        for (int i = 1; i < 99; i++) {
            int n = (current[i - 1] ? 1 : 0) + (current[i + 1] ? 1 : 0);
            next[i] = n == 1; // read only the old state
        }
        boolean[] t = current;
        current = next;
        next = t; // swap
    }
}`,
      python: `class Life:
    def __init__(self, size: int) -> None:
        self.current = [False] * size
        self.next = [False] * size

    def step(self) -> None:
        for i in range(1, len(self.current) - 1):
            n = self.current[i - 1] + self.current[i + 1]
            self.next[i] = n == 1  # read only the old state
        self.current, self.next = self.next, self.current  # swap`,
      typescript: `class Life {
  private current = new Array<boolean>(100).fill(false);
  private next = new Array<boolean>(100).fill(false);

  step() {
    for (let i = 1; i < 99; i++) {
      const n = Number(this.current[i - 1]) + Number(this.current[i + 1]);
      this.next[i] = n === 1; // read only the old state
    }
    [this.current, this.next] = [this.next, this.current]; // swap
  }
}`,
    },
  },

  objectPool: {
    problem: 'Objects are created and thrown away very often – bullets and particles in a game, database connections in a server. Creating them is slow, and the garbage collector causes stutters.',
    solution: 'An **object pool** creates a number of objects in advance. Instead of `new`, the client **acquires** a free object from the pool and **releases** it afterwards; the pool resets it and hands it out again.',
    roles: {
      Client: 'Acquires objects from the pool and releases them when done.',
      ObjectPool: 'Holds the reusable objects; hands out free ones.',
      Reusable: 'An object that can be reset and reused.',
    },
    example: 'Bullets and particles in games, database connection pools (HikariCP), thread pools.',
    pros: ['No cost for creation and garbage collection during the game / under load.', 'Upper limit for expensive resources.'],
    cons: ['A forgotten release leaks objects; a released object must not be used any more.', 'Not worth it for cheap objects.'],
    related: ['flyweight', 'gameLoop', 'singleton'],
    code: {
      java: `class Bullet {

    double x, y;
    boolean active;

    void reset() {
        x = y = 0;
        active = false;
    }
}

class BulletPool {

    private final Deque<Bullet> free = new ArrayDeque<>();

    BulletPool(int size) {
        for (int i = 0; i < size; i++) free.push(new Bullet());
    }

    Bullet acquire() {
        Bullet b = free.isEmpty() ? new Bullet() : free.pop();
        b.active = true;
        return b;
    }

    void release(Bullet b) {
        b.reset();
        free.push(b);
    }
}

BulletPool pool = new BulletPool(100);
Bullet b = pool.acquire(); // instead of new Bullet()
pool.release(b); // instead of throwing it away`,
      python: `class Bullet:
    def __init__(self) -> None:
        self.reset()

    def reset(self) -> None:
        self.x = self.y = 0.0
        self.active = False


class BulletPool:
    def __init__(self, size: int) -> None:
        self._free = [Bullet() for _ in range(size)]

    def acquire(self) -> Bullet:
        b = self._free.pop() if self._free else Bullet()
        b.active = True
        return b

    def release(self, b: Bullet) -> None:
        b.reset()
        self._free.append(b)


pool = BulletPool(100)
b = pool.acquire()
pool.release(b)`,
      typescript: `class Bullet {
  x = 0;
  y = 0;
  active = false;
  reset() {
    this.x = this.y = 0;
    this.active = false;
  }
}

class BulletPool {
  private free: Bullet[];
  constructor(size: number) {
    this.free = Array.from({ length: size }, () => new Bullet());
  }
  acquire(): Bullet {
    const b = this.free.pop() ?? new Bullet();
    b.active = true;
    return b;
  }
  release(b: Bullet) {
    b.reset();
    this.free.push(b);
  }
}

const pool = new BulletPool(100);
const b = pool.acquire();
pool.release(b);`,
    },
  },
};
