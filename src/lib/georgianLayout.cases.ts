/**
 * Test cases for georgianLayout: [input, expected output].
 */

export const LATIN_TO_GEORGIAN_CASES: ReadonlyArray<readonly [string, string]> = [
  ["gamarjoba", "გამარჯობა"],
  ["Tbilisi", "თბილისი"],
  ["", ""],
  ["ხუთი ლარი", "ხუთი ლარი"],
  ["Invoice 12/2025, No.5!", "ინვოიცე 12/2025, ნო.5!"],
  ["Rvino", "ღვინო"],
  ["SaCxere", "შაჩხერე"],
  ["ZaRli", "ძაღლი"],
  ["WiWa wveni", "ჭიჭა წვენი"],
  ["Jami, jgufi", "ჟამი, ჯგუფი"],
  ["ABC", "აბჩ"],
  ["привет ö", "привет ö"],
];

export const GEORGIAN_TO_LATIN_CASES: ReadonlyArray<readonly [string, string]> = [
  ["გამარჯობა", "gamarjoba"],
  ["თბილისი", "Tbilisi"],
  ["", ""],
  ["ღვინო", "Rvino"],
  ["შაჩხერე", "SaCxere"],
  ["ძაღლი", "ZaRli"],
  ["ჭიჭა წვენი", "WiWa wveni"],
  ["ჟამი, ჯგუფი", "Jami, jgufi"],
  ["ფასი: 12.50 ლარი", "fasi: 12.50 lari"],
  ["abc 123", "abc 123"],
];
