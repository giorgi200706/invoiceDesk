export const input =
  "w-full rounded border border-gray-300 bg-transparent px-2 py-1.5 text-sm dark:border-gray-600";
export const btn = "rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-40";
export const btn2 = "rounded border border-gray-400 px-3 py-1.5 text-sm hover:bg-gray-100 dark:hover:bg-gray-800";
/** Small text buttons (Edit, Delete, links): at least 24×24 px to tap (WCAG 2.5.8). */
export const tap = "inline-flex min-h-6 min-w-6 items-center justify-center px-1 hover:underline";
/** Moves focus to the page heading: for when the button that had it has gone (a deleted row). */
export const focusHeading = () => document.querySelector<HTMLElement>("main h1")?.focus();
