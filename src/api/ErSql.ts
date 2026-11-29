import type { UMLFlowEdge, UMLFlowNode } from './Storage';
import type { UMLElement } from './Uml';

/**
 * Entity-relationship model (Chen notation) → relational schema → SQL (CREATE TABLE).
 *
 * Rules (the usual textbook mapping):
 *  - Every entity becomes a table; key attributes form the primary key (a surrogate `id` is added if there is none).
 *  - Composite attributes are flattened; derived attributes are left out; multi-valued attributes get a table of their own.
 *  - A weak entity takes the key of its owner (identifying relationship) into its primary key.
 *  - 1:n — the table on the n side gets a foreign key; 1:1 — one side gets a unique foreign key;
 *    n:m and relationships of degree ≥ 3 become a table of their own.
 *
 * Cardinalities: Chen style "1" / "n" / "m" written at the entity, or (min,max) participation.
 * In Chen style the FK goes to the entity marked "n"; in (min,max) style to the entity with max 1.
 */

export type Column = { name: string; type: string; pk?: boolean; fk?: { table: string; column: string }; nullable?: boolean; unique?: boolean };
export type Table = { name: string; columns: Column[]; comment?: string; uniques?: string[][]; cascade?: boolean };
export type ErSchema = { tables: Table[]; warnings: string[] };

const DEFAULT_TYPE = 'VARCHAR(255)';

/** A safe SQL identifier: letters, digits and _, starting with a letter (umlauts transliterated). */
export function sqlIdent(raw: string, fallback = 'unnamed'): string {
  const s = raw.trim()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60);
  if (!s) return fallback;
  return /^[A-Za-z]/.test(s) ? s : `t_${s}`;
}

/** Only well-formed SQL types are passed through (the type ends up in generated code). */
function sqlType(raw?: string): string {
  const t = raw?.trim().toUpperCase() ?? '';
  return /^[A-Z][A-Z ]{0,30}(\(\s*\d{1,5}\s*(,\s*\d{1,3}\s*)?\))?$/.test(t) ? t.replace(/\s+/g, ' ') : DEFAULT_TYPE;
}

type Card = { many: boolean; min?: number; minmax: boolean };

/** "1", "n", "(0,1)", "(1,*)", "0..1", "c" … → one/many. */
export function parseCardinality(raw?: string): Card {
  const s = (raw ?? '').trim().toLowerCase().replace(/\s+/g, '');
  const mm = /^[([]?(\d+|[a-z*])[,.;]{1,2}(\d+|[a-z*])[)\]]?$/.exec(s);
  if (mm) return { many: mm[2] !== '1' && mm[2] !== '0', min: /^\d+$/.test(mm[1]) ? Number(mm[1]) : undefined, minmax: s.includes(',') || s.startsWith('(') };
  if (s === '1' || s === 'c' || s === '0' || s === '') return { many: false, minmax: false };
  return { many: true, minmax: false };
}

export function erSchema(nodes: UMLFlowNode[], edges: UMLFlowEdge[]): ErSchema {
  const warnings: string[] = [];
  const el = new Map<string, { id: string; d: UMLElement }>();
  for (const n of nodes) if (n.type === 'element') el.set(n.id, { id: n.id, d: n.data });
  const kindOf = (id: string) => el.get(id)?.d.kind;
  const links = edges.filter(e => e.data?.kind === 'erLink' && el.has(e.source) && el.has(e.target));
  const neighbours = (id: string) => links.flatMap(e => (e.source === id ? [{ other: e.target, e }] : e.target === id ? [{ other: e.source, e }] : []));

  // ---- attributes: owner → attribute trees (composite attributes are attributes linked to attributes)
  const attrOwner = new Map<string, string>();
  const children = new Map<string, string[]>();
  const queue: string[] = [];
  for (const [id, x] of el) if (x.d.kind === 'entity' || x.d.kind === 'erRelationship') queue.push(id);
  const seen = new Set(queue);
  while (queue.length) {
    const id = queue.shift()!;
    for (const { other } of neighbours(id)) {
      if (kindOf(other) !== 'erAttribute' || seen.has(other)) continue;
      seen.add(other);
      attrOwner.set(other, id);
      children.set(id, [...(children.get(id) ?? []), other]);
      queue.push(other);
    }
  }
  for (const [id, x] of el) if (x.d.kind === 'erAttribute' && !seen.has(id)) warnings.push(`Attribute “${x.d.name}” is not connected to an entity or relationship.`);

  /** Atomic columns of an owner: composite attributes are replaced by their parts. */
  const atomic = (owner: string): { d: UMLElement; key: boolean }[] => (children.get(owner) ?? []).flatMap(a => {
    const d = el.get(a)!.d;
    if (d.isDerived) return [];
    const parts = children.get(a) ?? [];
    if (parts.length) return atomic(a).map(p => ({ ...p, key: p.key || !!d.isKey }));
    return [{ d, key: !!d.isKey }];
  });
  const multi = (owner: string) => atomic(owner).filter(a => a.d.isMultivalued);

  const tableName = new Map<string, string>();
  const usedNames = new Set<string>();
  const uniqueName = (base: string) => {
    let n = base;
    for (let i = 2; usedNames.has(n.toLowerCase()); i++) n = `${base}${i}`;
    usedNames.add(n.toLowerCase());
    return n;
  };
  const entities = [...el.values()].filter(x => x.d.kind === 'entity');
  for (const e of entities) tableName.set(e.id, uniqueName(sqlIdent(e.d.name, 'Entity')));

  const tables = new Map<string, Table>();
  const addColumn = (t: Table, c: Column) => {
    let name = c.name;
    for (let i = 2; t.columns.some(x => x.name.toLowerCase() === name.toLowerCase()); i++) name = `${c.name}${i}`;
    const col = { ...c, name };
    t.columns.push(col);
    return col;
  };

  // ---- relationships with their participants
  const rels = [...el.values()].filter(x => x.d.kind === 'erRelationship').map(r => ({
    r,
    parts: neighbours(r.id).filter(n => kindOf(n.other) === 'entity').map(n => ({ entity: n.other, card: parseCardinality(n.e.data?.name), total: !!n.e.data?.isTotal, label: n.e.data?.name?.trim() })),
  }));

  // ---- entity tables (own attributes, primary key)
  for (const e of entities) {
    const t: Table = { name: tableName.get(e.id)!, columns: [] };
    for (const a of atomic(e.id)) {
      if (a.d.isMultivalued) continue;
      addColumn(t, { name: sqlIdent(a.d.name, 'attr'), type: sqlType(a.d.type), pk: a.key });
    }
    tables.set(e.id, t);
  }

  // ---- weak entities: owner key (resolved owner-first, so chains of weak entities work)
  const ownerOf = new Map<string, string>();
  for (const { r, parts } of rels) {
    if (!r.d.isWeak) continue;
    const weak = parts.find(p => el.get(p.entity)?.d.isWeak);
    const owner = parts.find(p => p !== weak);
    if (weak && owner) ownerOf.set(weak.entity, owner.entity);
    else warnings.push(`Identifying relationship “${r.d.name}” needs a weak entity and its owner.`);
  }
  const pkOf = (id: string) => tables.get(id)!.columns.filter(c => c.pk);
  const fkName = (refTable: string, col: string) => (col.toLowerCase().includes(refTable.toLowerCase()) ? col : `${refTable.charAt(0).toLowerCase()}${refTable.slice(1)}_${col}`);
  const done = new Set<string>();
  const resolveWeak = (id: string, depth = 0) => {
    if (done.has(id) || depth > 20) return;
    done.add(id);
    const owner = ownerOf.get(id);
    if (!owner) return;
    resolveWeak(owner, depth + 1);
    const t = tables.get(id)!;
    ensurePk(owner);
    const ref = tables.get(owner)!;
    for (const k of pkOf(owner)) t.columns.unshift({ name: fkName(ref.name, k.name), type: k.type, pk: true, fk: { table: ref.name, column: k.name } });
    t.cascade = true;
  };
  const ensurePk = (id: string) => {
    if (ownerOf.has(id)) resolveWeak(id);
    const t = tables.get(id)!;
    if (!t.columns.some(c => c.pk)) {
      t.columns.unshift({ name: sqlIdent(`${t.name}_id`), type: 'INTEGER', pk: true });
      t.comment = 'No key attribute in the model: a surrogate key was added.';
      warnings.push(`Entity “${el.get(id)!.d.name}” has no key attribute; “${t.columns[0].name}” was added.`);
    }
  };
  for (const e of entities) if (el.get(e.id)!.d.isWeak && !ownerOf.has(e.id)) warnings.push(`Weak entity “${e.d.name}” has no identifying relationship.`);
  for (const e of entities) resolveWeak(e.id);
  for (const e of entities) ensurePk(e.id);

  const extra: Table[] = [];
  const relAttrs = (relId: string) => atomic(relId).filter(a => !a.d.isMultivalued);
  const addFks = (t: Table, target: string, opts: { pk?: boolean; nullable?: boolean; unique?: boolean; prefix?: string }) => {
    const ref = tables.get(target)!;
    const cols = pkOf(target).map(k => addColumn(t, {
      name: opts.prefix ? sqlIdent(`${opts.prefix}_${k.name}`) : fkName(ref.name, k.name), type: k.type, pk: opts.pk, nullable: opts.nullable, fk: { table: ref.name, column: k.name },
    }));
    if (opts.unique) t.uniques = [...(t.uniques ?? []), cols.map(c => c.name)];
  };

  // ---- relationships
  for (const { r, parts } of rels) {
    if (r.d.isWeak && parts.length === 2) {
      // Identifying relationship: already handled by the weak entity; its attributes go there.
      const weak = parts.find(p => el.get(p.entity)?.d.isWeak);
      if (weak) for (const a of relAttrs(r.id)) addColumn(tables.get(weak.entity)!, { name: sqlIdent(a.d.name), type: sqlType(a.d.type), pk: a.key });
      continue;
    }
    if (parts.length < 2) {
      warnings.push(`Relationship “${r.d.name}” connects fewer than two entities.`);
      continue;
    }
    const minmax = parts.some(p => p.card.minmax);
    // `one` = at most one partner on the other side of a binary relationship.
    const holderSide = (a: typeof parts[number], b: typeof parts[number]) => {
      if (minmax) return !a.card.many && b.card.many ? a : !b.card.many && a.card.many ? b : undefined;
      return a.card.many && !b.card.many ? a : b.card.many && !a.card.many ? b : undefined;
    };
    const unlabelled = parts.filter(p => !p.label);
    if (unlabelled.length) warnings.push(`Relationship “${r.d.name}”: cardinality missing at ${unlabelled.map(p => `“${el.get(p.entity)!.d.name}”`).join(', ')} (taken as 1).`);
    const recursive = new Set(parts.map(p => p.entity)).size < parts.length;
    const bothOne = parts.length === 2 && !parts[0].card.many && !parts[1].card.many;
    const holder = parts.length === 2 && !recursive ? holderSide(parts[0], parts[1]) : undefined;
    if (holder || (bothOne && !recursive)) {
      // 1:n → FK on the n side (Chen) / the max-1 side (min,max). 1:1 → unique FK on the side with total participation.
      const h = holder ?? (parts[1].total || parts[1].card.min === 1 ? parts[1] : parts[0]);
      const other = parts.find(p => p !== h)!;
      const t = tables.get(h.entity)!;
      const mandatory = minmax ? (h.card.min ?? 0) >= 1 : h.total;
      addFks(t, other.entity, { nullable: !mandatory, unique: !holder });
      for (const a of relAttrs(r.id)) addColumn(t, { name: sqlIdent(a.d.name), type: sqlType(a.d.type), nullable: true });
      continue;
    }
    if (recursive && parts.length === 2 && parts[0].card.many !== parts[1].card.many) {
      // Recursive 1:n (e.g. employee manages employee): a second, renamed key column in the same table.
      const t = tables.get(parts[0].entity)!;
      addFks(t, parts[0].entity, { nullable: true, prefix: sqlIdent(r.d.name, 'ref') });
      continue;
    }
    // n:m, degree ≥ 3 or recursive: own table. Its key: the keys of the "many" participants (all if none).
    const t: Table = { name: uniqueName(sqlIdent(r.d.name, 'Relationship')), columns: [] };
    const many = parts.filter(p => p.card.many);
    const keyParts = many.length ? many : parts;
    const counts = new Map<string, number>();
    for (const p of parts) {
      const n = (counts.get(p.entity) ?? 0) + 1;
      counts.set(p.entity, n);
      addFks(t, p.entity, { pk: keyParts.includes(p), prefix: n > 1 ? `${tables.get(p.entity)!.name}${n}` : undefined });
    }
    if (!t.columns.some(c => c.pk)) t.columns.forEach(c => { c.pk = true; });
    for (const a of relAttrs(r.id)) addColumn(t, { name: sqlIdent(a.d.name), type: sqlType(a.d.type), pk: a.key });
    extra.push(t);
  }

  // ---- multi-valued attributes: one table per attribute
  for (const owner of [...entities.map(e => e.id)]) {
    for (const a of multi(owner)) {
      const ref = tables.get(owner)!;
      const t: Table = { name: uniqueName(sqlIdent(`${ref.name}_${a.d.name}`)), columns: [], cascade: true };
      addFks(t, owner, { pk: true });
      addColumn(t, { name: sqlIdent(a.d.name), type: sqlType(a.d.type), pk: true });
      extra.push(t);
    }
  }

  // Referenced tables first, so the script runs top to bottom.
  const all = [...entities.map(e => tables.get(e.id)!), ...extra];
  const ordered: Table[] = [];
  const placed = new Set<string>();
  const place = (t: Table, depth = 0) => {
    if (placed.has(t.name) || depth > 50) return;
    placed.add(t.name);
    for (const c of t.columns) if (c.fk && c.fk.table !== t.name) { const ref = all.find(x => x.name === c.fk!.table); if (ref) place(ref, depth + 1); }
    ordered.push(t);
  };
  all.forEach(t => place(t));
  return { tables: ordered, warnings };
}

/** SQL keywords that cannot be table or column names unquoted (ORDER, USER, …): quoted as "Order". */
const SQL_RESERVED = new Set(('add all alter and any as asc between by case check column constraint create cross current date default delete desc distinct drop '
  + 'else end exists foreign from full grant group having in index inner insert intersect into is join key left like limit not null on or order outer '
  + 'primary references right row rows select set table then time timestamp to union unique update user using value values view when where with').split(' '));
const q = (name: string) => (SQL_RESERVED.has(name.toLowerCase()) ? `"${name}"` : name);

const comment = (s: string) => s.replace(/[\r\n]+/g, ' ').replace(/\*\//g, '* /');

export function schemaToSql(schema: ErSchema): string {
  const out: string[] = ['-- Generated by EasyGraphx from the entity-relationship model.', ''];
  for (const w of schema.warnings) out.push(`-- Note: ${comment(w)}`);
  if (schema.warnings.length) out.push('');
  for (const t of schema.tables) {
    if (t.comment) out.push(`-- ${comment(t.comment)}`);
    const lines = t.columns.map(c => `  ${q(c.name)} ${c.type}${c.pk ? ' NOT NULL' : c.nullable ? '' : c.fk ? ' NOT NULL' : ''}`);
    const pk = t.columns.filter(c => c.pk).map(c => q(c.name));
    if (pk.length) lines.push(`  PRIMARY KEY (${pk.join(', ')})`);
    for (const u of t.uniques ?? []) lines.push(`  UNIQUE (${u.map(q).join(', ')})`);
    // One FOREIGN KEY per referenced table (composite keys stay together).
    const byRef = new Map<string, Column[]>();
    t.columns.forEach(c => {
      if (!c.fk) return;
      const k = `${c.fk.table}|${c.name.replace(/\d+$/, '')}|${byRef.size}`;
      const prev = [...byRef.entries()].find(([key, cols]) => key.startsWith(`${c.fk!.table}|`) && !cols.some(x => x.fk!.column === c.fk!.column));
      if (prev) prev[1].push(c); else byRef.set(k, [c]);
    });
    for (const cols of byRef.values()) {
      lines.push(`  FOREIGN KEY (${cols.map(c => q(c.name)).join(', ')}) REFERENCES ${q(cols[0].fk!.table)} (${cols.map(c => q(c.fk!.column)).join(', ')})${t.cascade && cols.every(c => c.pk) ? ' ON DELETE CASCADE' : ''}`);
    }
    out.push(`CREATE TABLE ${q(t.name)} (`, lines.join(',\n'), ');', '');
  }
  return out.join('\n');
}

/** Relational schema in the usual text notation: key underlined (as _key_), foreign keys marked with ↑. */
export function schemaToText(schema: ErSchema): string {
  return schema.tables.map(t => `${t.name} (${t.columns.map(c => `${c.pk ? `_${c.name}_` : c.name}${c.fk ? '↑' : ''}`).join(', ')})`).join('\n');
}
