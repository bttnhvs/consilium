import type { SymptomDto } from '@consilium/shared';

/** "Fáradtság, fejfájás," as a list of different lower-case tags. */
export function parseTags(text: string): string[] {
  const tags = text
    .split(',')
    .map((tag) => tag.trim().toLowerCase().slice(0, 40))
    .filter(Boolean);
  return [...new Set(tags)].slice(0, 10);
}

/** The most used tag first. */
export function tagCounts(
  items: readonly SymptomDto[],
): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const tag of items.flatMap(({ tags }) => tags)) {
    counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'hu'));
}

/** Days in the order of the entries (latest first). */
export function groupByDay(
  items: readonly SymptomDto[],
  tag: string | null,
): { date: string; items: SymptomDto[] }[] {
  const days: { date: string; items: SymptomDto[] }[] = [];
  for (const item of items) {
    if (tag !== null && !item.tags.includes(tag)) continue;
    const last = days.at(-1);
    if (last?.date === item.date) last.items.push(item);
    else days.push({ date: item.date, items: [item] });
  }
  return days;
}
