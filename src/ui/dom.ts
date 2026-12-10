/**
 * Tiny DOM helpers. All text goes through textContent, never innerHTML,
 * so no data value can ever be interpreted as markup (no XSS surface).
 */

/** Creates an element with optional text (set as textContent) and class. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text?: string,
  className?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

/**
 * Gets an element by id and checks its type at runtime, so no unchecked cast is needed.
 * Throws if the page markup is missing the element or it is the wrong kind.
 */
export function byId<T extends HTMLElement>(id: string, kind: abstract new () => T): T {
  const node = document.getElementById(id);
  if (!(node instanceof kind)) throw new Error(`Missing or wrong element #${id}`);
  return node;
}

/** Rebuilds a table from a caption, headers and rows of cells (strings or ready nodes). */
export function fillTable(
  table: HTMLTableElement,
  caption: string,
  headers: readonly string[],
  rows: readonly (readonly (string | Node)[])[],
): void {
  table.replaceChildren();
  table.append(el('caption', caption, 'sr-only'));
  const head = el('thead');
  const hr = el('tr');
  for (const h of headers) {
    const th = el('th', h);
    th.scope = 'col';
    hr.append(th);
  }
  head.append(hr);
  const body = el('tbody');
  if (rows.length === 0) {
    const tr = el('tr');
    const td = el('td', 'Nothing needs action.');
    td.colSpan = headers.length;
    tr.append(td);
    body.append(tr);
  }
  for (const row of rows) {
    const tr = el('tr');
    for (const cell of row) {
      const td = el('td');
      td.append(typeof cell === 'string' ? document.createTextNode(cell) : cell);
      tr.append(td);
    }
    body.append(tr);
  }
  table.append(head, body);
}
