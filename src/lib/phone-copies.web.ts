/** A browser's pickers leave no copies behind, and don't close the page. See phone-copies.ts. */
export function dropCopies(): void {}

export function photoStarts(): void {}

export function photoUnderWay(): { uri: string | null } | null {
  return null;
}
