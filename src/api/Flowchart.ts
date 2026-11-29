import type { UMLFlowEdge, UMLFlowNode } from './Storage';
import { createNSBlock, type NSBlock, type UMLElement } from './Uml';

/**
 * Program flowchart (DIN 66001) → structured blocks (the structogram model), the basis for code generation.
 *
 * Recognised structures:
 *  - sequences of operations, input/output and subroutine calls;
 *  - decisions whose branches meet again (if / else, or a case selection with more than two lines);
 *  - loops drawn with loop limit symbols (start … end, condition in either of them);
 *  - loops drawn with a decision and a line back: pre-test (decision at the top) and post-test (decision at the bottom),
 *    other cycles become an endless loop with exits; lines leaving a loop become `break`.
 * Connectors (Übergangsstellen) with the same label are joined. Anything else is reported as unstructured.
 */

const EXIT = '#exit';
const YES = /^(y|yes|j|ja|true|wahr|t|1|ok|\+)$/i;
const NO = /^(n|no|nein|false|falsch|f|0|else|sonst|-)$/i;

type Succ = { to: string; label: string };
type Frame = { header: string; body: Set<string>; exit?: string; latch?: string };

export type FlowStart = { id: string; name: string };

const PAP = new Set(['terminator', 'process', 'branch', 'io', 'subroutine', 'connector', 'loopStart', 'loopEnd']);
const firstLine = (s: string) => s.split('\n')[0].trim();
const restLines = (s: string) => s.split('\n').slice(1).map(l => l.trim()).filter(Boolean).join(' ');
const condText = (s: string) => s.replace(/\s+/g, ' ').trim().replace(/\?$/, '').trim();

function graph(nodes: UMLFlowNode[], edges: UMLFlowEdge[]) {
  const el = new Map<string, UMLElement>();
  for (const n of nodes) if (n.type === 'element' && PAP.has(n.data.kind)) el.set(n.id, n.data);
  const raw = new Map<string, Succ[]>();
  for (const e of edges) {
    if (e.data?.kind !== 'flow' || !el.has(e.source) || !el.has(e.target)) continue;
    raw.set(e.source, [...(raw.get(e.source) ?? []), { to: e.target, label: e.data.name?.trim() ?? '' }]);
  }
  // Connectors: an "out" connector (no outgoing line) continues at the "in" connector with the same label.
  const connectorTarget = (id: string, depth = 0): string => {
    const d = el.get(id);
    if (!d || d.kind !== 'connector' || depth > 50) return id;
    const own = raw.get(id);
    if (own?.length) return connectorTarget(own[0].to, depth + 1);
    const twin = [...el].find(([k, x]) => k !== id && x.kind === 'connector' && x.name.trim() === d.name.trim() && raw.get(k)?.length);
    return twin ? connectorTarget(raw.get(twin[0])![0].to, depth + 1) : id;
  };
  const succ = new Map<string, Succ[]>();
  for (const [id, list] of raw) if (el.get(id)!.kind !== 'connector') succ.set(id, list.map(s => ({ ...s, to: connectorTarget(s.to) })));
  return { el, succ: (id: string) => succ.get(id) ?? [] };
}

/** Start terminals (no incoming line): one program each. */
export function flowchartStarts(nodes: UMLFlowNode[], edges: UMLFlowEdge[]): FlowStart[] {
  const { el, succ } = graph(nodes, edges);
  const incoming = new Set([...el.keys()].flatMap(id => succ(id).map(s => s.to)));
  return [...el].filter(([id, d]) => d.kind === 'terminator' && !incoming.has(id) && succ(id).length > 0)
    .map(([id, d]) => ({ id, name: firstLine(d.name) || 'Start' }));
}

export function flowchartToBlocks(nodes: UMLFlowNode[], edges: UMLFlowEdge[], startId: string): { blocks: NSBlock[]; warnings: string[] } {
  const { el, succ: succOf } = graph(nodes, edges);
  const warnings: string[] = [];
  const warn = (m: string) => { if (!warnings.includes(m)) warnings.push(m); };
  const label = (id: string) => `“${firstLine(el.get(id)?.name ?? '') || el.get(id)?.kind}”`;
  // A loop end never loops back by itself: lines from a loop end to its loop start are ignored.
  const succ = (id: string) => {
    const d = el.get(id);
    const list = succOf(id);
    return d?.kind === 'loopEnd' ? list.filter(s => el.get(s.to)?.kind !== 'loopStart' || firstLine(el.get(s.to)!.name) !== firstLine(d.name)) : list;
  };

  // ---- reachable nodes, back edges (DFS) → loop headers
  const reach: string[] = [];
  const state = new Map<string, 1 | 2>();
  const back: [string, string][] = [];
  const dfs = (start: string) => {
    const stack: { id: string; i: number }[] = [{ id: start, i: 0 }];
    state.set(start, 1);
    reach.push(start);
    while (stack.length) {
      const top = stack[stack.length - 1];
      const s = succ(top.id);
      if (top.i >= s.length) { state.set(top.id, 2); stack.pop(); continue; }
      const to = s[top.i++].to;
      if (state.get(to) === 1) back.push([top.id, to]);
      else if (!state.has(to)) { state.set(to, 1); reach.push(to); stack.push({ id: to, i: 0 }); }
    }
  };
  if (!el.has(startId)) return { blocks: [], warnings: ['The start terminal was not found.'] };
  dfs(startId);
  const headers = new Set(back.map(([, h]) => h));
  const latches = (h: string) => back.filter(([, x]) => x === h).map(([u]) => u);
  const preds = new Map<string, string[]>();
  for (const id of reach) for (const s of succ(id)) preds.set(s.to, [...(preds.get(s.to) ?? []), id]);
  const loopBody = (h: string) => {
    const body = new Set([h]);
    const work = latches(h).filter(u => !body.has(u));
    work.forEach(u => body.add(u));
    while (work.length) for (const p of preds.get(work.pop()!) ?? []) if (!body.has(p)) { body.add(p); work.push(p); }
    return body;
  };

  // ---- immediate post-dominators (iterative, on the cyclic graph, virtual exit)
  const all = [...reach, EXIT];
  const out = (id: string) => (id === EXIT ? [] : succ(id).length ? succ(id).map(s => s.to) : [EXIT]);
  const pdom = new Map<string, Set<string>>(all.map(id => [id, new Set(id === EXIT ? [EXIT] : all)]));
  for (let changed = true, rounds = 0; changed && rounds < 500; rounds++) {
    changed = false;
    for (const id of [...reach].reverse()) {
      const sets = out(id).map(s => pdom.get(s) ?? new Set<string>());
      const inter = new Set(sets.length ? [...sets[0]].filter(x => sets.every(st => st.has(x))) : []);
      inter.add(id);
      if (inter.size !== pdom.get(id)!.size) { pdom.set(id, inter); changed = true; }
    }
  }
  const ipdom = (id: string): string => {
    const strict = [...pdom.get(id)!].filter(x => x !== id);
    // The immediate one is post-dominated by all the others.
    return strict.find(c => strict.every(o => o === c || pdom.get(c)!.has(o))) ?? EXIT;
  };

  // ---- structuring
  const opened = new Set<string>();
  let steps = 0;
  const ordered = (id: string) => {
    const s = succ(id);
    const yes = s.find(x => YES.test(x.label));
    const no = s.find(x => NO.test(x.label));
    if (s.length === 2 && yes && no) return [yes, no];
    if (s.length === 2 && no && !yes) return [s.find(x => x !== no)!, no];
    if (s.length === 2 && yes && !no) return [yes, s.find(x => x !== yes)!];
    return s;
  };
  const statement = (d: UMLElement): NSBlock | undefined => {
    if (!d.name.trim()) return undefined;
    if (d.kind === 'subroutine') return createNSBlock('call', d.name.trim());
    return createNSBlock('statement', d.name.trim());
  };

  const seq = (start: string, stop: string, frames: Frame[], enterHeader?: string): NSBlock[] => {
    const res: NSBlock[] = [];
    const visited = new Set<string>();
    let n: string | undefined = start;
    while (n !== undefined && n !== stop && n !== EXIT) {
      if (++steps > 20_000) { warn('The flowchart is too complex to convert.'); break; }
      const top = frames[frames.length - 1];
      if (top && n !== enterHeader) {
        if (n === top.header || n === top.latch) break; // back at the header / the final test: next pass
        if (!top.body.has(n)) {
          // Leaves the loop: the way out is copied here, then the loop is left (or the program ends).
          if (n !== top.exit) res.push(...seq(n, top.exit ?? EXIT, frames.slice(0, -1)));
          const last = res[res.length - 1];
          if (!last || last.type !== 'break') res.push(createNSBlock('break', 'break'));
          break;
        }
      }
      if (frames.some(f => f.header === n) && n !== enterHeader) break;
      if (visited.has(n)) { warn(`Unstructured flow at ${label(n)}: lines cross into another part of the program.`); break; }
      visited.add(n);
      const id: string = n;
      const d = el.get(id)!;

      if (headers.has(id) && !opened.has(id) && d.kind !== 'loopStart') {
        opened.add(id);
        const body = loopBody(id);
        const s = ordered(id);
        const inside = s.filter(x => body.has(x.to));
        const outside = s.filter(x => !body.has(x.to));
        if (d.kind === 'branch' && inside.length === 1 && outside.length === 1) {
          // Pre-test loop: the decision is the loop header.
          const negate = NO.test(inside[0].label);
          const cond = condText(d.name);
          const loop = createNSBlock('while', negate ? `until ${cond}` : `while ${cond}`);
          loop.branches![0].blocks = seq(inside[0].to, id, [...frames, { header: id, body, exit: outside[0].to }]);
          res.push(loop);
          n = outside[0].to;
          continue;
        }
        const latch = latches(id).find(u => el.get(u)?.kind === 'branch' && succ(u).length === 2 && succ(u).some(x => !body.has(x.to)));
        if (latch) {
          // Post-test loop: the decision at the end leads back.
          const backEdge = succ(latch).find(x => x.to === id)!;
          const exitEdge = succ(latch).find(x => !body.has(x.to))!;
          const cond = condText(el.get(latch)!.name);
          const loop = createNSBlock('doWhile', NO.test(backEdge.label) || YES.test(exitEdge.label) ? `until ${cond}` : `while ${cond}`);
          const frame = { header: id, body, exit: exitEdge.to, latch };
          loop.branches![0].blocks = seq(id, latch, [...frames, frame], id);
          res.push(loop);
          n = exitEdge.to;
          continue;
        }
        // Any other cycle: an endless loop that is left with break.
        const exitTo = [...body].flatMap(b => succ(b).filter(x => !body.has(x.to)).map(x => x.to))[0];
        const loop = createNSBlock('loop');
        loop.branches![0].blocks = seq(id, '#none', [...frames, { header: id, body, exit: exitTo }], id);
        res.push(loop);
        n = exitTo ?? EXIT;
        continue;
      }
      enterHeader = undefined;

      const s = ordered(id);
      switch (d.kind) {
        case 'terminator': {
          if (s.length) { n = s[0].to; continue; }
          const text = d.name.trim();
          if (/^(return|zurück|rückgabe|gib\s+zurück)\b/i.test(text)) res.push(createNSBlock('break', text));
          else if (stop !== EXIT || frames.length) res.push(createNSBlock('break', 'return'));
          n = EXIT;
          continue;
        }
        case 'loopStart': {
          const name = firstLine(d.name);
          const end = findLoopEnd(id, name);
          if (!end) { warn(`Loop start ${label(id)} has no loop end with the same name.`); n = s[0]?.to; continue; }
          const startCond = restLines(d.name);
          const endCond = restLines(el.get(end)!.name);
          const loop = startCond
            ? createNSBlock(/^(for|für)\b/i.test(startCond) ? 'for' : 'while', startCond)
            : endCond ? createNSBlock('doWhile', endCond) : createNSBlock('loop');
          if (!startCond && !endCond) warn(`Loop ${label(id)} has no condition (an endless loop).`);
          loop.branches![0].blocks = seq(s[0]?.to ?? end, end, frames);
          res.push(loop);
          n = succ(end)[0]?.to ?? EXIT;
          continue;
        }
        case 'loopEnd':
          warn(`Loop end ${label(id)} without a matching loop start.`);
          n = s[0]?.to;
          continue;
        case 'branch': {
          if (s.length < 2) { n = s[0]?.to; continue; }
          const m = ipdom(id);
          const parts = s.map(x => (x.to === m ? [] : seq(x.to, m, frames)));
          const cond = condText(d.name);
          let block: NSBlock;
          if (s.length === 2) {
            block = createNSBlock('if', cond);
            block.branches![0].blocks = parts[0];
            block.branches![1].blocks = parts[1];
            const [a, b] = s;
            if (a.label && !YES.test(a.label)) block.branches![0].label = a.label;
            if (b.label && !NO.test(b.label)) block.branches![1].label = b.label;
          } else {
            block = createNSBlock('switch', cond);
            block.branches = s.map((x, i) => ({ id: `${block.id}-b${i}`, label: x.label || String(i + 1), blocks: parts[i] }));
          }
          res.push(block);
          n = m;
          // The decision left the loop on every path: nothing follows inside the loop.
          if (top && m !== EXIT && !top.body.has(m) && m !== top.header) n = undefined;
          continue;
        }
        default: {
          const b = statement(d);
          if (b) res.push(b);
          if (s.length > 1) warn(`${label(id)} has more than one outgoing line; only a decision may branch.`);
          n = s[0]?.to ?? EXIT;
        }
      }
    }
    return res;
  };

  /** Nearest loop end with the same name, following the flow. */
  const findLoopEnd = (from: string, name: string) => {
    const queue = [from];
    const seen = new Set(queue);
    while (queue.length) {
      const id = queue.shift()!;
      for (const s of succ(id)) {
        const d = el.get(s.to);
        if (d?.kind === 'loopEnd' && firstLine(d.name) === name) return s.to;
        if (!seen.has(s.to)) { seen.add(s.to); queue.push(s.to); }
      }
    }
    return undefined;
  };

  const blocks = seq(startId, EXIT, []);
  return { blocks, warnings };
}
