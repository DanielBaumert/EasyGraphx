import { newId, type NSBlock, type NSBranch } from './Uml';

/**
 * Immutable edits of a structogram's block tree. Blocks and branches are addressed by id;
 * the top-level sequence has no branch id (`undefined`).
 */

function mapSeq(blocks: NSBlock[], fn: (seq: NSBlock[], branchId: string | undefined) => NSBlock[], branchId?: string): NSBlock[] {
  const own = fn(blocks, branchId);
  return own.map(b => (b.branches ? { ...b, branches: b.branches.map(br => ({ ...br, blocks: mapSeq(br.blocks, fn, br.id) })) } : b));
}

export function updateBlock(blocks: NSBlock[], id: string, patch: Partial<NSBlock> | ((b: NSBlock) => NSBlock)): NSBlock[] {
  return mapSeq(blocks, seq => seq.map(b => (b.id === id ? (typeof patch === 'function' ? patch(b) : { ...b, ...patch }) : b)));
}

export function removeBlock(blocks: NSBlock[], id: string): NSBlock[] {
  return mapSeq(blocks, seq => seq.filter(b => b.id !== id));
}

/** Inserts `block` right after the block `afterId`. */
export function insertAfter(blocks: NSBlock[], afterId: string, block: NSBlock): NSBlock[] {
  return mapSeq(blocks, seq => {
    const i = seq.findIndex(b => b.id === afterId);
    return i < 0 ? seq : [...seq.slice(0, i + 1), block, ...seq.slice(i + 1)];
  });
}

/** Appends `block` to the branch `branchId`, or to the top-level sequence if it is undefined. */
export function appendTo(blocks: NSBlock[], branchId: string | undefined, block: NSBlock): NSBlock[] {
  if (branchId === undefined) return [...blocks, block];
  return mapSeq(blocks, (seq, id) => (id === branchId ? [...seq, block] : seq));
}

/** Moves a block one place up or down within its sequence. */
export function moveBlock(blocks: NSBlock[], id: string, delta: -1 | 1): NSBlock[] {
  return mapSeq(blocks, seq => {
    const i = seq.findIndex(b => b.id === id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= seq.length) return seq;
    const copy = [...seq];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    return copy;
  });
}

export function updateBranch(blocks: NSBlock[], branchId: string, patch: Partial<NSBranch>): NSBlock[] {
  return mapSeq(blocks, seq => seq.map(b => (b.branches?.some(br => br.id === branchId)
    ? { ...b, branches: b.branches.map(br => (br.id === branchId ? { ...br, ...patch } : br)) }
    : b)));
}

/** Adds a case (case selection) or a branch (parallel) before the last one. */
export function addBranch(blocks: NSBlock[], blockId: string): NSBlock[] {
  return updateBlock(blocks, blockId, b => {
    const branches = b.branches ?? [];
    const label = b.type === 'switch' ? String(branches.length) : '';
    const fresh: NSBranch = { id: newId('nsb'), label, blocks: [] };
    // The last case of a case selection is usually "else"; new cases go before it.
    const at = b.type === 'switch' && branches.length > 0 ? branches.length - 1 : branches.length;
    return { ...b, branches: [...branches.slice(0, at), fresh, ...branches.slice(at)] };
  });
}

export function removeBranch(blocks: NSBlock[], branchId: string): NSBlock[] {
  return mapSeq(blocks, seq => seq.map(b => (b.branches?.some(br => br.id === branchId) && b.branches.length > 1
    ? { ...b, branches: b.branches.filter(br => br.id !== branchId) }
    : b)));
}

export function findBlock(blocks: NSBlock[], id: string): NSBlock | undefined {
  for (const b of blocks) {
    if (b.id === id) return b;
    for (const br of b.branches ?? []) {
      const hit = findBlock(br.blocks, id);
      if (hit) return hit;
    }
  }
  return undefined;
}

/** All blocks, depth first (validation, counting). */
export function allBlocks(blocks: NSBlock[]): NSBlock[] {
  return blocks.flatMap(b => [b, ...(b.branches ?? []).flatMap(br => allBlocks(br.blocks))]);
}
