/**
 * C# versions of the design pattern and design principle examples. Every example is a complete program
 * (top-level statements first, then the types) that builds without warnings on .NET 8+ and runs.
 */

/** Pattern id → C# example. */
export const PATTERN_CSHARP: Record<string, string> = {
  singleton: `Logger.Instance.Log("started");
Console.WriteLine(ReferenceEquals(Logger.Instance, Logger.Instance)); // True: always the same object

sealed class Logger
{
    private static readonly Lazy<Logger> instance = new(() => new Logger()); // created on first use, thread-safe

    private Logger() { }

    public static Logger Instance => instance.Value;

    public void Log(string msg) => Console.WriteLine(msg);
}`,

  factoryMethod: `new SeaLogistics().PlanDelivery(); // by sea
new RoadLogistics().PlanDelivery(); // by road

interface ITransport
{
    void Deliver();
}

class Truck : ITransport
{
    public void Deliver() => Console.WriteLine("by road");
}

class Ship : ITransport
{
    public void Deliver() => Console.WriteLine("by sea");
}

abstract class Logistics
{
    protected abstract ITransport CreateTransport(); // factory method

    public void PlanDelivery() => CreateTransport().Deliver();
}

class RoadLogistics : Logistics
{
    protected override ITransport CreateTransport() => new Truck();
}

class SeaLogistics : Logistics
{
    protected override ITransport CreateTransport() => new Ship();
}`,

  abstractFactory: `new App(new DarkFactory()).Show();

interface IButton
{
    void Paint();
}

interface IMenu
{
    void Open();
}

interface IUiFactory
{
    IButton CreateButton();
    IMenu CreateMenu();
}

class DarkButton : IButton
{
    public void Paint() => Console.WriteLine("dark button");
}

class DarkMenu : IMenu
{
    public void Open() => Console.WriteLine("dark menu");
}

class DarkFactory : IUiFactory
{
    public IButton CreateButton() => new DarkButton();

    public IMenu CreateMenu() => new DarkMenu();
}

class App(IUiFactory factory) // never names a concrete class
{
    private readonly IButton button = factory.CreateButton();
    private readonly IMenu menu = factory.CreateMenu();

    public void Show()
    {
        button.Paint();
        menu.Open();
    }
}`,

  builder: `var pizza = new PizzaBuilder().Size("L").Cheese().Topping("ham").Build();
Console.WriteLine(
    $"{pizza.Size} pizza, cheese: {pizza.Cheese}, toppings: {string.Join(", ", pizza.Toppings)}"
);

record Pizza(string Size, bool Cheese, IReadOnlyList<string> Toppings);

class PizzaBuilder
{
    private string size = "M";
    private bool cheese;
    private readonly List<string> toppings = [];

    public PizzaBuilder Size(string s)
    {
        size = s;
        return this;
    }

    public PizzaBuilder Cheese()
    {
        cheese = true;
        return this;
    }

    public PizzaBuilder Topping(string t)
    {
        toppings.Add(t);
        return this;
    }

    public Pizza Build() => new(size, cheese, toppings.ToList());
}`,

  prototype: `var template = new Circle(10, 10, 5);

// a copy that differs only in X
var another = template with { X = 50 };
Console.WriteLine($"{template} / {another}");

record Circle(int X, int Y, int Radius); // records are cloned with "with"`,

  adapter: `IThermometer t = new SensorAdapter(new FahrenheitSensor());
Console.WriteLine(t.Celsius().ToString("F1")); // 37.0

// Target
interface IThermometer
{
    double Celsius();
}

// Adaptee (library)
class FahrenheitSensor
{
    public double ReadF() => 98.6;
}

class SensorAdapter(FahrenheitSensor sensor) : IThermometer // Adapter
{
    public double Celsius() => (sensor.ReadF() - 32) * 5 / 9;
}`,

  composite: `var root = new Folder();
root.Add(new FileNode(10));
var sub = new Folder();
sub.Add(new FileNode(5));
sub.Add(new FileNode(7));
root.Add(sub);
Console.WriteLine(root.Size()); // 22

interface INode
{
    long Size();
}

// Leaf
class FileNode(long bytes) : INode
{
    public long Size() => bytes;
}

class Folder : INode // Composite
{
    private readonly List<INode> children = [];

    public void Add(INode n) => children.Add(n);

    public long Size() => children.Sum(c => c.Size()); // forwards to the children
}`,

  decorator: `ICoffee c = new Milk(new Milk(new Espresso()));
Console.WriteLine($"{c.Text()} costs {c.Cost()}"); // espresso + milk + milk costs 3.0

interface ICoffee
{
    decimal Cost();
    string Text();
}

class Espresso : ICoffee
{
    public decimal Cost() => 2.0m;

    public string Text() => "espresso";
}

class Milk(ICoffee inner) : ICoffee // Decorator: wraps another coffee
{
    public decimal Cost() => inner.Cost() + 0.5m;

    public string Text() => inner.Text() + " + milk";
}`,

  facade: `new HomeCinema().WatchMovie("Metropolis");

class Projector
{
    public void On() => Console.WriteLine("projector on");
}

class Amplifier
{
    public void SetVolume(int v) => Console.WriteLine($"volume {v}");
}

class Player
{
    public void Play(string title) => Console.WriteLine($"playing {title}");
}

class HomeCinema // Facade
{
    private readonly Projector projector = new();
    private readonly Amplifier amplifier = new();
    private readonly Player player = new();

    public void WatchMovie(string title)
    {
        projector.On();
        amplifier.SetVolume(5);
        player.Play(title);
    }
}`,

  proxy: `IImage image = new LazyImage("photo.png");
image.Show();
image.Show(); // loaded only once

interface IImage
{
    void Show();
}

class RealImage : IImage
{
    public RealImage(string file) => Console.WriteLine($"loading {file}"); // expensive

    public void Show() => Console.WriteLine("showing");
}

class LazyImage(string file) : IImage // Proxy
{
    private RealImage? real;

    public void Show() => (real ??= new RealImage(file)).Show(); // created on first use
}`,

  bridge: `new Circle(new SvgRenderer(), 5).Draw();
new Circle(new TextRenderer(), 5).Draw();

// Implementor
interface IRenderer
{
    void DrawCircle(double r);
}

class SvgRenderer : IRenderer
{
    public void DrawCircle(double r) => Console.WriteLine($"<circle r='{r}'/>");
}

class TextRenderer : IRenderer
{
    public void DrawCircle(double r) => Console.WriteLine($"circle of radius {r}");
}

abstract class Shape(IRenderer renderer) // Abstraction
{
    protected IRenderer Renderer { get; } = renderer;
    public abstract void Draw();
}

class Circle(IRenderer renderer, double radius) : Shape(renderer) // RefinedAbstraction
{
    public override void Draw() => Renderer.DrawCircle(radius);
}`,

  flyweight: `var factory = new TreeFactory();
var forest = Enumerable
    .Range(0, 100_000)
    .Select(i => new Tree(i % 1000, i / 1000, factory.Get("oak", "oak.png")))
    .ToList();
Console.WriteLine(
    $"{forest.Count} trees share {factory.Count} tree type ({forest[0].Type.Name})"
);

record TreeType(string Name, string Texture); // flyweight: shared, immutable

record Tree(int X, int Y, TreeType Type); // extrinsic state + shared reference

class TreeFactory
{
    private readonly Dictionary<string, TreeType> types = [];
    public int Count => types.Count;

    public TreeType Get(string name, string texture)
    {
        if (!types.TryGetValue(name, out var t))
            types[name] = t = new TreeType(name, texture);
        return t;
    }
}`,

  iterator: `foreach (var n in new Countdown(3))
    Console.WriteLine(n); // 3 2 1

class Countdown(int from) : IEnumerable<int> // aggregate
{
    public IEnumerator<int> GetEnumerator() // the iterator, generated by yield
    {
        for (var n = from; n > 0; n--)
            yield return n;
    }

    System.Collections.IEnumerator System.Collections.IEnumerable.GetEnumerator() =>
        GetEnumerator();
}`,

  chainOfResponsibility: `var chain = new Approver("team lead", 1000, new Approver("director", 10000, null));
chain.Approve(5000); // director approves 5000

class Approver(string name, decimal limit, Approver? next)
{
    public void Approve(decimal amount)
    {
        if (amount <= limit)
            Console.WriteLine($"{name} approves {amount}");
        else if (next is not null)
            next.Approve(amount); // pass it on
        else
            Console.WriteLine($"nobody may approve {amount}");
    }
}`,

  mediator: `var dialog = new SignupDialog();
dialog.Newsletter.Toggle(); // the checkbox only tells the mediator
Console.WriteLine($"email field enabled: {dialog.Email.Enabled}");

// Mediator
interface IDialog
{
    void Changed(object sender);
}

class CheckBox(IDialog dialog) // colleague
{
    public bool Checked { get; private set; }

    public void Toggle()
    {
        Checked = !Checked;
        dialog.Changed(this);
    }
}

class TextField
{
    public bool Enabled { get; set; }
}

class SignupDialog : IDialog // ConcreteMediator
{
    public CheckBox Newsletter { get; }
    public TextField Email { get; } = new();

    public SignupDialog() => Newsletter = new CheckBox(this);

    public void Changed(object sender)
    {
        if (sender == Newsletter)
            Email.Enabled = Newsletter.Checked; // the rule lives here
    }
}`,

  memento: `var editor = new Editor();
var history = new Stack<Editor.Snapshot>(); // Caretaker
editor.Type("Hello");
history.Push(editor.Save());
editor.Type(" world");
editor.Restore(history.Pop());
Console.WriteLine(editor.Text); // Hello

class Editor // Originator
{
    public string Text { get; private set; } = "";

    public void Type(string s) => Text += s;

    public Snapshot Save() => new(Text);

    public void Restore(Snapshot s) => Text = s.State;

    public sealed record Snapshot(string State); // Memento (immutable)
}`,

  visitor: `IShape[] shapes = [new Circle(1), new Square(2)];
var area = new AreaVisitor();
Console.WriteLine(shapes.Sum(s => s.Accept(area)).ToString("F2"));

interface IShapeVisitor<TResult>
{
    TResult VisitCircle(Circle c);
    TResult VisitSquare(Square s);
}

interface IShape
{
    TResult Accept<TResult>(IShapeVisitor<TResult> v);
}

// double dispatch
record Circle(double R) : IShape
{
    public TResult Accept<TResult>(IShapeVisitor<TResult> v) => v.VisitCircle(this);
}

record Square(double A) : IShape
{
    public TResult Accept<TResult>(IShapeVisitor<TResult> v) => v.VisitSquare(this);
}

class AreaVisitor : IShapeVisitor<double> // a new operation, shapes unchanged
{
    public double VisitCircle(Circle c) => Math.PI * c.R * c.R;

    public double VisitSquare(Square s) => s.A * s.A;
}`,

  interpreter: `Expr e = new Add(new Num(2), new Var("x")); // 2 + x

// 42
Console.WriteLine(e.Eval(new Dictionary<string, int> { ["x"] = 40 }));

abstract record Expr
{
    public abstract int Eval(IReadOnlyDictionary<string, int> ctx);
}

record Num(int Value) : Expr
{
    public override int Eval(IReadOnlyDictionary<string, int> ctx) => Value;
}

record Var(string Name) : Expr
{
    public override int Eval(IReadOnlyDictionary<string, int> ctx) => ctx[Name];
}

record Add(Expr Left, Expr Right) : Expr
{
    public override int Eval(IReadOnlyDictionary<string, int> ctx) =>
        Left.Eval(ctx) + Right.Eval(ctx);
}`,

  nullObject: `new Importer(new NullLogger()).Run();
new Importer(new ConsoleLogger()).Run();

interface ILogger
{
    void Log(string msg);
}

class ConsoleLogger : ILogger
{
    public void Log(string msg) => Console.WriteLine(msg);
}

// does nothing
class NullLogger : ILogger
{
    public void Log(string msg) { }
}

class Importer(ILogger logger)
{
    public void Run() => logger.Log("importing"); // no null check
}`,

  specification: `var overdue = new Spec<Invoice>(i => i.DaysOpen > 30);
var paid = new Spec<Invoice>(i => i.Paid);
var toRemind = overdue & !paid; // combined rule
Console.WriteLine(toRemind.IsSatisfiedBy(new Invoice(false, 45))); // True

record Invoice(bool Paid, int DaysOpen);

class Spec<T>(Func<T, bool> test)
{
    public bool IsSatisfiedBy(T t) => test(t);

    public static Spec<T> operator &(Spec<T> a, Spec<T> b) =>
        new(t => a.IsSatisfiedBy(t) && b.IsSatisfiedBy(t));

    public static Spec<T> operator !(Spec<T> a) => new(t => !a.IsSatisfiedBy(t));
}`,

  state: `var order = new Order();
order.Proceed();
Console.WriteLine(order.State.Name); // paid

interface IState
{
    IState Next();
    string Name { get; }
}

class New : IState
{
    public IState Next() => new Paid();

    public string Name => "new";
}

class Paid : IState
{
    public IState Next() => new Shipped();

    public string Name => "paid";
}

class Shipped : IState
{
    public IState Next()
    {
        Console.WriteLine("already shipped");
        return this;
    }

    public string Name => "shipped";
}

class Order // Context
{
    public IState State { get; private set; } = new New();

    public void Proceed() => State = State.Next(); // the state chooses the next one
}`,

  command: `using System.Text;

var editor = new Editor();
editor.Run(new AddText("Hello"));
editor.Run(new AddText(" world"));
editor.Undo();
Console.WriteLine(editor.Doc); // Hello

interface ICommand
{
    void Execute(StringBuilder doc);
    void Undo(StringBuilder doc);
}

class AddText(string text) : ICommand
{
    public void Execute(StringBuilder doc) => doc.Append(text);

    public void Undo(StringBuilder doc) => doc.Length -= text.Length;
}

class Editor // Invoker
{
    private readonly StringBuilder doc = new();
    private readonly Stack<ICommand> history = new();
    public string Doc => doc.ToString();

    public void Run(ICommand c)
    {
        c.Execute(doc);
        history.Push(c);
    }

    public void Undo()
    {
        if (history.TryPop(out var c))
            c.Undo(doc);
    }
}`,

  templateMethod: `new CsvImporter().Run("data.csv");

abstract class Importer
{
    public void Run(string file) // template method: fixed order
    {
        foreach (var row in Parse(Read(file)))
            Console.WriteLine(row);
    }

    protected abstract IEnumerable<string> Parse(string text); // primitive operation

    private static string Read(string file) => $"a;b\\nc;d ({file})";
}

class CsvImporter : Importer
{
    protected override IEnumerable<string> Parse(string text) => text.Split('\\n');
}`,

  observer: `var station = new WeatherStation();
station.TemperatureChanged += t => Console.WriteLine($"display: {t}"); // attach
station.Temperature = 21;

class WeatherStation // Subject
{
    public event Action<int>? TemperatureChanged; // C# events are a built-in Observer
    private int temperature;
    public int Temperature
    {
        get => temperature;
        // notify
        set
        {
            temperature = value;
            TemperatureChanged?.Invoke(value);
        }
    }
}`,

  strategy: `var nav = new Navigator(new Car());
Console.WriteLine($"{nav.Eta(10)} min");
nav.Route = new Bike(); // exchanged at run time
Console.WriteLine($"{nav.Eta(10)} min");

// Strategy
interface IRoute
{
    int Minutes(int km);
}

class Car : IRoute
{
    public int Minutes(int km) => km;
}

class Bike : IRoute
{
    public int Minutes(int km) => km * 4;
}

class Navigator(IRoute route) // Context
{
    public IRoute Route { get; set; } = route;

    public int Eta(int km) => Route.Minutes(km);
}`,

  mvc: `var model = new CounterModel();
model.Changed += v => Console.WriteLine($"Count: {v}"); // View
new CounterController(model).OnClick();

class CounterModel // Model
{
    public int Value { get; private set; }
    public event Action<int>? Changed;

    // notify the views
    public void Increment()
    {
        Value++;
        Changed?.Invoke(Value);
    }
}

class CounterController(CounterModel model) // Controller
{
    public void OnClick() => model.Increment();
}`,

  ecs: `var world = new World();
var ball = world.CreateEntity();
world.Positions[ball] = new Position(0, 0);
world.Velocities[ball] = new Velocity(1, 2);
var wall = world.CreateEntity();
world.Positions[wall] = new Position(5, 0); // no Velocity: not moved
MovementSystem.Update(world, 0.5);
foreach (var (entity, p) in world.Positions)
    Console.WriteLine($"{entity}: {p}");

record struct Position(double X, double Y); // components: plain data

record struct Velocity(double Dx, double Dy);

class World
{
    private int next;
    public Dictionary<int, Position> Positions { get; } = [];
    public Dictionary<int, Velocity> Velocities { get; } = [];

    public int CreateEntity() => next++; // an entity is just an id
}

static class MovementSystem // logic for all entities with Position + Velocity
{
    public static void Update(World w, double dt)
    {
        foreach (var (e, v) in w.Velocities)
            if (w.Positions.TryGetValue(e, out var p))
                w.Positions[e] = new Position(p.X + v.Dx * dt, p.Y + v.Dy * dt);
    }
}`,

  layers: `var controller = new OrderController(new OrderService(new SqlOrderRepository()));
Console.WriteLine(controller.Show(7));

// presentation layer
class OrderController(OrderService service)
{
    public string Show(int id) => $"Order {service.Find(id).Id}";
}

// business logic layer
class OrderService(IOrderRepository repository)
{
    public Order Find(int id) => repository.FindById(id);
}

// data access layer (behind an interface)
interface IOrderRepository
{
    Order FindById(int id);
}

class SqlOrderRepository : IOrderRepository
{
    public Order FindById(int id) => new(id);
}

record Order(int Id);`,

  mvvm: `using System.ComponentModel;
using System.Runtime.CompilerServices;

var vm = new PersonViewModel();
vm.PropertyChanged += (_, e) =>
    Console.WriteLine($"{e.PropertyName} changed – save enabled: {vm.CanSave}"); // the view binds
vm.Name = "Ada";

class PersonViewModel : INotifyPropertyChanged // the interface WPF and MAUI bind to
{
    public event PropertyChangedEventHandler? PropertyChanged;
    private string name = "";
    public string Name
    {
        get => name;
        set
        {
            name = value;
            OnChanged();
        }
    }
    public bool CanSave => !string.IsNullOrWhiteSpace(Name); // presentation logic, testable

    private void OnChanged([CallerMemberName] string? property = null) =>
        PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(property));
}`,

  repository: `IOrderRepository repo = new InMemoryOrderRepository();
repo.Save(new Order(1, 42m));
Console.WriteLine(repo.FindById(1)?.Total); // 42

record Order(int Id, decimal Total);

interface IOrderRepository
{
    Order? FindById(int id);
    void Save(Order order);
}

class InMemoryOrderRepository : IOrderRepository // e.g. for tests
{
    private readonly Dictionary<int, Order> orders = [];

    public Order? FindById(int id) => orders.GetValueOrDefault(id);

    public void Save(Order order) => orders[order.Id] = order;
}`,

  unitOfWork: `var uow = new UnitOfWork();
uow.RegisterDirty("account 1");
uow.RegisterDirty("account 2");
uow.Commit(new PrintDatabase());

interface IDatabase
{
    void Begin();
    void Write(object entity);
    void Commit();
    void Rollback();
}

class UnitOfWork
{
    private readonly List<object> dirty = [];

    public void RegisterDirty(object o)
    {
        if (!dirty.Contains(o))
            dirty.Add(o);
    }

    public void Commit(IDatabase db) // all or nothing
    {
        db.Begin();
        try
        {
            dirty.ForEach(db.Write);
            db.Commit();
        }
        catch
        {
            db.Rollback();
            throw;
        }
        finally
        {
            dirty.Clear();
        }
    }
}

class PrintDatabase : IDatabase
{
    public void Begin() => Console.WriteLine("BEGIN");

    public void Write(object e) => Console.WriteLine($"UPDATE {e}");

    public void Commit() => Console.WriteLine("COMMIT");

    public void Rollback() => Console.WriteLine("ROLLBACK");
}`,

  dependencyInjection: `// composition root: the only place that knows the concrete classes
// (in ASP.NET: builder.Services.AddScoped<IMailer, SmtpMailer>();)
new Registration(new SmtpMailer()).Register("ada@example.org");

// in a test
var fake = new FakeMailer();
new Registration(fake).Register("test@example.org");
Console.WriteLine(fake.Sent.Count); // 1

interface IMailer
{
    void Send(string to, string text);
}

class SmtpMailer : IMailer
{
    public void Send(string to, string text) =>
        Console.WriteLine($"mail to {to}: {text}");
}

class FakeMailer : IMailer
{
    public List<string> Sent { get; } = [];

    public void Send(string to, string text) => Sent.Add(to);
}

class Registration(IMailer mailer) // injected, not created
{
    public void Register(string email) => mailer.Send(email, "Welcome!");
}`,

  eventBus: `var bus = new EventBus();
bus.Subscribe("order.placed", id => Console.WriteLine($"send mail for {id}"));
bus.Subscribe("order.placed", id => Console.WriteLine($"update stock for {id}"));
bus.Publish("order.placed", "A-17"); // the publisher knows neither

class EventBus
{
    private readonly Dictionary<string, List<Action<string>>> handlers = [];

    public void Subscribe(string topic, Action<string> h)
    {
        if (!handlers.TryGetValue(topic, out var list))
            handlers[topic] = list = [];
        list.Add(h);
    }

    public void Publish(string topic, string payload)
    {
        if (handlers.TryGetValue(topic, out var list))
            list.ForEach(h => h(payload));
    }
}`,

  serviceLocator: `Services.Provide<IAudio>(new ConsoleAudio()); // at start-up
Services.Get<IAudio>().Play("jump.wav"); // anywhere in the game

interface IAudio
{
    void Play(string sound);
}

class ConsoleAudio : IAudio
{
    public void Play(string sound) => Console.WriteLine($"playing {sound}");
}

static class Services // ServiceLocator
{
    private static readonly Dictionary<Type, object> services = [];

    public static void Provide<T>(T service)
        where T : class => services[typeof(T)] = service;

    public static T Get<T>()
        where T : class => (T)services[typeof(T)];
}`,

  gameLoop: `using System.Diagnostics;

double x = 0,
    speed = 120; // pixels per second
var clock = Stopwatch.StartNew();
var last = clock.Elapsed.TotalSeconds;
while (x < 600)
{
    var now = clock.Elapsed.TotalSeconds;
    var dt = now - last; // elapsed seconds
    last = now;
    // ProcessInput();
    x += speed * dt; // update: same speed on every machine
    // Render();
    Thread.Sleep(16);
}
Console.WriteLine($"reached x = {x:F0}");`,

  doubleBuffer: `var life = new Life(10);
life.Current[4] = true;
life.Step();
Console.WriteLine(string.Concat(life.Current.Select(c => c ? '#' : '.')));

class Life(int size)
{
    public bool[] Current { get; private set; } = new bool[size];
    private bool[] next = new bool[size];

    public void Step()
    {
        for (var i = 1; i < Current.Length - 1; i++)
            next[i] = (Current[i - 1] ? 1 : 0) + (Current[i + 1] ? 1 : 0) == 1; // read only the old state
        (Current, next) = (next, Current); // swap
    }
}`,

  objectPool: `var pool = new BulletPool(100);
var bullet = pool.Acquire(); // instead of new Bullet()
bullet.X = 10;
pool.Release(bullet); // back into the pool
Console.WriteLine($"{pool.Free} free");

class Bullet
{
    public double X { get; set; }
    public double Y { get; set; }
    public bool Active { get; set; }

    public void Reset()
    {
        X = Y = 0;
        Active = false;
    }
}

class BulletPool
{
    private readonly Stack<Bullet> free = new();

    public BulletPool(int size)
    {
        for (var i = 0; i < size; i++)
            free.Push(new Bullet());
    }

    public int Free => free.Count;

    public Bullet Acquire()
    {
        var b = free.Count > 0 ? free.Pop() : new Bullet();
        b.Active = true;
        return b;
    }

    public void Release(Bullet b)
    {
        b.Reset();
        free.Push(b);
    }
}`,
};

/** Caption of a design principle example → C# version. */
export const PRINCIPLE_CSHARP: Record<string, string> = {
  'One class per responsibility': `// Before: one class with three reasons to change (tax rules, layout, mail server).
// After: one responsibility each.
var invoice = new Invoice(100m);
new InvoiceMailer().Send(invoice, "ada@example.org");
Console.WriteLine(new InvoicePdf().Render(invoice).Length);

record Invoice(decimal Net)
{
    public decimal Total => Net * 1.19m;
}

class InvoicePdf
{
    public byte[] Render(Invoice i) =>
        System.Text.Encoding.UTF8.GetBytes($"total {i.Total}");
}

class InvoiceMailer
{
    public void Send(Invoice i, string to) =>
        Console.WriteLine($"sent {i.Total} to {to}");
}`,

  'A new shape without changing existing code': `IShape[] shapes = [new Circle(1), new Square(2)];
Console.WriteLine(shapes.Sum(s => s.Area()).ToString("F2")); // no type switch

interface IShape
{
    double Area();
}

record Circle(double R) : IShape
{
    public double Area() => Math.PI * R * R;
}

// a new shape: a new class
record Square(double A) : IShape
{
    public double Area() => A * A;
}`,

  'Square is not a Rectangle in code': `Rectangle r = new Square();
r.Width = 2;
r.Height = 5;
Console.WriteLine(r.Area); // 25 instead of 10 – code written for Rectangle breaks

class Rectangle
{
    public virtual int Width { get; set; }
    public virtual int Height { get; set; }
    public int Area => Width * Height;
}

class Square : Rectangle // violates LSP
{
    public override int Width
    {
        set
        {
            base.Width = value;
            base.Height = value;
        }
    }
    public override int Height
    {
        set
        {
            base.Width = value;
            base.Height = value;
        }
    }
}`,

  'Small interfaces instead of one fat one': `new SimplePrinter().Print("a.txt");
new OfficeMachine().Scan("b.txt");

interface IPrinter
{
    void Print(string doc);
}

interface IScanner
{
    void Scan(string doc);
}

class SimplePrinter : IPrinter
{
    public void Print(string doc) => Console.WriteLine($"printing {doc}");
}

class OfficeMachine : IPrinter, IScanner
{
    public void Print(string doc) => Console.WriteLine($"printing {doc}");

    public void Scan(string doc) => Console.WriteLine($"scanning {doc}");
}`,

  'The service depends on an interface, not on MySQL': `// Before: class OrderService { private readonly MySqlConnection db = new(); }   – tied to MySQL
new OrderService(new SqlOrderStore()).Place("A-17");

// owned by the business logic
interface IOrderStore
{
    void Save(string order);
}

class SqlOrderStore : IOrderStore
{
    public void Save(string order) => Console.WriteLine($"INSERT {order}");
}

class OrderService(IOrderStore store)
{
    public void Place(string order) => store.Save(order);
}`,

  'Chains of getters vs. telling the object': `var order = new Order(new Customer(new Address("Berlin")));
Console.WriteLine(order.ShippingCity()); // instead of order.Customer.Address.City

record Address(string City);

class Customer(Address address)
{
    public string City() => address.City;
}

// tell, don't ask
class Order(Customer customer)
{
    public string ShippingCity() => customer.City();
}`,

  'Flying as a component instead of a subclass': `var robot = new Duck(() => "cannot fly");
robot.Flying = () => "flies with a rocket"; // changes at run time
Console.WriteLine(robot.Fly());

class Duck(Func<string> flying) // has-a instead of is-a
{
    public Func<string> Flying { get; set; } = flying;

    public string Fly() => Flying();
}`,

  'One place for the tax rate': `Console.WriteLine($"{Tax.Gross(100m)} {Tax.Of(100m)}");

static class Tax
{
    public const decimal Vat = 0.19m; // one place for the rule

    public static decimal Gross(decimal net) => net * (1 + Vat);

    public static decimal Of(decimal net) => net * Vat;
}`,
};
