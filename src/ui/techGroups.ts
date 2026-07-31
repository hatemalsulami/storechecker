import type { TechCategory, TechItem } from '../types';

// `tech` arrives pre-sorted by analyzeTech() in CATEGORY_ORDER, so grouping by
// insertion order alone is enough to keep categories in the right sequence.
export function groupTechByCategory(tech: TechItem[]): [TechCategory, TechItem[]][] {
  const map = new Map<TechCategory, TechItem[]>();
  for (const item of tech) {
    const list = map.get(item.category) ?? [];
    list.push(item);
    map.set(item.category, list);
  }
  return [...map.entries()];
}
