import type { DiagramKind } from './Diagrams';
import { createElementNode, demoDiagram, makeEdge, type UMLFlowEdge, type UMLFlowNode } from './Storage';
import { createClassifier, createAttribute, createElement, type UMLElement, type UMLElementKind, type UMLRelationship, type UMLRelationshipKind } from './Uml';

type Content = { nodes: UMLFlowNode[]; edges: UMLFlowEdge[] };

/** Small builder: `n` adds an element, `c` a class, `e` an edge. Ids are readable and unique per example. */
function build(fn: (b: {
  n: (id: string, kind: UMLElementKind, x: number, y: number, data?: Partial<UMLElement>, size?: { w: number; h: number }) => void;
  c: (id: string, name: string, x: number, y: number, extra?: Parameters<typeof createClassifier>[1]) => void;
  note: (id: string, text: string, x: number, y: number) => void;
  pkg: (id: string, name: string, x: number, y: number, w: number, h: number, stereotypes?: string) => void;
  e: (s: string, t: string, kind: UMLRelationshipKind, partial?: Partial<UMLRelationship>) => void;
}) => void): Content {
  const nodes: UMLFlowNode[] = [];
  const edges: UMLFlowEdge[] = [];
  fn({
    n: (id, kind, x, y, data, size) => {
      const node = createElementNode(id, { x, y }, createElement(kind, data));
      if (size) { node.width = size.w; node.height = size.h; }
      nodes.push(node);
    },
    c: (id, name, x, y, extra) => nodes.push({ id, type: 'class', position: { x, y }, data: createClassifier(extra?.kind ?? 'class', { name, ...extra }) }),
    note: (id, text, x, y) => nodes.push({ id, type: 'note', position: { x, y }, data: { __type__: 'note', text } }),
    pkg: (id, name, x, y, w, h, stereotypes) => nodes.push({ id, type: 'package', position: { x, y }, width: w, height: h, zIndex: -1, data: { __type__: 'package', name, stereotypes } }),
    e: (s, t, kind, partial) => edges.push({ ...makeEdge(s, t, kind, partial), id: `${s}-${t}-${kind}-${edges.length}` }),
  });
  return { nodes, edges };
}

export function exampleDiagram(kind: DiagramKind): Content {
  switch (kind) {
    case 'class': return demoDiagram();
    case 'package': return build(({ pkg, c, e }) => {
      pkg('ui', 'ui', 0, 0, 260, 180);
      pkg('domain', 'domain', 380, 0, 300, 180);
      pkg('persistence', 'persistence', 380, 280, 300, 160, 'framework');
      c('view', 'OrderView', 40, 70);
      c('order', 'Order', 430, 70);
      e('ui', 'domain', 'dependency', { stereotype: 'import' });
      e('persistence', 'domain', 'dependency', { stereotype: 'access' });
    });
    case 'object': return build(({ n, c, e }) => {
      c('customer', 'Customer', 0, 0, { attributes: [createAttribute({ name: 'name', type: 'String', visibility: '-' })] });
      n('alice', 'object', 0, 220, { name: 'alice', type: 'Customer', body: 'name = "Alice"' });
      n('o1', 'object', 320, 220, { name: 'o1', type: 'Order', body: 'total = 42.0\nstatus = OPEN' });
      e('alice', 'o1', 'link', { name: 'places' });
      e('alice', 'customer', 'dependency', { stereotype: 'instanceOf' });
    });
    case 'component': return build(({ n, c, e }) => {
      n('web', 'component', 0, 0, { name: 'WebShop' });
      n('orders', 'component', 380, 0, { name: 'OrderService' });
      c('iorder', 'IOrders', 210, 180, { kind: 'interface' });
      n('db', 'component', 380, 260, { name: 'Database', stereotype: 'subsystem' });
      n('jar', 'artifact', 0, 260, { name: 'orders.jar' });
      e('orders', 'iorder', 'realization');
      e('web', 'iorder', 'usage');
      e('orders', 'db', 'dependency');
    });
    case 'deployment': return build(({ n, e }) => {
      n('server', 'node', 0, 0, { name: 'AppServer', stereotype: 'device' }, { w: 300, h: 220 });
      n('tomcat', 'node', 30, 60, { name: 'Tomcat', stereotype: 'executionEnvironment' }, { w: 230, h: 130 });
      n('war', 'artifact', 60, 110, { name: 'shop.war' });
      n('dbserver', 'node', 460, 20, { name: 'DbServer', stereotype: 'device' }, { w: 220, h: 140 });
      n('schema', 'artifact', 495, 240, { name: 'schema.sql' });
      e('server', 'dbserver', 'communicationPath', { stereotype: 'TCP/IP' });
      e('schema', 'dbserver', 'deployment');
    });
    case 'compositeStructure': return build(({ n, c, e }) => {
      c('car', 'Car', 0, 0, { hideAttributes: true, hideOperations: true });
      n('engine', 'part', 0, 160, { name: 'e', type: 'Engine' });
      n('wheel', 'part', 300, 160, { name: 'w', type: 'Wheel', multiplicity: '4' });
      n('port', 'port', 140, 300, { name: 'p', type: 'Power' });
      e('engine', 'wheel', 'connector', { name: 'axle' });
      e('engine', 'port', 'connector');
    });
    case 'profile': return build(({ n, e }) => {
      n('entity', 'stereotype', 0, 0, { name: 'Entity', body: 'table : String\nschema : String' });
      n('meta', 'metaclass', 0, 200, { name: 'Class' });
      n('id', 'stereotype', 260, 0, { name: 'Id' });
      n('prop', 'metaclass', 260, 200, { name: 'Property' });
      e('entity', 'meta', 'extension');
      e('id', 'prop', 'extension');
    });
    case 'useCase': return build(({ n, e }) => {
      n('customer', 'actor', 0, 120, { name: 'Customer' });
      n('shop', 'subject', 180, 0, { name: 'Web shop' }, { w: 420, h: 360 });
      n('browse', 'useCase', 300, 50, { name: 'Browse catalog' });
      n('checkout', 'useCase', 300, 160, { name: 'Check out', body: 'payment' });
      n('pay', 'useCase', 300, 270, { name: 'Pay' });
      n('coupon', 'useCase', 640, 160, { name: 'Apply coupon' });
      n('bank', 'actor', 680, 280, { name: 'Bank' });
      e('customer', 'browse', 'association');
      e('customer', 'checkout', 'association');
      e('checkout', 'pay', 'include');
      e('coupon', 'checkout', 'extend', { guard: 'has coupon' });
      e('pay', 'bank', 'association');
    });
    case 'activity': return build(({ n, e }) => {
      n('start', 'initial', 188, 0);
      n('receive', 'action', 130, 60, { name: 'Receive order' });
      n('fork', 'fork', 80, 150, {}, { w: 240, h: 8 });
      n('pick', 'action', 20, 200, { name: 'Pick items' });
      n('invoice', 'action', 240, 200, { name: 'Send invoice' });
      n('join', 'fork', 80, 290, {}, { w: 240, h: 8 });
      n('paid', 'decision', 182, 340);
      n('ship', 'action', 40, 420, { name: 'Ship order' });
      n('cancel', 'action', 260, 420, { name: 'Cancel order' });
      n('merge', 'decision', 182, 510);
      n('end', 'final', 186, 590);
      e('start', 'receive', 'controlFlow');
      e('receive', 'fork', 'controlFlow');
      e('fork', 'pick', 'controlFlow');
      e('fork', 'invoice', 'controlFlow');
      e('pick', 'join', 'controlFlow');
      e('invoice', 'join', 'controlFlow');
      e('join', 'paid', 'controlFlow');
      e('paid', 'ship', 'controlFlow', { guard: 'paid' });
      e('paid', 'cancel', 'controlFlow', { guard: 'else' });
      e('ship', 'merge', 'controlFlow');
      e('cancel', 'merge', 'controlFlow');
      e('merge', 'end', 'controlFlow');
    });
    case 'stateMachine': return build(({ n, e }) => {
      n('start', 'initial', 40, 50);
      n('idle', 'state', 160, 30, { name: 'Idle' });
      n('running', 'state', 460, 20, { name: 'Running', body: 'entry / startMotor\ndo / run\nexit / stopMotor' }, { w: 190, h: 100 });
      n('paused', 'state', 460, 240, { name: 'Paused' });
      n('end', 'final', 760, 56);
      e('start', 'idle', 'transition');
      e('idle', 'running', 'transition', { trigger: 'start', guard: 'ready', effect: 'init()' });
      e('running', 'paused', 'transition', { trigger: 'pause' });
      e('paused', 'running', 'transition', { trigger: 'resume' });
      e('running', 'idle', 'transition', { trigger: 'stop' });
      e('running', 'end', 'transition', { trigger: 'shutdown' });
    });
    case 'sequence': return build(({ n, e }) => {
      n('client', 'lifeline', 0, 0, { name: 'c', type: 'Client' }, { w: 140, h: 360 });
      n('server', 'lifeline', 240, 0, { name: 's', type: 'Server' }, { w: 140, h: 360 });
      n('db', 'lifeline', 480, 0, { name: 'db', type: 'Database' }, { w: 140, h: 360 });
      n('frag', 'fragment', 290, 112, { operator: 'opt', body: 'not cached' }, { w: 360, h: 112 });
      e('client', 'server', 'message', { name: 'login(user)', messageSort: 'synchCall', order: 1 });
      e('server', 'db', 'message', { name: 'query()', messageSort: 'synchCall', order: 2 });
      e('db', 'server', 'message', { name: 'rows', messageSort: 'reply', order: 3 });
      e('server', 'client', 'message', { name: 'token', messageSort: 'reply', order: 4 });
      e('server', 'client', 'message', { name: 'notify()', messageSort: 'asynchCall', order: 5 });
    });
    case 'communication': return build(({ n, e }) => {
      n('client', 'lifeline', 0, 100, { name: 'c', type: 'Client' }, { w: 140, h: 50 });
      n('server', 'lifeline', 340, 100, { name: 's', type: 'Server' }, { w: 140, h: 50 });
      n('db', 'lifeline', 340, 320, { name: 'db', type: 'Database' }, { w: 140, h: 50 });
      e('client', 'server', 'message', { name: 'login(user)', order: 1 });
      e('server', 'db', 'message', { name: 'query()', order: 2 });
      e('server', 'client', 'message', { name: 'notify()', messageSort: 'asynchCall', order: 3 });
    });
    case 'timing': return build(({ n }) => {
      n('door', 'timingLifeline', 0, 0, { name: 'door', type: 'Door', body: 'Open\nClosed', timeline: 'Closed 100, Open 60, Closed 140' }, { w: 560, h: 110 });
      n('alarm', 'timingLifeline', 0, 130, { name: 'alarm', type: 'Alarm', body: 'On\nOff', timeline: 'Off 120, On 80, Off 100' }, { w: 560, h: 110 });
    });
    case 'interactionOverview': return build(({ n, e }) => {
      n('start', 'initial', 108, 0);
      n('auth', 'interactionUse', 0, 60, { name: 'Authenticate' });
      n('ok', 'decision', 102, 170);
      n('order', 'interactionUse', 0, 250, { name: 'Place order' });
      n('end', 'final', 106, 360);
      n('fail', 'final', 300, 174);
      e('start', 'auth', 'controlFlow');
      e('auth', 'ok', 'controlFlow');
      e('ok', 'order', 'controlFlow', { guard: 'ok' });
      e('ok', 'fail', 'controlFlow', { guard: 'failed' });
      e('order', 'end', 'controlFlow');
    });
  }
}
