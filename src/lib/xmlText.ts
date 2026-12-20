// Own tiny module so backup.ts can use it without pulling the xlsx writer into the main bundle.
/** What XML can hold: drops control characters, U+FFFE/U+FFFF and lone surrogates. The writer saves this, so the reader (and backup.ts) compare with it. */
export const xmlText = (s: string) =>
  s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, "");
