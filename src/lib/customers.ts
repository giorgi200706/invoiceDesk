import type { Party } from "../app/store";

/** Two customers with one id (older versions could save that) were edited and deleted together: the later one gets its own. */
export function uniqueIds(customers: Party[]): Party[] {
  const seen = new Set<string>();
  return customers.map((c) => {
    let id = c.id;
    while (seen.has(id)) id += `:${c.code}`;
    seen.add(id);
    return id === c.id ? c : { ...c, id };
  });
}

/**
 * ID codes the invoice's buyer may not use: they belong to another saved customer. The same name = the same customer,
 * even with another id (a restored Excel file gives new ids).
 */
export const codesOfOthers = (customers: readonly Party[], buyer: Party): string[] =>
  customers.filter((c) => c.id !== buyer.id && c.name !== buyer.name.trim()).map((c) => c.code);

/**
 * Saves an invoice's buyer among the customers, by ID code. Never touches another customer. `base` = the buyer before the
 * user typed (picked customer, saved draft, copied invoice, or empty): only what differs from it changes a saved customer,
 * so an older copy on an invoice never brings old contacts back.
 */
export function rememberCustomer(customers: Party[], buyer: Party, base: Party, newId: () => string): { buyer: Party; customers: Party[] } {
  const same = customers.find((c) => c.code === buyer.code);
  let saved = buyer;
  if (same) {
    const typed = Object.fromEntries(Object.entries(buyer).filter(([k, v]) => v !== base[k as keyof Party]));
    saved = { ...same, ...typed, id: same.id, createdAt: same.createdAt };
  } else if (customers.some((c) => c.id === buyer.id)) {
    saved = { ...buyer, id: newId(), createdAt: undefined }; // picked, then given another code: a new customer
  }
  return { buyer: { ...buyer, id: saved.id }, customers: [...customers.filter((c) => c.code !== buyer.code), saved] };
}
