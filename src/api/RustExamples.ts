/**
 * Rust versions of the design pattern and design principle examples. Every example is a complete program
 * (with `fn main`) that compiles and runs. Rust has no inheritance: traits, enums and composition take its place.
 */

/** Pattern id → Rust example. */
export const PATTERN_RUST: Record<string, string> = {
  singleton: `use std::sync::OnceLock;

struct Logger;

impl Logger {
    fn instance() -> &'static Logger {
        static INSTANCE: OnceLock<Logger> = OnceLock::new();
        INSTANCE.get_or_init(|| Logger) // created on the first call
    }
    fn log(&self, msg: &str) {
        println!("{msg}");
    }
}

fn main() {
    Logger::instance().log("started");
    assert!(std::ptr::eq(Logger::instance(), Logger::instance())); // always the same object
}`,

  factoryMethod: `trait Transport {
    fn deliver(&self);
}
struct Truck;
struct Ship;
impl Transport for Truck {
    fn deliver(&self) {
        println!("by road");
    }
}
impl Transport for Ship {
    fn deliver(&self) {
        println!("by sea");
    }
}

trait Logistics {
    fn create_transport(&self) -> Box<dyn Transport>; // factory method
    fn plan_delivery(&self) {
        self.create_transport().deliver();
    }
}
struct RoadLogistics;
struct SeaLogistics;
impl Logistics for RoadLogistics {
    fn create_transport(&self) -> Box<dyn Transport> {
        Box::new(Truck)
    }
}
impl Logistics for SeaLogistics {
    fn create_transport(&self) -> Box<dyn Transport> {
        Box::new(Ship)
    }
}

fn main() {
    SeaLogistics.plan_delivery(); // by sea
    RoadLogistics.plan_delivery(); // by road
}`,

  abstractFactory: `trait Button {
    fn paint(&self);
}
trait Menu {
    fn open(&self);
}
trait UiFactory {
    fn create_button(&self) -> Box<dyn Button>;
    fn create_menu(&self) -> Box<dyn Menu>;
}

struct DarkButton;
struct DarkMenu;
struct DarkFactory;
impl Button for DarkButton {
    fn paint(&self) {
        println!("dark button");
    }
}
impl Menu for DarkMenu {
    fn open(&self) {
        println!("dark menu");
    }
}
impl UiFactory for DarkFactory {
    fn create_button(&self) -> Box<dyn Button> {
        Box::new(DarkButton)
    }
    fn create_menu(&self) -> Box<dyn Menu> {
        Box::new(DarkMenu)
    }
}

// never names a concrete type
fn build_ui(factory: &dyn UiFactory) {
    factory.create_button().paint();
    factory.create_menu().open();
}

fn main() {
    build_ui(&DarkFactory);
}`,

  builder: `#[derive(Debug)]
struct Pizza {
    size: String,
    cheese: bool,
    toppings: Vec<String>,
}

#[derive(Default)]
struct PizzaBuilder {
    size: Option<String>,
    cheese: bool,
    toppings: Vec<String>,
}

impl PizzaBuilder {
    fn size(mut self, s: &str) -> Self {
        self.size = Some(s.into());
        self
    }
    fn cheese(mut self) -> Self {
        self.cheese = true;
        self
    }
    fn topping(mut self, t: &str) -> Self {
        self.toppings.push(t.into());
        self
    }
    fn build(self) -> Pizza {
        Pizza {
            size: self.size.unwrap_or_else(|| "M".into()),
            cheese: self.cheese,
            toppings: self.toppings,
        }
    }
}

fn main() {
    let pizza = PizzaBuilder::default()
        .size("L")
        .cheese()
        .topping("ham")
        .build();
    println!(
        "{} pizza, cheese: {}, toppings: {:?}",
        pizza.size, pizza.cheese, pizza.toppings
    );
}`,

  prototype: `#[derive(Clone, Debug)] // derive(Clone) provides clone()
struct Circle {
    x: i32,
    y: i32,
    radius: i32,
}

fn main() {
    let template = Circle {
        x: 10,
        y: 10,
        radius: 5,
    };
    let mut another = template.clone();
    another.x = 50; // change only what differs
    println!(
        "template at {},{} r={} / copy at {},{} r={}",
        template.x, template.y, template.radius, another.x, another.y, another.radius
    );
}`,

  adapter: `// Target
trait Thermometer {
    fn celsius(&self) -> f64;
}

struct FahrenheitSensor; // Adaptee (library)
impl FahrenheitSensor {
    fn read_f(&self) -> f64 {
        98.6
    }
}

// Adapter
struct SensorAdapter {
    sensor: FahrenheitSensor,
}
impl Thermometer for SensorAdapter {
    fn celsius(&self) -> f64 {
        (self.sensor.read_f() - 32.0) * 5.0 / 9.0
    }
}

fn main() {
    let t: &dyn Thermometer = &SensorAdapter {
        sensor: FahrenheitSensor,
    };
    println!("{:.1}", t.celsius()); // 37.0
}`,

  composite: `enum Node {
    File(u64),         // leaf
    Folder(Vec<Node>), // composite with children
}

impl Node {
    fn size(&self) -> u64 {
        match self {
            Node::File(bytes) => *bytes,
            Node::Folder(children) => children.iter().map(Node::size).sum(), // forwards to the children
        }
    }
}

fn main() {
    let root = Node::Folder(vec![
        Node::File(10),
        Node::Folder(vec![Node::File(5), Node::File(7)]),
    ]);
    println!("{}", root.size()); // 22
}`,

  decorator: `trait Coffee {
    fn cost(&self) -> f64;
    fn text(&self) -> String;
}

struct Espresso;
impl Coffee for Espresso {
    fn cost(&self) -> f64 {
        2.0
    }
    fn text(&self) -> String {
        "espresso".into()
    }
}

struct Milk(Box<dyn Coffee>); // Decorator: wraps another coffee
impl Coffee for Milk {
    fn cost(&self) -> f64 {
        self.0.cost() + 0.5
    }
    fn text(&self) -> String {
        format!("{} + milk", self.0.text())
    }
}

fn main() {
    let c = Milk(Box::new(Milk(Box::new(Espresso))));
    println!("{} costs {}", c.text(), c.cost()); // espresso + milk + milk costs 3
}`,

  facade: `struct Projector;
struct Amplifier;
struct Player;
impl Projector {
    fn on(&self) {
        println!("projector on");
    }
}
impl Amplifier {
    fn set_volume(&self, v: u8) {
        println!("volume {v}");
    }
}
impl Player {
    fn play(&self, title: &str) {
        println!("playing {title}");
    }
}

// Facade
struct HomeCinema {
    projector: Projector,
    amplifier: Amplifier,
    player: Player,
}

impl HomeCinema {
    fn watch_movie(&self, title: &str) {
        self.projector.on();
        self.amplifier.set_volume(5);
        self.player.play(title);
    }
}

fn main() {
    let cinema = HomeCinema {
        projector: Projector,
        amplifier: Amplifier,
        player: Player,
    };
    cinema.watch_movie("Metropolis");
}`,

  proxy: `use std::cell::OnceCell;

trait Image {
    fn show(&self);
}

struct RealImage;
impl RealImage {
    // expensive
    fn load(file: &str) -> Self {
        println!("loading {file}");
        RealImage
    }
}
impl Image for RealImage {
    fn show(&self) {
        println!("showing");
    }
}

// Proxy
struct LazyImage {
    file: String,
    real: OnceCell<RealImage>,
}
impl Image for LazyImage {
    fn show(&self) {
        self.real.get_or_init(|| RealImage::load(&self.file)).show(); // created on first use
    }
}

fn main() {
    let image = LazyImage {
        file: "photo.png".into(),
        real: OnceCell::new(),
    };
    image.show();
    image.show(); // loaded only once
}`,

  bridge: `// Implementor
trait Renderer {
    fn circle(&self, r: f64);
}
struct SvgRenderer;
struct TextRenderer;
impl Renderer for SvgRenderer {
    fn circle(&self, r: f64) {
        println!("<circle r='{r}'/>");
    }
}
impl Renderer for TextRenderer {
    fn circle(&self, r: f64) {
        println!("circle of radius {r}");
    }
}

// Abstraction holds the implementor
struct Circle<'a> {
    renderer: &'a dyn Renderer,
    radius: f64,
}
impl Circle<'_> {
    fn draw(&self) {
        self.renderer.circle(self.radius);
    }
}

fn main() {
    Circle {
        renderer: &SvgRenderer,
        radius: 5.0,
    }
    .draw();
    Circle {
        renderer: &TextRenderer,
        radius: 5.0,
    }
    .draw();
}`,

  flyweight: `use std::collections::HashMap;
use std::rc::Rc;

// flyweight: shared, immutable
struct TreeType {
    name: String,
    texture: String,
}

#[derive(Default)]
struct TreeFactory {
    types: HashMap<String, Rc<TreeType>>,
}
impl TreeFactory {
    fn get(&mut self, name: &str, texture: &str) -> Rc<TreeType> {
        self.types
            .entry(name.into())
            .or_insert_with(|| {
                Rc::new(TreeType {
                    name: name.into(),
                    texture: texture.into(),
                })
            })
            .clone()
    }
}

// extrinsic state + shared reference
struct Tree {
    x: u32,
    y: u32,
    kind: Rc<TreeType>,
}

fn main() {
    let mut factory = TreeFactory::default();
    let forest: Vec<Tree> = (0..100_000)
        .map(|i| Tree {
            x: i % 1000,
            y: i / 1000,
            kind: factory.get("oak", "oak.png"),
        })
        .collect();
    let first = &forest[0];
    println!(
        "{} trees share {} type ({} at {},{} with {})",
        forest.len(),
        factory.types.len(),
        first.kind.name,
        first.x,
        first.y,
        first.kind.texture
    );
}`,

  iterator: `struct Countdown {
    current: u32,
}

// the iterator
impl Iterator for Countdown {
    type Item = u32;
    fn next(&mut self) -> Option<u32> {
        if self.current == 0 {
            return None;
        }
        self.current -= 1;
        Some(self.current + 1)
    }
}

fn main() {
    for n in (Countdown { current: 3 }) {
        println!("{n}"); // 3 2 1
    }
}`,

  chainOfResponsibility: `struct Approver {
    name: &'static str,
    limit: f64,
    next: Option<Box<Approver>>,
}

impl Approver {
    fn approve(&self, amount: f64) {
        if amount <= self.limit {
            println!("{} approves {amount}", self.name);
        } else if let Some(next) = &self.next {
            next.approve(amount); // pass it on
        } else {
            println!("nobody may approve {amount}");
        }
    }
}

fn main() {
    let chain = Approver {
        name: "team lead",
        limit: 1000.0,
        next: Some(Box::new(Approver {
            name: "director",
            limit: 10000.0,
            next: None,
        })),
    };
    chain.approve(5000.0); // director approves 5000
}`,

  mediator: `enum Event {
    NewsletterToggled,
}

#[derive(Default)]
// Mediator: knows all fields
struct SignupDialog {
    newsletter: bool,
    email_enabled: bool,
}

impl SignupDialog {
    // the rules live here
    fn notify(&mut self, event: Event) {
        match event {
            Event::NewsletterToggled => {
                self.newsletter = !self.newsletter;
                self.email_enabled = self.newsletter;
            }
        }
    }
}

fn main() {
    let mut dialog = SignupDialog::default();
    dialog.notify(Event::NewsletterToggled); // the checkbox reports only to the mediator
    println!(
        "newsletter {}, email field enabled {}",
        dialog.newsletter, dialog.email_enabled
    );
}`,

  memento: `#[derive(Default)]
// Originator
struct Editor {
    text: String,
}

struct Snapshot(String); // Memento: only the editor reads it

impl Editor {
    fn type_text(&mut self, s: &str) {
        self.text.push_str(s);
    }
    fn save(&self) -> Snapshot {
        Snapshot(self.text.clone())
    }
    fn restore(&mut self, s: Snapshot) {
        self.text = s.0;
    }
}

fn main() {
    let mut editor = Editor::default();
    let mut history = Vec::new(); // Caretaker
    editor.type_text("Hello");
    history.push(editor.save());
    editor.type_text(" world");
    editor.restore(history.pop().unwrap());
    println!("{}", editor.text); // Hello
}`,

  visitor: `trait ShapeVisitor {
    type Out;
    fn circle(&mut self, r: f64) -> Self::Out;
    fn square(&mut self, a: f64) -> Self::Out;
}

enum Shape {
    Circle(f64),
    Square(f64),
}

impl Shape {
    // double dispatch
    fn accept<V: ShapeVisitor>(&self, v: &mut V) -> V::Out {
        match self {
            Shape::Circle(r) => v.circle(*r),
            Shape::Square(a) => v.square(*a),
        }
    }
}

struct Area; // a new operation, shapes unchanged
impl ShapeVisitor for Area {
    type Out = f64;
    fn circle(&mut self, r: f64) -> f64 {
        std::f64::consts::PI * r * r
    }
    fn square(&mut self, a: f64) -> f64 {
        a * a
    }
}

fn main() {
    let shapes = [Shape::Circle(1.0), Shape::Square(2.0)];
    let total: f64 = shapes.iter().map(|s| s.accept(&mut Area)).sum();
    println!("{total:.2}");
}`,

  interpreter: `use std::collections::HashMap;

enum Expr {
    Num(i64),                  // terminal
    Var(String),               // terminal
    Add(Box<Expr>, Box<Expr>), // non-terminal
}

impl Expr {
    fn eval(&self, ctx: &HashMap<String, i64>) -> i64 {
        match self {
            Expr::Num(v) => *v,
            Expr::Var(name) => ctx[name],
            Expr::Add(l, r) => l.eval(ctx) + r.eval(ctx),
        }
    }
}

fn main() {
    let e = Expr::Add(Box::new(Expr::Num(2)), Box::new(Expr::Var("x".into()))); // 2 + x
    let ctx = HashMap::from([("x".to_string(), 40)]);
    println!("{}", e.eval(&ctx)); // 42
}`,

  nullObject: `trait Logger {
    fn log(&self, msg: &str);
}
struct ConsoleLogger;
struct NullLogger;
impl Logger for ConsoleLogger {
    fn log(&self, msg: &str) {
        println!("{msg}");
    }
}
// does nothing
impl Logger for NullLogger {
    fn log(&self, _msg: &str) {}
}

struct Importer<'a> {
    logger: &'a dyn Logger,
}
impl Importer<'_> {
    // no Option check
    fn run(&self) {
        self.logger.log("importing");
    }
}

fn main() {
    Importer {
        logger: &NullLogger,
    }
    .run();
    Importer {
        logger: &ConsoleLogger,
    }
    .run();
}`,

  specification: `struct Invoice {
    paid: bool,
    days_open: u32,
}

struct Spec<T>(Box<dyn Fn(&T) -> bool>);

impl<T: 'static> Spec<T> {
    fn new(f: impl Fn(&T) -> bool + 'static) -> Self {
        Spec(Box::new(f))
    }
    fn is_satisfied_by(&self, t: &T) -> bool {
        (self.0)(t)
    }
    fn and(self, other: Spec<T>) -> Spec<T> {
        Spec::new(move |t| self.is_satisfied_by(t) && other.is_satisfied_by(t))
    }
    fn negate(self) -> Spec<T> {
        Spec::new(move |t| !self.is_satisfied_by(t))
    }
}

fn main() {
    let overdue = Spec::new(|i: &Invoice| i.days_open > 30);
    let paid = Spec::new(|i: &Invoice| i.paid);
    let to_remind = overdue.and(paid.negate()); // combined rule
                                                // true
    println!(
        "{}",
        to_remind.is_satisfied_by(&Invoice {
            paid: false,
            days_open: 45
        })
    );
}`,

  state: `trait State {
    fn next(self: Box<Self>) -> Box<dyn State>;
    fn name(&self) -> &'static str;
}

struct New;
struct Paid;
struct Shipped;
impl State for New {
    fn next(self: Box<Self>) -> Box<dyn State> {
        Box::new(Paid)
    }
    fn name(&self) -> &'static str {
        "new"
    }
}
impl State for Paid {
    fn next(self: Box<Self>) -> Box<dyn State> {
        Box::new(Shipped)
    }
    fn name(&self) -> &'static str {
        "paid"
    }
}
impl State for Shipped {
    fn next(self: Box<Self>) -> Box<dyn State> {
        println!("already shipped");
        self
    }
    fn name(&self) -> &'static str {
        "shipped"
    }
}

// Context
struct Order {
    state: Option<Box<dyn State>>,
}

impl Order {
    fn proceed(&mut self) {
        // the state chooses the next one
        if let Some(s) = self.state.take() {
            self.state = Some(s.next());
        }
    }
    fn status(&self) -> &'static str {
        self.state.as_ref().map_or("?", |s| s.name())
    }
}

fn main() {
    let mut order = Order {
        state: Some(Box::new(New)),
    };
    order.proceed();
    println!("{}", order.status()); // paid
}`,

  command: `trait Command {
    fn execute(&self, doc: &mut String);
    fn undo(&self, doc: &mut String);
}

struct AddText(String);
impl Command for AddText {
    fn execute(&self, doc: &mut String) {
        doc.push_str(&self.0);
    }
    fn undo(&self, doc: &mut String) {
        doc.truncate(doc.len() - self.0.len());
    }
}

#[derive(Default)]
// Invoker
struct Editor {
    doc: String,
    history: Vec<Box<dyn Command>>,
}

impl Editor {
    fn run(&mut self, c: Box<dyn Command>) {
        c.execute(&mut self.doc);
        self.history.push(c);
    }
    fn undo(&mut self) {
        if let Some(c) = self.history.pop() {
            c.undo(&mut self.doc);
        }
    }
}

fn main() {
    let mut editor = Editor::default();
    editor.run(Box::new(AddText("Hello".into())));
    editor.run(Box::new(AddText(" world".into())));
    editor.undo();
    println!("{}", editor.doc); // Hello
}`,

  templateMethod: `trait Importer {
    // template method: fixed order
    fn run(&self, file: &str) {
        let text = self.read(file);
        for row in self.parse(&text) {
            println!("{row}");
        }
    }
    fn read(&self, _file: &str) -> String {
        "a;b\\nc;d".to_string()
    }
    fn parse(&self, text: &str) -> Vec<String>; // primitive operation
}

struct CsvImporter;
impl Importer for CsvImporter {
    fn parse(&self, text: &str) -> Vec<String> {
        text.lines().map(String::from).collect()
    }
}

fn main() {
    CsvImporter.run("data.csv");
}`,

  observer: `// Subject
struct WeatherStation {
    observers: Vec<Box<dyn Fn(i32)>>,
}

impl WeatherStation {
    fn attach(&mut self, o: impl Fn(i32) + 'static) {
        self.observers.push(Box::new(o));
    }
    fn set_temperature(&self, t: i32) {
        // notify
        for o in &self.observers {
            o(t);
        }
    }
}

fn main() {
    let mut station = WeatherStation {
        observers: Vec::new(),
    };
    station.attach(|t| println!("display: {t}"));
    station.attach(|t| {
        if t > 30 {
            println!("warning: heat")
        }
    });
    station.set_temperature(21);
}`,

  strategy: `// Strategy
trait Route {
    fn minutes(&self, km: u32) -> u32;
}
struct Car;
struct Bike;
impl Route for Car {
    fn minutes(&self, km: u32) -> u32 {
        km
    }
}
impl Route for Bike {
    fn minutes(&self, km: u32) -> u32 {
        km * 4
    }
}

// Context
struct Navigator {
    route: Box<dyn Route>,
}
impl Navigator {
    fn eta(&self, km: u32) -> u32 {
        self.route.minutes(km)
    }
}

fn main() {
    let mut nav = Navigator {
        route: Box::new(Car),
    };
    println!("{} min", nav.eta(10));
    nav.route = Box::new(Bike); // exchanged at run time
    println!("{} min", nav.eta(10));
}`,

  mvc: `// Model
struct CounterModel {
    value: i32,
    views: Vec<Box<dyn Fn(i32)>>,
}

impl CounterModel {
    fn attach(&mut self, view: impl Fn(i32) + 'static) {
        self.views.push(Box::new(view));
    }
    fn increment(&mut self) {
        self.value += 1;
        // notify the views
        for v in &self.views {
            v(self.value);
        }
    }
}

// Controller
struct CounterController<'a> {
    model: &'a mut CounterModel,
}
impl CounterController<'_> {
    fn on_click(&mut self) {
        self.model.increment();
    }
}

fn main() {
    let mut model = CounterModel {
        value: 0,
        views: Vec::new(),
    };
    model.attach(|v| println!("Count: {v}")); // View
    CounterController { model: &mut model }.on_click();
}`,

  layers: `// data access layer
mod data {
    pub trait OrderRepository {
        fn find_by_id(&self, id: u32) -> u32;
    }
    pub struct SqlOrderRepository;
    impl OrderRepository for SqlOrderRepository {
        fn find_by_id(&self, id: u32) -> u32 {
            id
        }
    }
}

// business logic layer
mod logic {
    use crate::data::OrderRepository;
    pub struct OrderService<R: OrderRepository> {
        pub repo: R,
    }
    impl<R: OrderRepository> OrderService<R> {
        pub fn find(&self, id: u32) -> u32 {
            self.repo.find_by_id(id)
        }
    }
}

// presentation layer
mod ui {
    use crate::{data::OrderRepository, logic::OrderService};
    pub fn show<R: OrderRepository>(service: &OrderService<R>, id: u32) -> String {
        format!("Order {}", service.find(id))
    }
}

fn main() {
    let service = logic::OrderService {
        repo: data::SqlOrderRepository,
    };
    println!("{}", ui::show(&service, 7));
}`,

  mvvm: `struct PersonViewModel {
    name: String,
    listeners: Vec<Box<dyn Fn(&PersonViewModel)>>,
}

impl PersonViewModel {
    // the view binds
    fn bind(&mut self, l: impl Fn(&PersonViewModel) + 'static) {
        self.listeners.push(Box::new(l));
    }
    // presentation logic, testable
    fn can_save(&self) -> bool {
        !self.name.trim().is_empty()
    }
    fn set_name(&mut self, name: &str) {
        self.name = name.to_string();
        for l in &self.listeners {
            l(self);
        }
    }
}

fn main() {
    let mut vm = PersonViewModel {
        name: String::new(),
        listeners: Vec::new(),
    };
    vm.bind(|vm| println!("Save enabled: {}", vm.can_save()));
    vm.set_name("Ada");
}`,

  repository: `use std::collections::HashMap;

#[derive(Clone, Debug)]
struct Order {
    id: u32,
    total: f64,
}

trait OrderRepository {
    fn find_by_id(&self, id: u32) -> Option<Order>;
    fn save(&mut self, order: Order);
}

#[derive(Default)]
// e.g. for tests
struct InMemoryOrderRepository {
    orders: HashMap<u32, Order>,
}
impl OrderRepository for InMemoryOrderRepository {
    fn find_by_id(&self, id: u32) -> Option<Order> {
        self.orders.get(&id).cloned()
    }
    fn save(&mut self, order: Order) {
        self.orders.insert(order.id, order);
    }
}

fn main() {
    let mut repo = InMemoryOrderRepository::default();
    repo.save(Order { id: 1, total: 42.0 });
    if let Some(order) = repo.find_by_id(1) {
        println!("order {} costs {}", order.id, order.total);
    }
}`,

  unitOfWork: `trait Database {
    fn begin(&mut self);
    fn write(&mut self, entity: &str);
    fn commit(&mut self);
}

#[derive(Default)]
struct UnitOfWork {
    dirty: Vec<String>,
}

impl UnitOfWork {
    fn register_dirty(&mut self, entity: &str) {
        if !self.dirty.iter().any(|e| e == entity) {
            self.dirty.push(entity.into());
        }
    }
    // all changes in one transaction
    fn commit(&mut self, db: &mut dyn Database) {
        db.begin();
        for e in self.dirty.drain(..) {
            db.write(&e);
        }
        db.commit();
    }
}

struct PrintDb;
impl Database for PrintDb {
    fn begin(&mut self) {
        println!("BEGIN");
    }
    fn write(&mut self, e: &str) {
        println!("UPDATE {e}");
    }
    fn commit(&mut self) {
        println!("COMMIT");
    }
}

fn main() {
    let mut uow = UnitOfWork::default();
    uow.register_dirty("account 1");
    uow.register_dirty("account 2");
    uow.commit(&mut PrintDb);
}`,

  dependencyInjection: `trait Mailer {
    fn send(&self, to: &str, text: &str);
}

struct SmtpMailer;
impl Mailer for SmtpMailer {
    fn send(&self, to: &str, text: &str) {
        println!("mail to {to}: {text}");
    }
}

// injected, not created
struct Registration<M: Mailer> {
    mailer: M,
}
impl<M: Mailer> Registration<M> {
    fn register(&self, email: &str) {
        self.mailer.send(email, "Welcome!");
    }
}

struct FakeMailer; // for a test
impl Mailer for FakeMailer {
    fn send(&self, _to: &str, _text: &str) {}
}

fn main() {
    // composition root
    Registration { mailer: SmtpMailer }.register("ada@example.org");
    Registration { mailer: FakeMailer }.register("test@example.org");
}`,

  eventBus: `use std::collections::HashMap;

#[derive(Default)]
struct EventBus {
    handlers: HashMap<String, Vec<Box<dyn Fn(&str)>>>,
}

impl EventBus {
    fn subscribe(&mut self, topic: &str, h: impl Fn(&str) + 'static) {
        self.handlers
            .entry(topic.into())
            .or_default()
            .push(Box::new(h));
    }
    fn publish(&self, topic: &str, payload: &str) {
        for h in self.handlers.get(topic).into_iter().flatten() {
            h(payload);
        }
    }
}

fn main() {
    let mut bus = EventBus::default();
    bus.subscribe("order.placed", |id| println!("send mail for {id}"));
    bus.subscribe("order.placed", |id| println!("update stock for {id}"));
    bus.publish("order.placed", "A-17"); // the publisher knows neither
}`,

  serviceLocator: `use std::sync::OnceLock;

trait Audio: Sync + Send {
    fn play(&self, sound: &str);
}

struct ConsoleAudio;
impl Audio for ConsoleAudio {
    fn play(&self, sound: &str) {
        println!("playing {sound}");
    }
}

static AUDIO: OnceLock<Box<dyn Audio>> = OnceLock::new(); // the locator's registry

fn provide(a: Box<dyn Audio>) {
    let _ = AUDIO.set(a);
}
fn audio() -> &'static dyn Audio {
    AUDIO.get().expect("no audio service registered").as_ref()
}

fn main() {
    provide(Box::new(ConsoleAudio)); // at start-up
    audio().play("jump.wav"); // anywhere in the game
}`,

  gameLoop: `use std::time::{Duration, Instant};

fn main() {
    let (mut x, speed) = (0.0_f64, 120.0); // pixels per second
    let mut last = Instant::now();
    while x < 600.0 {
        let now = Instant::now();
        let dt = (now - last).as_secs_f64(); // elapsed seconds
        last = now;
        // process_input();
        x += speed * dt; // update: same speed on every machine
                         // render();
        std::thread::sleep(Duration::from_millis(16));
    }
    println!("reached x = {x:.0}");
}`,

  doubleBuffer: `struct Life {
    current: Vec<bool>,
    next: Vec<bool>,
}

impl Life {
    fn step(&mut self) {
        for i in 1..self.current.len() - 1 {
            let n = self.current[i - 1] as u8 + self.current[i + 1] as u8;
            self.next[i] = n == 1; // read only the old state
        }
        std::mem::swap(&mut self.current, &mut self.next); // swap
    }
}

fn main() {
    let mut life = Life {
        current: vec![false; 10],
        next: vec![false; 10],
    };
    life.current[4] = true;
    life.step();
    println!("{:?}", life.current);
}`,

  objectPool: `#[derive(Default)]
struct Bullet {
    x: f64,
    y: f64,
    active: bool,
}
impl Bullet {
    fn reset(&mut self) {
        *self = Bullet::default();
    }
}

struct BulletPool {
    free: Vec<Bullet>,
}

impl BulletPool {
    fn new(size: usize) -> Self {
        Self {
            free: (0..size).map(|_| Bullet::default()).collect(),
        }
    }
    fn acquire(&mut self) -> Bullet {
        let mut b = self.free.pop().unwrap_or_default();
        b.active = true;
        b
    }
    fn release(&mut self, mut b: Bullet) {
        b.reset();
        self.free.push(b);
    }
}

fn main() {
    let mut pool = BulletPool::new(100);
    let mut b = pool.acquire(); // instead of creating a new one
    b.x = 10.0;
    b.y = 5.0;
    println!("bullet at {},{} active {}", b.x, b.y, b.active);
    pool.release(b); // back into the pool
    println!("{} free", pool.free.len());
}`,
};

/** Caption of a design principle example → Rust version. */
export const PRINCIPLE_RUST: Record<string, string> = {
  'One class per responsibility': `// Before: one struct with three reasons to change (tax rules, layout, mail server).
// After: one responsibility each.
struct Invoice {
    net: f64,
}
impl Invoice {
    fn total(&self) -> f64 {
        self.net * 1.19
    }
}

struct InvoicePdf;
impl InvoicePdf {
    fn render(&self, i: &Invoice) -> Vec<u8> {
        format!("total {}", i.total()).into_bytes()
    }
}

struct InvoiceMailer;
impl InvoiceMailer {
    fn send(&self, _i: &Invoice, to: &str) {
        println!("sent to {to}");
    }
}

fn main() {
    let invoice = Invoice { net: 100.0 };
    InvoiceMailer.send(&invoice, "ada@example.org");
    println!("{} bytes", InvoicePdf.render(&invoice).len());
}`,

  'A new shape without changing existing code': `trait Shape {
    fn area(&self) -> f64;
}
struct Circle(f64);
struct Square(f64);
impl Shape for Circle {
    fn area(&self) -> f64 {
        std::f64::consts::PI * self.0 * self.0
    }
}
// a new shape: a new impl
impl Shape for Square {
    fn area(&self) -> f64 {
        self.0 * self.0
    }
}

fn main() {
    let shapes: Vec<Box<dyn Shape>> = vec![Box::new(Circle(1.0)), Box::new(Square(2.0))];
    println!("{:.2}", shapes.iter().map(|s| s.area()).sum::<f64>()); // no type switch
}`,

  'Square is not a Rectangle in code': `// Rust has no inheritance, but the principle holds for traits: every implementation
// must keep the promises of the trait.
trait Resizable {
    fn set_size(&mut self, w: u32, h: u32);
    fn area(&self) -> u32; // promise: w * h of the last set_size
}

struct Rectangle {
    w: u32,
    h: u32,
}
impl Resizable for Rectangle {
    fn set_size(&mut self, w: u32, h: u32) {
        self.w = w;
        self.h = h;
    }
    fn area(&self) -> u32 {
        self.w * self.h
    }
}

struct Square {
    a: u32,
}
// breaks the promise
impl Resizable for Square {
    fn set_size(&mut self, w: u32, _h: u32) {
        self.a = w;
    }
    fn area(&self) -> u32 {
        self.a * self.a
    }
}

fn main() {
    let mut shapes: Vec<Box<dyn Resizable>> = vec![
        Box::new(Rectangle { w: 0, h: 0 }),
        Box::new(Square { a: 0 }),
    ];
    for s in shapes.iter_mut() {
        s.set_size(2, 5);
        println!("{}", s.area()); // 10, then 4 – Square must not implement Resizable
    }
}`,

  'Small interfaces instead of one fat one': `trait Printer {
    fn print(&self, doc: &str);
}
trait Scanner {
    fn scan(&self, doc: &str);
}

struct SimplePrinter; // only what it can do
impl Printer for SimplePrinter {
    fn print(&self, doc: &str) {
        println!("printing {doc}");
    }
}

struct OfficeMachine; // implements both small traits
impl Printer for OfficeMachine {
    fn print(&self, doc: &str) {
        println!("printing {doc}");
    }
}
impl Scanner for OfficeMachine {
    fn scan(&self, doc: &str) {
        println!("scanning {doc}");
    }
}

fn main() {
    SimplePrinter.print("a.txt");
    OfficeMachine.scan("b.txt");
}`,

  'The service depends on an interface, not on MySQL': `// owned by the business logic
trait OrderStore {
    fn save(&mut self, order: &str);
}

struct MySqlOrderStore; // technical detail
impl OrderStore for MySqlOrderStore {
    fn save(&mut self, order: &str) {
        println!("INSERT {order}");
    }
}

struct OrderService<S: OrderStore> {
    store: S,
}
impl<S: OrderStore> OrderService<S> {
    fn place(&mut self, order: &str) {
        self.store.save(order);
    }
}

fn main() {
    OrderService {
        store: MySqlOrderStore,
    }
    .place("A-17");
}`,

  'Chains of getters vs. telling the object': `struct Address {
    city: String,
}
struct Customer {
    address: Address,
}
impl Customer {
    fn city(&self) -> &str {
        &self.address.city
    }
}

struct Order {
    customer: Customer,
}
// tell, don't ask
impl Order {
    fn shipping_city(&self) -> &str {
        self.customer.city()
    }
}

fn main() {
    let order = Order {
        customer: Customer {
            address: Address {
                city: "Berlin".into(),
            },
        },
    };
    println!("{}", order.shipping_city()); // instead of order.customer.address.city
}`,

  'Flying as a component instead of a subclass': `// has-a instead of is-a
struct Duck {
    flying: Box<dyn Fn() -> String>,
}

impl Duck {
    fn fly(&self) -> String {
        (self.flying)()
    }
}

fn main() {
    let mallard = Duck {
        flying: Box::new(|| "flaps its wings".into()),
    };
    let mut robot = Duck {
        flying: Box::new(|| "cannot fly".into()),
    };
    robot.flying = Box::new(|| "flies with a rocket".into()); // changes at run time
    println!("{} / {}", mallard.fly(), robot.fly());
}`,

  'One place for the tax rate': `const VAT: f64 = 0.19; // one place for the rule

fn gross(net: f64) -> f64 {
    net * (1.0 + VAT)
}
fn tax(net: f64) -> f64 {
    net * VAT
}

fn main() {
    println!("{} {}", gross(100.0), tax(100.0));
}`,
};
