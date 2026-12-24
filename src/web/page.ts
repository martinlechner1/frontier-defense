export function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`The page has no element "${id}"`);
  return found as T;
}

export const dollars = (amount: number) => `$${amount.toLocaleString("en-US")}`;
/** Gold nuggets, the money for the overworld, have their own symbol (FR-001 of 009). */
export const nuggets = (amount: number) => `◆${amount.toLocaleString("en-US")}`;
