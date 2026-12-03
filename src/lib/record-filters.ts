export type SearchableRecord = { date: string; searchText: string; category?: string };

export function filterRecords<T extends SearchableRecord>(records: T[], search: string, month: string, category: string) {
  const query = search.trim().toLocaleLowerCase("de");
  return records.filter((record) => (!query || record.searchText.toLocaleLowerCase("de").includes(query))
    && (month === "all" || new Date(record.date).getMonth() + 1 === Number(month))
    && (!category || record.category === category));
}
