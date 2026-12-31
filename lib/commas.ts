/** Puts Indian commas in a number as it is typed: 100000 becomes 1,00,000. Anything that is not part of a number is dropped. */
export function commas(text: string): string {
  const [whole, ...rest] = text.replace(/[^\d.]/g, '').split('.');
  const grouped = whole.length > 3 ? whole.slice(0, -3).replace(/\B(?=(\d\d)+$)/g, ',') + ',' + whole.slice(-3) : whole;
  return rest.length ? `${grouped}.${rest.join('')}` : grouped;
}
/** Where the cursor belongs once the commas have moved: with the same digits after it as before. */
export function caretAfter(before: string, caret: number, after: string): number {
  let left = before.slice(caret).replace(/[^\d.]/g, '').length, at = after.length;
  while (at > 0 && left > 0) if (after[--at] !== ',') left--;
  return after[at - 1] === ',' ? at - 1 : at;
}
