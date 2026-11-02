/** A hand-curated group of countries (similar flags, capitals often confused). */
export interface CuratedGroup {
  readonly name: string;
  readonly ids: readonly string[];
}

/** The other members of every group that contains `id`, in group order, without duplicates. */
export function groupmates(groups: readonly CuratedGroup[], id: string): readonly string[] {
  const out: string[] = [];
  for (const g of groups) {
    if (!g.ids.includes(id)) continue;
    for (const other of g.ids) if (other !== id && !out.includes(other)) out.push(other);
  }
  return out;
}
