export function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`The page has no element "${id}"`);
  return found as T;
}

export const dollars = (amount: number) => `$${amount.toLocaleString("en-US")}`;
