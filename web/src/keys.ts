/** The keyboard belongs to the picture, unless somebody types, reads or goes from button to button with it. */

/** Whether a key is meant for the picture. A button with the focus keeps only the keys that press it. */
export function meant(e: KeyboardEvent, canvas: HTMLElement): boolean {
  if (e.metaKey || e.altKey || e.ctrlKey) return false;
  const at = e.target as HTMLElement;
  if (at === canvas || at === document.body) return true;
  return at.matches('button') && !at.closest('dialog') && e.code !== 'Space' && e.code !== 'Enter';
}

/** A button that was clicked would keep the focus, and the next jump would press it once more. */
export function giveBack(): void {
  window.addEventListener('click', (e) => {
    const has = document.activeElement;
    // detail = 0: it was pressed with a key
    if (e.detail && has instanceof HTMLElement && has !== document.body && !has.matches('#q, dialog *')) has.blur();
  });
}
