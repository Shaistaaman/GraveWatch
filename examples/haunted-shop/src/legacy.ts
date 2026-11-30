// Nobody remembers who asked for this.
export function exportOrdersToCsvV1(rows: string[][]): string {
  return rows.map((row) => row.join(";")).join("\n");
}

export function migrateOrdersFromOldDatabase(): void {
  // TODO: finish migration (2023)
}
