/**
 * Code examples of the documentation: how the notation of each diagram type looks in code.
 * Class diagrams, flowcharts, structograms and ER models additionally show the code the generator
 * produces from their example diagram (`generated`), so that part is always exactly what the app makes.
 */
import type { DiagramKind } from './Diagrams';

export type SnippetLang = 'java' | 'csharp' | 'python' | 'typescript' | 'rust' | 'sql' | 'yaml';

export const SNIPPET_LABELS: Record<SnippetLang, string> = {
  java: 'Java', csharp: 'C#', python: 'Python', typescript: 'TypeScript', rust: 'Rust', sql: 'SQL', yaml: 'YAML',
};

export type Snippet = { caption: string; code: Partial<Record<SnippetLang, string>> };

export type CodeExamples = {
  intro: string;
  /** Show the code generated from the example diagram of this type. */
  generated?: boolean;
  snippets: Snippet[];
};

export const CODE_EXAMPLES: Partial<Record<DiagramKind, CodeExamples>> = {
  class: {
    intro: 'Every class becomes a class in code, attributes become fields and operations become methods. The short examples under each element and relationship above show the details; here is the code generated from the whole example diagram.',
    generated: true,
    snippets: [],
  },

  package: {
    intro: 'Packages become packages, namespaces or modules; «import» dependencies become import statements.',
    snippets: [{
      caption: 'ui imports domain',
      code: {
        java: `// file ui/OrderView.java
package ui;

import domain.Order;      // «import» ui → domain

public class OrderView {
    private Order order;
}`,
        python: `# file ui/order_view.py
from domain.order import Order   # «import» ui → domain


class OrderView:
    def __init__(self, order: Order) -> None:
        self.order = order`,
        typescript: `// file ui/OrderView.ts
import { Order } from '../domain/Order';   // «import» ui → domain

export class OrderView {
  constructor(private order: Order) { }
}`,
      },
    }],
  },

  object: {
    intro: 'An object diagram is a snapshot of objects at run time – in code, the statements that create exactly this situation.',
    snippets: [{
      caption: 'alice : Customer places o1 : Order',
      code: {
        java: `Customer alice = new Customer("Alice");   // alice : Customer, name = "Alice"
Order o1 = new Order(42.0);               // o1 : Order, total = 42.0
o1.setStatus(Status.OPEN);                // status = OPEN
alice.addOrder(o1);                       // the link "places"`,
        python: `alice = Customer(name="Alice")   # alice : Customer
o1 = Order(total=42.0)           # o1 : Order
o1.status = Status.OPEN
alice.orders.append(o1)          # the link "places"`,
        typescript: `const alice = new Customer('Alice');   // alice : Customer
const o1 = new Order(42.0);            // o1 : Order
o1.status = Status.Open;
alice.orders.push(o1);                 // the link "places"`,
      },
    }],
  },

  component: {
    intro: 'A component offers (provided) and needs (required) interfaces. In code the provided interface is implemented, the required one is passed in from outside (dependency injection), so the components stay replaceable.',
    snippets: [{
      caption: 'OrderService provides IOrders, WebShop requires it',
      code: {
        java: `public interface IOrders {
    Order place(Cart cart);
}

// provided interface: realization OrderService → IOrders
public class OrderService implements IOrders {
    public Order place(Cart cart) { /* … */ return new Order(); }
}

// required interface: «use» WebShop → IOrders
public class WebShop {
    private final IOrders orders;

    public WebShop(IOrders orders) { this.orders = orders; }

    public void checkout(Cart cart) { orders.place(cart); }
}

// wiring: new WebShop(new OrderService())`,
        python: `class IOrders(Protocol):
    def place(self, cart: Cart) -> Order: ...


class OrderService:            # provides IOrders
    def place(self, cart: Cart) -> Order:
        return Order()


class WebShop:                 # requires IOrders
    def __init__(self, orders: IOrders) -> None:
        self._orders = orders

    def checkout(self, cart: Cart) -> None:
        self._orders.place(cart)


shop = WebShop(OrderService())`,
        typescript: `interface IOrders {
  place(cart: Cart): Order;
}

class OrderService implements IOrders {   // provides IOrders
  place(cart: Cart): Order { return new Order(); }
}

class WebShop {                             // requires IOrders
  constructor(private readonly orders: IOrders) { }

  checkout(cart: Cart): void { this.orders.place(cart); }
}

const shop = new WebShop(new OrderService());`,
      },
    }],
  },

  deployment: {
    intro: 'Deployment is usually written as configuration rather than program code. Nodes become machines or containers, artifacts the images or files running on them, communication paths the network connections.',
    snippets: [{
      caption: 'AppServer and DbServer as containers (Docker Compose)',
      code: {
        yaml: `services:
  app:                         # node AppServer «executionEnvironment» Tomcat
    image: tomcat:10
    volumes:
      - ./shop.war:/usr/local/tomcat/webapps/shop.war   # artifact shop.war
    ports: ["8080:8080"]
    depends_on: [db]           # communication path TCP/IP
  db:                          # node DbServer
    image: postgres:16
    volumes:
      - ./schema.sql:/docker-entrypoint-initdb.d/schema.sql   # artifact schema.sql`,
      },
    }],
  },

  compositeStructure: {
    intro: 'Parts are the objects a structured class creates and holds; connectors are the references the parts get to each other.',
    snippets: [{
      caption: 'Car with e : Engine and w : Wheel [4], connected by the axle',
      code: {
        java: `public class Car {
    private final Engine e = new Engine();            // part e : Engine
    private final Wheel[] w = new Wheel[4];           // part w : Wheel [4]

    public Car() {
        for (int i = 0; i < w.length; i++) {
            w[i] = new Wheel();
            e.connect(w[i]);                          // connector "axle"
        }
    }
}`,
        python: `class Car:
    def __init__(self) -> None:
        self.e = Engine()                         # part e : Engine
        self.w = [Wheel() for _ in range(4)]      # part w : Wheel [4]
        for wheel in self.w:
            self.e.connect(wheel)                 # connector "axle"`,
        typescript: `class Car {
  private readonly e = new Engine();                                // part e : Engine
  private readonly w = Array.from({ length: 4 }, () => new Wheel()); // part w : Wheel [4]

  constructor() {
    this.w.forEach(wheel => this.e.connect(wheel));                 // connector "axle"
  }
}`,
      },
    }],
  },

  profile: {
    intro: 'Stereotypes of a profile correspond to annotations, attributes or decorators in code; their tag definitions become the parameters.',
    snippets: [{
      caption: '«Entity» {table = "products"} and «Id» applied to a class',
      code: {
        java: `@Entity
@Table(name = "products")       // «Entity» table = "products"
public class Product {
    @Id                         // «Id»
    private Long sku;
    private String name;
}`,
        csharp: `[Table("products")]             // «Entity» table = "products"
public class Product
{
    [Key]                       // «Id»
    public long Sku { get; set; }
    public string Name { get; set; } = "";
}`,
        python: `@entity(table="products")       # «Entity» table = "products"
@dataclass
class Product:
    sku: int = field(metadata={"id": True})   # «Id»
    name: str = ""`,
        typescript: `@Entity({ name: 'products' })   // «Entity» table = "products"
class Product {
  @PrimaryColumn()              // «Id»
  sku!: number;

  @Column()
  name!: string;
}`,
      },
    }],
  },

  useCase: {
    intro: 'Use cases are requirements, not code. They are often implemented as the methods of an application service – one per use case – and checked with one acceptance test each.',
    snippets: [{
      caption: 'One service method and one acceptance test per use case',
      code: {
        java: `public class WebShopService {
    public List<Product> browseCatalog() { /* … */ }            // "Browse catalog"

    public Order placeOrder(Customer c, Cart cart) {             // "Place order"
        Order order = createOrder(c, cart);
        pay(order);                                              // «include» Pay
        return order;
    }

    public Order placeOrder(Customer c, Cart cart, Voucher v) {  // «extend» Apply voucher
        cart.apply(v);
        return placeOrder(c, cart);
    }
}

@Test void customerCanPlaceAnOrder() { /* … */ }`,
        python: `class WebShopService:
    def browse_catalog(self) -> list[Product]: ...                      # Browse catalog

    def place_order(self, customer, cart, voucher=None) -> Order:       # Place order
        if voucher is not None:                                         # «extend» Apply voucher
            cart.apply(voucher)
        order = self._create_order(customer, cart)
        self._pay(order)                                                # «include» Pay
        return order


def test_customer_can_place_an_order(): ...`,
        typescript: `class WebShopService {
  browseCatalog(): Product[] { /* … */ }                               // Browse catalog

  placeOrder(customer: Customer, cart: Cart, voucher?: Voucher): Order { // Place order
    if (voucher) cart.apply(voucher);                                   // «extend» Apply voucher
    const order = this.createOrder(customer, cart);
    this.pay(order);                                                    // «include» Pay
    return order;
  }
}

test('customer can place an order', () => { /* … */ });`,
      },
    }],
  },

  activity: {
    intro: 'Actions become statements or calls, a decision becomes if / else, and a fork / join becomes parallel execution that waits for all branches.',
    snippets: [{
      caption: 'Receive order → (Pick items ‖ Send invoice) → [paid] Ship / [else] Cancel',
      code: {
        java: `void processOrder(Order order) throws Exception {
    receive(order);
    // fork: both actions run concurrently
    CompletableFuture<Void> pick = CompletableFuture.runAsync(() -> pickItems(order));
    CompletableFuture<Void> invoice = CompletableFuture.runAsync(() -> sendInvoice(order));
    CompletableFuture.allOf(pick, invoice).get();   // join: wait for both
    if (order.isPaid()) {                           // decision [paid]
        ship(order);
    } else {                                        // [else]
        cancel(order);
    }
}`,
        python: `async def process_order(order: Order) -> None:
    receive(order)
    # fork … join: run both, wait for both
    await asyncio.gather(pick_items(order), send_invoice(order))
    if order.is_paid:          # decision [paid]
        ship(order)
    else:                      # [else]
        cancel(order)`,
        typescript: `async function processOrder(order: Order): Promise<void> {
  receive(order);
  // fork … join: run both, wait for both
  await Promise.all([pickItems(order), sendInvoice(order)]);
  if (order.paid) {            // decision [paid]
    ship(order);
  } else {                     // [else]
    cancel(order);
  }
}`,
      },
    }],
  },

  stateMachine: {
    intro: 'A state machine is usually implemented with an enumeration of the states and one method per trigger: it checks the current state and the guard, runs exit / effect / entry and changes the state.',
    snippets: [{
      caption: 'The example: Idle –start [ready] / init()→ Running (entry / startMotor, exit / stopMotor) ⇄ Paused',
      code: {
        java: `enum State { IDLE, RUNNING, PAUSED, FINAL }

class Machine {
    private State state = State.IDLE;                 // initial → Idle

    void start() {                                    // trigger start
        if (state == State.IDLE && ready()) {         // [ready]
            init();                                   // effect / init()
            enterRunning();
        }
    }

    void pause()  { if (state == State.RUNNING) { stopMotor(); state = State.PAUSED; } }   // exit / stopMotor
    void resume() { if (state == State.PAUSED) enterRunning(); }
    void stop()   { if (state == State.RUNNING) { stopMotor(); state = State.IDLE; } }
    void shutdown() { if (state == State.RUNNING) { stopMotor(); state = State.FINAL; } }

    private void enterRunning() { state = State.RUNNING; startMotor(); }   // entry / startMotor
}`,
        python: `class State(Enum):
    IDLE = auto()
    RUNNING = auto()
    PAUSED = auto()
    FINAL = auto()


class Machine:
    def __init__(self) -> None:
        self.state = State.IDLE                        # initial → Idle

    def start(self) -> None:                           # trigger start
        if self.state is State.IDLE and self.ready():  # [ready]
            self.init()                                # effect / init()
            self._enter_running()

    def pause(self) -> None:
        if self.state is State.RUNNING:
            self.stop_motor()                          # exit / stopMotor
            self.state = State.PAUSED

    def resume(self) -> None:
        if self.state is State.PAUSED:
            self._enter_running()

    def _enter_running(self) -> None:
        self.state = State.RUNNING
        self.start_motor()                             # entry / startMotor`,
        typescript: `type State = 'Idle' | 'Running' | 'Paused' | 'Final';

class Machine {
  private state: State = 'Idle';                   // initial → Idle

  start(): void {                                  // trigger start
    if (this.state === 'Idle' && this.ready()) {   // [ready]
      this.init();                                 // effect / init()
      this.enterRunning();
    }
  }

  pause(): void {
    if (this.state === 'Running') { this.stopMotor(); this.state = 'Paused'; }   // exit / stopMotor
  }

  resume(): void {
    if (this.state === 'Paused') this.enterRunning();
  }

  private enterRunning(): void {
    this.state = 'Running';
    this.startMotor();                             // entry / startMotor
  }
}`,
      },
    }],
  },

  sequence: {
    intro: 'Each synchronous message is a method call on the target object, a reply is its return value, an asynchronous message a call that does not wait. Fragments become control structures: alt → if / else, opt → if, loop → a loop.',
    snippets: [{
      caption: 'The example: c → s: login(user); opt [not cached] s → db: query(), rows; token; s → c: notify()',
      code: {
        java: `// in Client (c)
Token token = server.login(user);       // synchronous call; the reply is "token"

// in Server (s)
Token login(User user) {
    Rows rows = cache.get(user);
    if (rows == null) {                 // opt [not cached]
        rows = db.query(user);          // s → db: query(), reply "rows"
    }
    client.notify();                    // s → c: notify()
    return new Token(rows);             // reply "token"
}

// an asynchronous message would not wait:
CompletableFuture.runAsync(() -> client.notify());`,
        python: `# in Client (c)
token = server.login(user)           # synchronous call; the reply is "token"

# in Server (s)
def login(self, user: User) -> Token:
    rows = self.cache.get(user)
    if rows is None:                 # opt [not cached]
        rows = self.db.query(user)   # s → db: query(), reply "rows"
    self.client.notify()             # s → c: notify()
    return Token(rows)               # reply "token"

# an asynchronous message would not wait:
asyncio.create_task(client.notify())`,
        typescript: `// in Client (c)
const token = server.login(user);     // synchronous call; the reply is "token"

// in Server (s)
login(user: User): Token {
  let rows = this.cache.get(user);
  if (rows === undefined) {           // opt [not cached]
    rows = this.db.query(user);       // s → db: query(), reply "rows"
  }
  this.client.notify();               // s → c: notify()
  return new Token(rows);             // reply "token"
}

// an asynchronous message would not wait:
void client.notify();`,
      },
    }],
  },

  communication: {
    intro: 'The numbers give the order of the calls along the links. Nested numbers (1.1) mark a call made while handling message 1.',
    snippets: [{
      caption: 'The example: 1: login(user) c → s, 2: query() s → db, 3: notify() s → c',
      code: {
        java: `// in Client
server.login(user);        // 1: login(user)

// in Server
void login(User user) {
    db.query(user);        // 2: query()
    client.notify();       // 3: notify()
}`,
        python: `# in Client
server.login(user)         # 1: login(user)

# in Server
def login(self, user: User) -> None:
    self.db.query(user)    # 2: query()
    self.client.notify()   # 3: notify()`,
        typescript: `// in Client
server.login(user);        // 1: login(user)

// in Server
login(user: User): void {
  this.db.query(user);     // 2: query()
  this.client.notify();    // 3: notify()
}`,
      },
    }],
  },

  timing: {
    intro: 'A timing diagram is a specification of time behaviour; code usually checks or produces it with timers and timestamps.',
    snippets: [{
      caption: 'door: Closed → Open for 120 ms → Closed',
      code: {
        java: `door.setState(DoorState.OPEN);
scheduler.schedule(() -> door.setState(DoorState.CLOSED), 120, TimeUnit.MILLISECONDS);`,
        python: `door.state = DoorState.OPEN
loop.call_later(0.120, lambda: setattr(door, "state", DoorState.CLOSED))`,
        typescript: `door.state = 'Open';
setTimeout(() => { door.state = 'Closed'; }, 120);`,
      },
    }],
  },

  interactionOverview: {
    intro: 'Each interaction use (ref) is one function that runs that interaction; the control flow between them is ordinary program flow.',
    snippets: [{
      caption: 'ref Authenticate → [ok] ref Place order / [failed] end',
      code: {
        java: `void checkout(User user, Cart cart) {
    if (!authenticate(user)) {      // ref Authenticate, decision [failed]
        return;                     // final node
    }
    placeOrder(user, cart);         // [ok] ref Place order
}`,
        python: `def checkout(user: User, cart: Cart) -> None:
    if not authenticate(user):      # ref Authenticate, [failed]
        return
    place_order(user, cart)         # [ok] ref Place order`,
        typescript: `function checkout(user: User, cart: Cart): void {
  if (!authenticate(user)) return;  // ref Authenticate, [failed]
  placeOrder(user, cart);           // [ok] ref Place order
}`,
      },
    }],
  },

  flowchart: {
    intro: 'The generator turns the flowchart into structured code: a decision with a line back becomes a loop, the other decisions become if / else.',
    generated: true,
    snippets: [],
  },

  structogram: {
    intro: 'Every block type corresponds to one control structure, so a structogram translates line by line.',
    generated: true,
    snippets: [{
      caption: 'Block types and their code',
      code: {
        java: `x = x + 1;                          // Statement      x := x + 1
sort(list);                         // Call           sort(list)
if (x > 0) { … } else { … }         // If / else      x > 0
switch (choice) { case 1 -> …; default -> …; }   // Case selection
while (i < n) { … }                 // While loop     while i < n
for (int i = 1; i <= n; i++) { … }  // Counting loop  for i := 1 to n
do { … } while (!(i >= n));         // Do-while       until i >= n
while (true) { … if (done) break; } // Endless loop + Exit`,
        python: `x = x + 1                           # Statement      x := x + 1
sort(lst)                           # Call
if x > 0: ... else: ...             # If / else
match choice: case 1: ... case _: ...   # Case selection
while i < n: ...                    # While loop
for i in range(1, n + 1): ...       # Counting loop  for i := 1 to n
while True:                         # Do-while       until i >= n
    ...
    if i >= n: break`,
        typescript: `x = x + 1;                           // Statement      x := x + 1
sort(list);                          // Call
if (x > 0) { … } else { … }          // If / else
switch (choice) { case 1: …; break; default: … }   // Case selection
while (i < n) { … }                  // While loop
for (let i = 1; i <= n; i++) { … }   // Counting loop  for i := 1 to n
do { … } while (!(i >= n));          // Do-while       until i >= n
for (;;) { … if (done) break; }      // Endless loop + Exit`,
      },
    }],
  },

  er: {
    intro: 'The model becomes tables. The SQL below is generated from the example model; [[ersql]] explains the rules.',
    generated: true,
    snippets: [],
  },
};

// ---------------------------------------------------------------------------- short examples per concept

/** A few lines of code for one element or relationship kind, shown under it in the documentation. */
export type ConceptCode = { kinds: DiagramKind[]; code: Partial<Record<SnippetLang, string>> };

const STRUCTURE: DiagramKind[] = ['class', 'package', 'component', 'compositeStructure', 'deployment', 'profile', 'object'];

/** Element kinds: classifier kinds (class, interface, …) and element kinds (action, state, entity, …). */
export const ELEMENT_CODE: Record<string, ConceptCode> = {
  class: { kinds: STRUCTURE, code: {
    java: `public class Customer {
    private String name;                              // - name : String
    public String getName() { return name; }          // + getName() : String
}`,
    csharp: `public class Customer
{
    private string name = "";                         // - name : String
    public string GetName() => name;                  // + getName() : String
}`,
    python: `class Customer:
    def __init__(self, name: str) -> None:
        self.__name = name                            # - name : String

    def get_name(self) -> str:                        # + getName() : String
        return self.__name`,
    typescript: `class Customer {
  private name = '';                                  // - name : String
  getName(): string { return this.name; }             // + getName() : String
}`,
    rust: `pub struct Customer {
    name: String,                                     // - name : String
}

impl Customer {
    pub fn get_name(&self) -> &str { &self.name }     // + getName() : String
}`,
  } },
  interface: { kinds: STRUCTURE, code: {
    java: `public interface Drawable {
    void draw(Canvas ctx);
}`,
    csharp: `public interface IDrawable
{
    void Draw(Canvas ctx);
}`,
    python: `class Drawable(ABC):
    @abstractmethod
    def draw(self, ctx: Canvas) -> None: ...`,
    typescript: `interface Drawable {
  draw(ctx: Canvas): void;
}`,
    rust: `pub trait Drawable {
    fn draw(&self, ctx: &mut Canvas);
}`,
  } },
  enumeration: { kinds: [...STRUCTURE, 'profile'], code: {
    java: 'public enum Color { RED, GREEN, BLUE }',
    csharp: 'public enum Color { Red, Green, Blue }',
    python: `class Color(Enum):
    RED = auto()
    GREEN = auto()
    BLUE = auto()`,
    typescript: 'enum Color { Red, Green, Blue }',
    rust: 'pub enum Color { Red, Green, Blue }',
  } },
  dataType: { kinds: STRUCTURE, code: {
    java: 'public record Point(double x, double y) { }      // compared by value',
    csharp: 'public readonly record struct Point(double X, double Y);',
    python: `@dataclass(frozen=True)
class Point:
    x: float
    y: float`,
    typescript: 'type Point = Readonly<{ x: number; y: number }>;',
    rust: `#[derive(Clone, Copy, PartialEq)]
pub struct Point { pub x: f64, pub y: f64 }`,
  } },
  primitiveType: { kinds: STRUCTURE, code: {
    java: `// UML Integer, Real, Boolean, String → the built-in types
int quantity;
double price;
boolean paid;
String name;

// an own primitive type (no structure, compared by value)
public record Percent(double value) { }`,
    csharp: `// UML Integer, Real, Boolean, String → the built-in types
int quantity;
double price;
bool paid;
string name;

// an own primitive type
public readonly record struct Percent(double Value);`,
    python: `# UML Integer, Real, Boolean, String → the built-in types
quantity: int
price: float
paid: bool
name: str

Percent = NewType("Percent", float)   # an own primitive type`,
    typescript: `// UML Integer, Real, Boolean, String → the built-in types
let quantity: number;
let price: number;
let paid: boolean;
let name: string;

type Percent = number & { readonly __brand: 'Percent' };   // an own primitive type`,
    rust: `// UML Integer, Real, Boolean, String → the built-in types
let quantity: i64;
let price: f64;
let paid: bool;
let name: String;

pub struct Percent(pub f64);   // an own primitive type (newtype)`,
  } },
  note: { kinds: ['class', 'package', 'object', 'component', 'deployment', 'compositeStructure', 'profile', 'useCase', 'activity', 'stateMachine', 'sequence', 'communication', 'timing', 'interactionOverview', 'flowchart', 'structogram', 'er'], code: {
    java: `/** total = sum of all OrderLine.subtotal() */   // a note becomes a comment
double total() { … }`,
    csharp: `/// <summary>total = sum of all OrderLine.subtotal()</summary>
double Total() { … }`,
    python: `def total(self) -> float:
    """total = sum of all OrderLine.subtotal()"""   # a note becomes a docstring`,
    typescript: `/** total = sum of all OrderLine.subtotal() */   // a note becomes a comment
total(): number { … }`,
    rust: `/// total = sum of all OrderLine.subtotal()
fn total(&self) -> f64 { … }`,
    sql: `-- a note becomes a comment
COMMENT ON TABLE Exam IS 'An exam belongs to exactly one course';`,
    yaml: `# a note becomes a comment in the configuration`,
  } },
  package: { kinds: ['class', 'package', 'component', 'deployment', 'profile', 'useCase'], code: {
    java: `package shop.domain;              // the class lies in package domain (inside shop)

public class Order { }`,
    csharp: `namespace Shop.Domain;             // package domain inside shop

public class Order { }`,
    python: `# file shop/domain/order.py – package = folder with __init__.py
class Order:
    pass`,
    typescript: `// file shop/domain/Order.ts – package = folder / module
export class Order { }`,
    rust: `pub mod domain {                    // package domain
    pub struct Order;
}`,
  } },
  component: { kinds: ['component', 'deployment'], code: {
    java: `// module-info.java: the component and its provided interface
module shop.orders {
    exports shop.orders.api;          // provided: only the API package is visible
    requires shop.payment;            // required component
}`,
    csharp: `// a component = an assembly (project); only public types form its interface
public interface IOrders { Order Place(Cart cart); }
internal class OrderService : IOrders { … }   // hidden inside the component`,
    python: `# shop/orders/__init__.py: the component's interface
from .api import IOrders
from .service import OrderService

__all__ = ["IOrders", "OrderService"]   # everything else stays internal`,
    typescript: `// orders/index.ts: the component's interface
export type { IOrders } from './IOrders';
export { OrderService } from './OrderService';   // other files stay internal`,
    rust: `// a component = a crate; pub items form its interface
pub trait Orders { fn place(&self, cart: Cart) -> Order; }
pub struct OrderService;            // private items stay inside the crate`,
  } },
  port: { kinds: ['component', 'compositeStructure'], code: {
    java: `class Car {
    private final Socket powerPort = new Socket();   // port p : Power – the only way in
    public Socket power() { return powerPort; }
}`,
    python: `class Car:
    def __init__(self) -> None:
        self.power = Socket()          # port p : Power`,
    typescript: `class Car {
  readonly power = new Socket();       // port p : Power
}`,
  } },
  collaboration: { kinds: ['compositeStructure'], code: {
    java: `// collaboration Observer: roles subject and observer working together
interface Observer { void update(); }
class Subject { private final List<Observer> observers = new ArrayList<>(); }`,
    python: `# collaboration Observer: roles subject and observer
class Observer(Protocol):
    def update(self) -> None: ...`,
    typescript: `// collaboration Observer: roles subject and observer
interface Observer { update(): void; }`,
  } },
  stereotype: { kinds: ['profile'], code: {
    java: `@Retention(RetentionPolicy.RUNTIME)
@interface Entity {                  // «stereotype» Entity
    String table();                  // tag definition table : String
}`,
    csharp: `[AttributeUsage(AttributeTargets.Class)]
class EntityAttribute : Attribute    // «stereotype» Entity
{
    public string Table { get; set; } = "";   // tag definition
}`,
    python: `def entity(table: str):              # «stereotype» Entity, tag table
    def apply(cls):
        cls.__table__ = table
        return cls
    return apply`,
    typescript: `function Entity(table: string): ClassDecorator {   // «stereotype» Entity
  return target => { (target as any).table = table; };
}`,
  } },
  actor: { kinds: ['useCase'], code: {
    java: `enum Role { CUSTOMER, CLERK }           // actors = roles of the users

if (!user.hasRole(Role.CLERK)) throw new AccessDeniedException("ship order");`,
    python: `class Role(Enum):                        # actors = roles of the users
    CUSTOMER = auto()
    CLERK = auto()`,
    typescript: "type Role = 'customer' | 'clerk';        // actors = roles of the users",
  } },
  subject: { kinds: ['useCase'], code: {
    java: `public class WebShop {                    // system boundary: the use cases are its methods
    public void browseCatalog() { … }
    public Order placeOrder(Cart cart) { … }
}`,
    python: `class WebShop:                            # system boundary
    def browse_catalog(self): ...
    def place_order(self, cart): ...`,
    typescript: `class WebShop {                            // system boundary
  browseCatalog(): void { … }
  placeOrder(cart: Cart): Order { … }
}`,
  } },
  initial: { kinds: ['activity', 'interactionOverview'], code: {
    java: 'void processOrder(Order order) {             // initial node: the activity starts here',
    python: 'def process_order(order: Order) -> None:   # initial node: the activity starts here',
    typescript: 'function processOrder(order: Order): void { // initial node: the activity starts here',
  } },
  flowFinal: { kinds: ['activity'], code: {
    java: `runAsync(() -> {
    if (!inStock) return;                    // flow final: ends only this parallel branch
    pickItems();
});`,
    python: `async def pick_branch() -> None:
    if not in_stock:
        return                               # flow final: ends only this branch
    await pick_items()`,
    typescript: `const pickBranch = async () => {
  if (!inStock) return;                      // flow final: ends only this branch
  await pickItems();
};`,
  } },
  'initial@stateMachine': { kinds: ['stateMachine'], code: {
    java: 'private State state = State.IDLE;            // initial → Idle',
    python: 'self.state = State.IDLE                     # initial → Idle',
    typescript: "private state: State = 'Idle';              // initial → Idle",
  } },
  final: { kinds: ['activity', 'interactionOverview', 'stateMachine'], code: {
    java: 'return;                                       // activity final: everything ends',
    python: 'return                                       # activity final: everything ends',
    typescript: 'return;                                      // activity final: everything ends',
  } },
  objectNode: { kinds: ['activity'], code: {
    java: 'Invoice invoice = createInvoice(order);       // object node invoice : Invoice',
    python: 'invoice = create_invoice(order)              # object node invoice : Invoice',
    typescript: 'const invoice = createInvoice(order);        // object node invoice : Invoice',
  } },
  sendSignal: { kinds: ['activity'], code: {
    java: 'events.publish(new OrderShipped(order.id()));   // send signal OrderShipped',
    python: 'events.publish(OrderShipped(order.id))         # send signal OrderShipped',
    typescript: "events.emit('orderShipped', order.id);          // send signal OrderShipped",
  } },
  acceptEvent: { kinds: ['activity'], code: {
    java: 'events.subscribe(PaymentReceived.class, e -> ship(e.order()));   // accept event PaymentReceived',
    python: 'events.subscribe(PaymentReceived, lambda e: ship(e.order))     # accept event',
    typescript: "events.on('paymentReceived', e => ship(e.order));              // accept event",
  } },
  partition: { kinds: ['activity'], code: {
    java: `warehouse.pickItems(order);         // swimlane Warehouse
accounting.sendInvoice(order);      // swimlane Accounting`,
    python: `warehouse.pick_items(order)         # swimlane Warehouse
accounting.send_invoice(order)      # swimlane Accounting`,
    typescript: `warehouse.pickItems(order);         // swimlane Warehouse
accounting.sendInvoice(order);      // swimlane Accounting`,
  } },
  history: { kinds: ['stateMachine'], code: {
    java: `private State lastSubstate = State.RUNNING;    // history H: remember the last sub-state
void resume() { state = lastSubstate; }`,
    python: `def resume(self) -> None:
    self.state = self.last_substate      # history H`,
    typescript: `resume(): void { this.state = this.lastSubstate; }   // history H`,
  } },
  terminate: { kinds: ['stateMachine'], code: {
    java: 'throw new IllegalStateException("terminated"); // terminate: the object is destroyed',
    python: 'raise SystemExit("terminated")                # terminate',
    typescript: "throw new Error('terminated');                // terminate",
  } },
  fragment: { kinds: ['sequence'], code: {
    java: `if (!cache.contains(user)) { rows = db.query(user); }   // opt [not cached]
for (Item i : cart.items()) { stock.reserve(i); }        // loop [for each item]`,
    python: `if user not in cache:              # opt [not cached]
    rows = db.query(user)
for item in cart.items:            # loop [for each item]
    stock.reserve(item)`,
    typescript: `if (!cache.has(user)) rows = db.query(user);   // opt [not cached]
for (const item of cart.items) stock.reserve(item);   // loop [for each item]`,
  } },
  interactionUse: { kinds: ['sequence', 'interactionOverview'], code: {
    java: 'authenticate(user);                           // ref Authenticate: another interaction',
    python: 'authenticate(user)                           # ref Authenticate',
    typescript: 'authenticate(user);                          // ref Authenticate',
  } },
  timingLifeline: { kinds: ['timing'], code: {
    java: `door.setState(DoorState.OPEN);
scheduler.schedule(() -> door.setState(DoorState.CLOSED), 120, MILLISECONDS);   // Open 120 ms`,
    python: `door.state = DoorState.OPEN
loop.call_later(0.120, lambda: setattr(door, "state", DoorState.CLOSED))`,
    typescript: `door.state = 'Open';
setTimeout(() => { door.state = 'Closed'; }, 120);   // Open for 120 ms`,
  } },
  artifact: { kinds: ['component', 'deployment'], code: {
    yaml: `# an artifact is a file: the build produces it, the deployment copies it
# Maven: mvn package → target/orders.jar
volumes:
  - ./target/orders.jar:/app/orders.jar`,
  } },
  node: { kinds: ['deployment'], code: {
    yaml: `services:
  app:                 # node AppServer
    image: tomcat:10   # «executionEnvironment» Tomcat`,
  } },
  loopEnd: { kinds: ['flowchart'], code: {
    java: `while (i <= n) {      // loop start
    …
}                     // loop end`,
    python: `while i <= n:         # loop start
    ...                   # loop end = end of the indented block`,
    typescript: `while (i <= n) {      // loop start
  …
}                     // loop end`,
  } },
  structogram: { kinds: ['structogram'], code: {
    java: `static void guessTheNumber() {   // one structogram = one function / method
    …
}`,
    python: `def guess_the_number() -> None:   # one structogram = one function
    ...`,
    typescript: `function guessTheNumber(): void {   // one structogram = one function
  …
}`,
  } },
  object: { kinds: ['object'], code: {
    java: 'Customer alice = new Customer("Alice");          // alice : Customer, name = "Alice"',
    python: 'alice = Customer(name="Alice")                  # alice : Customer',
    typescript: "const alice = new Customer('Alice');             // alice : Customer",
  } },
  part: { kinds: ['compositeStructure'], code: {
    java: 'private final Wheel[] w = new Wheel[4];           // part w : Wheel [4]',
    python: 'self.w = [Wheel() for _ in range(4)]            # part w : Wheel [4]',
    typescript: 'private readonly w = Array.from({ length: 4 }, () => new Wheel());   // w : Wheel [4]',
  } },
  useCase: { kinds: ['useCase'], code: {
    java: 'public Order placeOrder(Customer c, Cart cart) { … }   // use case "Place order"',
    python: 'def place_order(self, customer, cart) -> Order: ...   # use case "Place order"',
    typescript: 'placeOrder(customer: Customer, cart: Cart): Order { … }   // use case "Place order"',
  } },
  action: { kinds: ['activity'], code: {
    java: 'shipOrder(order);                                 // action "Ship order"',
    python: 'ship_order(order)                                # action "Ship order"',
    typescript: 'shipOrder(order);                                // action "Ship order"',
  } },
  decision: { kinds: ['activity', 'stateMachine', 'interactionOverview'], code: {
    java: `if (order.isPaid()) ship(order);                    // [paid]
else cancel(order);                                  // [else]`,
    python: `if order.is_paid:          # [paid]
    ship(order)
else:                      # [else]
    cancel(order)`,
    typescript: `if (order.paid) ship(order);                       // [paid]
else cancel(order);                                 // [else]`,
  } },
  fork: { kinds: ['activity', 'stateMachine', 'interactionOverview'], code: {
    java: 'CompletableFuture.allOf(runAsync(this::pickItems), runAsync(this::sendInvoice)).join();   // fork … join',
    python: 'await asyncio.gather(pick_items(), send_invoice())   # fork … join',
    typescript: 'await Promise.all([pickItems(), sendInvoice()]);   // fork … join',
  } },
  state: { kinds: ['stateMachine'], code: {
    java: `enum State { IDLE, RUNNING, PAUSED }               // one constant per state
private State state = State.IDLE;                    // initial → Idle`,
    python: `class State(Enum):                                # one member per state
    IDLE = auto()
    RUNNING = auto()`,
    typescript: "type State = 'Idle' | 'Running' | 'Paused';     // one value per state",
  } },
  lifeline: { kinds: ['sequence', 'communication'], code: {
    java: 'Server s = new Server();                          // lifeline s : Server',
    python: 's = Server()                                     # lifeline s : Server',
    typescript: 'const s = new Server();                          // lifeline s : Server',
  } },
  terminator: { kinds: ['flowchart'], code: {
    java: 'static void euclid() { … }                        // Start … End = one function',
    python: 'def euclid() -> None: ...                        # Start … End = one function',
    typescript: 'function euclid(): void { … }                    // Start … End = one function',
  } },
  process: { kinds: ['flowchart'], code: {
    java: 'sum = sum + i;                                    // sum := sum + i',
    python: 'sum = sum + i                                    # sum := sum + i',
    typescript: 'sum = sum + i;                                   // sum := sum + i',
  } },
  branch: { kinds: ['flowchart'], code: {
    java: 'if (b != 0) { … } else { … }                      // b ≠ 0?  yes / no',
    python: 'if b != 0: ...                                   # b ≠ 0?  yes / no',
    typescript: 'if (b !== 0) { … } else { … }                    // b ≠ 0?  yes / no',
  } },
  io: { kinds: ['flowchart'], code: {
    java: `int n = in.nextInt();                              // input n
System.out.println(sum);                             // output sum`,
    python: `n = int(input("n: "))                            # input n
print(sum)                                       # output sum`,
    typescript: `const n = Number(prompt('n'));                    // input n
console.log(sum);                                  // output sum`,
  } },
  subroutine: { kinds: ['flowchart'], code: {
    java: 'printSum(sum);                                    // subroutine printSum',
    python: 'print_sum(sum)                                   # subroutine printSum',
    typescript: 'printSum(sum);                                   // subroutine printSum',
  } },
  loopStart: { kinds: ['flowchart'], code: {
    java: 'while (i <= n) { … }                              // loop start … loop end',
    python: 'while i <= n: ...                                # loop start … loop end',
    typescript: 'while (i <= n) { … }                             // loop start … loop end',
  } },
  entity: { kinds: ['er'], code: { sql: `CREATE TABLE Student (
  matrNo INTEGER NOT NULL,      -- key attribute (underlined)
  name   VARCHAR(80),
  PRIMARY KEY (matrNo)
);` } },
  erRelationship: { kinds: ['er'], code: { sql: `-- n:m "attends" becomes its own table
CREATE TABLE attends (
  student_matrNo  INTEGER NOT NULL REFERENCES Student (matrNo),
  course_courseNo INTEGER NOT NULL REFERENCES Course (courseNo),
  grade DECIMAL(2,1),           -- attribute of the relationship
  PRIMARY KEY (student_matrNo, course_courseNo)
);` } },
  erAttribute: { kinds: ['er'], code: { sql: `name VARCHAR(80),             -- attribute → column
-- multivalued "phone" → own table:
CREATE TABLE Student_phone (student_matrNo INTEGER, phone VARCHAR(30), PRIMARY KEY (student_matrNo, phone));` } },
};

/** Relationship kinds. */
export const RELATIONSHIP_CODE: Record<string, ConceptCode> = {
  association: { kinds: ['class', 'component', 'compositeStructure'], code: {
    java: `class Order {
    private Customer customer;                         // Order → Customer, multiplicity 1
}
class Customer {
    private List<Order> orders = new ArrayList<>();    // Customer → Order, multiplicity *
}`,
    csharp: `class Order
{
    private Customer customer;                        // Order → Customer, multiplicity 1
}
class Customer
{
    private List<Order> orders = new();               // Customer → Order, multiplicity *
}`,
    python: `class Order:
    def __init__(self, customer: Customer) -> None:
        self.customer = customer                      # Order → Customer, multiplicity 1


class Customer:
    def __init__(self) -> None:
        self.orders: list[Order] = []                 # Customer → Order, multiplicity *`,
    typescript: `class Order {
  constructor(private customer: Customer) { }         // Order → Customer, multiplicity 1
}
class Customer {
  private orders: Order[] = [];                       // Customer → Order, multiplicity *
}`,
    rust: `pub struct Order {
    customer: Rc<Customer>,                           // Order → Customer, multiplicity 1
}
pub struct Customer {
    orders: Vec<Rc<Order>>,                           // Customer → Order, multiplicity *
}`,
  } },
  aggregation: { kinds: ['class', 'component', 'compositeStructure'], code: {
    java: `class Team {
    private final List<Person> members;
    Team(List<Person> members) { this.members = members; }   // parts come from outside
}`,
    csharp: `class Team
{
    private readonly List<Person> members;
    public Team(List<Person> members) => this.members = members;   // parts come from outside
}`,
    python: `class Team:
    def __init__(self, members: list[Person]) -> None:
        self.members = members                        # parts come from outside`,
    typescript: `class Team {
  constructor(private readonly members: Person[]) { }  // parts come from outside
}`,
    rust: `pub struct Team<'a> {
    members: Vec<&'a Person>,                         // borrowed: the people outlive the team
}`,
  } },
  composition: { kinds: ['class', 'component', 'compositeStructure'], code: {
    java: `class Order {
    private final List<OrderLine> lines = new ArrayList<>();
    void addLine(Product p, int qty) { lines.add(new OrderLine(p, qty)); }   // the whole creates its parts
}`,
    csharp: `class Order
{
    private readonly List<OrderLine> lines = new();
    public void AddLine(Product p, int qty) => lines.Add(new OrderLine(p, qty));   // the whole creates its parts
}`,
    python: `class Order:
    def __init__(self) -> None:
        self._lines: list[OrderLine] = []

    def add_line(self, p: Product, qty: int) -> None:
        self._lines.append(OrderLine(p, qty))         # the whole creates its parts`,
    typescript: `class Order {
  private readonly lines: OrderLine[] = [];
  addLine(p: Product, qty: number): void { this.lines.push(new OrderLine(p, qty)); }   // creates its parts
}`,
    rust: `pub struct Order {
    lines: Vec<OrderLine>,                            // owned: dropped together with the order
}`,
  } },
  generalization: { kinds: ['class', 'component', 'profile'], code: {
    java: 'class Circle extends Shape { }                     // Circle is a Shape',
    csharp: 'class Circle : Shape { }                           // Circle is a Shape',
    python: `class Circle(Shape):                             # Circle is a Shape
    pass`,
    typescript: 'class Circle extends Shape { }                    // Circle is a Shape',
    rust: `// Rust has no inheritance: embed the base, or use a trait
pub struct Circle { base: Shape, radius: f64 }`,
  } },
  realization: { kinds: ['class', 'component', 'compositeStructure'], code: {
    java: `class Circle implements Drawable {
    public void draw(Canvas ctx) { … }
}`,
    csharp: `class Circle : IDrawable
{
    public void Draw(Canvas ctx) { … }
}`,
    python: `class Circle(Drawable):
    def draw(self, ctx: Canvas) -> None: ...`,
    typescript: `class Circle implements Drawable {
  draw(ctx: Canvas): void { … }
}`,
    rust: `impl Drawable for Circle {
    fn draw(&self, ctx: &mut Canvas) { … }
}`,
  } },
  dependency: { kinds: ['class', 'component', 'compositeStructure', 'package', 'object'], code: {
    java: `class InvoicePrinter {
    void print(Order order) { … }                       // Order is only a parameter
}`,
    csharp: `class InvoicePrinter
{
    public void Print(Order order) { … }               // Order is only a parameter
}`,
    python: `class InvoicePrinter:
    def print(self, order: Order) -> None: ...        # Order is only a parameter`,
    typescript: `class InvoicePrinter {
  print(order: Order): void { … }                     // Order is only a parameter
}`,
    rust: `impl InvoicePrinter {
    pub fn print(&self, order: &Order) { … }          // Order is only a parameter
}`,
  } },
  usage: { kinds: ['class', 'component', 'compositeStructure', 'package'], code: {
    java: `void save(Order o) {
    Database db = Database.connect();                  // «use» Database
    db.insert(o);
}`,
    csharp: `void Save(Order o)
{
    var db = Database.Connect();                      // «use» Database
    db.Insert(o);
}`,
    python: `def save(self, o: Order) -> None:
    db = Database.connect()                           # «use» Database
    db.insert(o)`,
    typescript: `save(o: Order): void {
  const db = Database.connect();                      // «use» Database
  db.insert(o);
}`,
    rust: `fn save(o: &Order) {
    let db = Database::connect();                     // «use» Database
    db.insert(o);
}`,
  } },
  containment: { kinds: ['class', 'package', 'component'], code: {
    java: `class Graph {
    static class Node { }                              // Node is nested in Graph (⊕ at Graph)
}`,
    csharp: `class Graph
{
    public class Node { }                             // nested in Graph
}`,
    python: `class Graph:
    class Node:                                       # nested in Graph
        pass`,
    typescript: `class Graph { }
namespace Graph { export class Node { } }            // nested in Graph`,
    rust: `mod graph {
    pub struct Node;                                  // Node lives inside graph
}`,
  } },
  'association@useCase': { kinds: ['useCase'], code: {
    java: `@RolesAllowed("CUSTOMER")                  // actor Customer — use case "Place order"
public Order placeOrder(Cart cart) { … }`,
    python: `@requires_role("customer")                 # actor Customer — "Place order"
def place_order(self, cart): ...`,
    typescript: `placeOrder(user: User, cart: Cart): Order {   // actor Customer — "Place order"
  if (!user.roles.includes('customer')) throw new Error('forbidden');
  …
}`,
  } },
  communicationPath: { kinds: ['deployment'], code: {
    yaml: `services:
  app:
    networks: [backend]     # communication path AppServer — DbServer
  db:
    networks: [backend]
networks:
  backend: {}`,
  } },
  deployment: { kinds: ['deployment'], code: {
    yaml: `services:
  app:
    image: tomcat:10
    volumes:
      - ./shop.war:/usr/local/tomcat/webapps/shop.war   # «deploy» shop.war → AppServer`,
  } },
  flow: { kinds: ['flowchart'], code: {
    java: `sum = sum + i;
i = i + 1;                                  // flow line: the next statement`,
    python: `sum = sum + i
i = i + 1                                   # flow line: the next statement`,
    typescript: `sum = sum + i;
i = i + 1;                                  // flow line: the next statement`,
  } },
  link: { kinds: ['object'], code: {
    java: 'alice.addOrder(o1);                               // link alice — o1',
    python: 'alice.orders.append(o1)                          # link alice — o1',
    typescript: 'alice.orders.push(o1);                           // link alice — o1',
  } },
  connector: { kinds: ['compositeStructure', 'component'], code: {
    java: 'e.connect(w);                                     // connector e — w ("axle")',
    python: 'self.e.connect(self.w)                           # connector e — w',
    typescript: 'this.e.connect(this.w);                          // connector e — w',
  } },
  include: { kinds: ['useCase'], code: {
    java: `Order placeOrder(Cart cart) {
    Order o = create(cart);
    pay(o);                                            // «include» Pay: always
    return o;
}`,
    python: `def place_order(self, cart):
    order = self._create(cart)
    self.pay(order)                                   # «include» Pay: always
    return order`,
    typescript: `placeOrder(cart: Cart): Order {
  const o = this.create(cart);
  this.pay(o);                                        // «include» Pay: always
  return o;
}`,
  } },
  extend: { kinds: ['useCase'], code: {
    java: 'if (voucherEntered) applyVoucher(cart);           // «extend» Apply voucher: optional',
    python: 'if voucher_entered: apply_voucher(cart)          # «extend» Apply voucher: optional',
    typescript: 'if (voucherEntered) applyVoucher(cart);          // «extend» Apply voucher: optional',
  } },
  controlFlow: { kinds: ['activity', 'interactionOverview'], code: {
    java: `receiveOrder(order);
shipOrder(order);                                    // control flow: the next step`,
    python: `receive_order(order)
ship_order(order)                                    # control flow: the next step`,
    typescript: `receiveOrder(order);
shipOrder(order);                                    // control flow: the next step`,
  } },
  objectFlow: { kinds: ['activity'], code: {
    java: `Invoice invoice = createInvoice(order);
send(invoice);                                       // the object flows to the next action`,
    python: `invoice = create_invoice(order)
send(invoice)                                        # the object flows on`,
    typescript: `const invoice = createInvoice(order);
send(invoice);                                       // the object flows on`,
  } },
  transition: { kinds: ['stateMachine'], code: {
    java: `if (state == State.IDLE && ready()) {             // start [ready] / init()
    init();
    state = State.RUNNING;
}`,
    python: `if self.state is State.IDLE and self.ready():     # start [ready] / init()
    self.init()
    self.state = State.RUNNING`,
    typescript: `if (this.state === 'Idle' && this.ready()) {     // start [ready] / init()
  this.init();
  this.state = 'Running';
}`,
  } },
  message: { kinds: ['sequence', 'communication'], code: {
    java: 'Token token = server.login(user);                 // synchronous message + reply',
    python: 'token = server.login(user)                       # synchronous message + reply',
    typescript: 'const token = server.login(user);                // synchronous message + reply',
  } },
  extension: { kinds: ['profile'], code: {
    java: `@Target(ElementType.TYPE)                          // «Entity» extends the metaclass Class
@interface Entity { String table(); }`,
    python: `def entity(table: str):                          # «Entity» extends Class
    def apply(cls):
        cls.__table__ = table
        return cls
    return apply`,
    typescript: `function Entity(table: string): ClassDecorator {  // «Entity» extends Class
  return target => Reflect.defineMetadata('table', table, target);
}`,
  } },
  erLink: { kinds: ['er'], code: { sql: `-- 1:n "teaches": the key of Professor goes into Course
professor_persNo INTEGER NOT NULL REFERENCES Professor (persNo)` } },
};
