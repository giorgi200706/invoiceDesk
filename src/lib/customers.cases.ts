/** Shared cases for customers.ts (Vitest and /tests). A customer is written "id name code email". */
import type { Party } from "../app/store";
import { codesOfOthers, rememberCustomer, uniqueIds } from "./customers";

const p = (s: string): Party => {
  const [id, name, code, email = ""] = s.split(" ");
  return { id, kind: "company", name, code, address: "", phone: "", email, iban: "" };
};
const text = (list: Party[]) => list.map((c) => [c.id, c.name, c.code, c.email].join(" ").trim()).join(", ");
const SAVED = ["1 Anna 111 a@x.ge", "2 Karva 222 k@x.ge"];

/** [buyer, customers after saving the invoice]; "buyer < base": what the form started from, else the saved customer with that id */
export const REMEMBER_CASES: ReadonlyArray<readonly [string, string]> = [
  ["9 New 333", "1 Anna 111 a@x.ge, 2 Karva 222 k@x.ge, 9 New 333"],
  ["2 Karva 222 new@x.ge", "1 Anna 111 a@x.ge, 2 Karva 222 new@x.ge"], // picked, e-mail changed
  ["2 Karva 222", "1 Anna 111 a@x.ge, 2 Karva 222"], // picked, e-mail removed
  ["2 Other 333", "1 Anna 111 a@x.ge, 2 Karva 222 k@x.ge, new Other 333"], // picked, then another code: both stay, own ids
  ["9 Karva 222", "1 Anna 111 a@x.ge, 2 Karva 222 k@x.ge"], // typed again: the saved e-mail stays
  ["2 Karva 222 old@x.ge < 2 Karva 222 old@x.ge", "1 Anna 111 a@x.ge, 2 Karva 222 k@x.ge"], // an old invoice's copy: the newer e-mail stays
  ["2 Karva 222 new@x.ge < 2 Karva 222 old@x.ge", "1 Anna 111 a@x.ge, 2 Karva 222 new@x.ge"], // …unless typed now
  ["2 Anna 111 k@x.ge < 2 Karva 222 k@x.ge", "2 Karva 222 k@x.ge, 1 Anna 111 a@x.ge"], // picked Karva, typed Anna: Anna keeps her e-mail
];
export const rememberResult = (s: string) => {
  const [buyer, base] = s.split(" < ").map(p);
  const saved = SAVED.map(p);
  return text(rememberCustomer(saved, buyer, base ?? saved.find((c) => c.id === buyer.id) ?? p("0  "), () => "new").customers);
};

/** [buyer, codes it may not use] */
export const OTHERS_CASES: ReadonlyArray<readonly [string, string]> = [
  ["9 Other 222", "111 222"],
  ["2 Renamed 222", "111"], // the picked customer itself
  ["9 Karva 222", "111"], // the same customer typed again
];
export const othersResult = (buyer: string) => codesOfOthers(SAVED.map(p), p(buyer)).join(" ");

/** [saved customers, after reading] */
export const UNIQUE_CASES: ReadonlyArray<readonly [string, string]> = [
  ["1 Anna 111, 2 Karva 222", "1 Anna 111, 2 Karva 222"],
  ["2 Karva 222, 2 Other 333", "2 Karva 222, 2:333 Other 333"],
  ["2 Karva 222, 2:333 Anna 111, 2 Other 333", "2 Karva 222, 2:333 Anna 111, 2:333:333 Other 333"], // the new id is taken too
];
export const uniqueResult = (list: string) => text(uniqueIds(list.split(", ").map(p)));
