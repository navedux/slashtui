/** What someone could mean by a few letters. The best first: a name starts with them, then contains them, then its other words do. */
export function bestMatches<Item>(items: readonly Item[], query: string, wordsOf: (item: Item) => {names: string[]; others?: string[]}): Item[] {
  const wanted = query.trim().toLowerCase();
  const rank = (item: Item) => {
    const {names, others = []} = wordsOf(item);
    if (names.some(name => name.toLowerCase().startsWith(wanted))) return 0;
    if (names.some(name => name.toLowerCase().includes(wanted))) return 1;
    return others.some(word => word.toLowerCase().includes(wanted)) ? 2 : 3;
  };
  return items
    .map(item => ({item, rank: rank(item)}))
    .filter(match => match.rank < 3)
    .toSorted((a, b) => a.rank - b.rank)
    .map(({item}) => item);
}
