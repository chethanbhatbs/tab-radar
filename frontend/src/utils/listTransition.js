// Animates a change to the tab list with a view transition scoped to the list
// element, so the header, menus, tooltips and toasts stay live while it runs.
// Tab closes are asynchronous (Chrome removes the tab, then the panel refreshes
// about 150ms later), so the transition waits for the list's next DOM change.
// If none comes, it gives up 400ms after the update settles (1s at most), so
// the list is never held frozen for long.
// Rows and headers name themselves (view-transition-name: match-element in
// index.css); removed ones fade out, the rest slide to their new place.
export function withListTransition(scope, update) {
  if (!scope?.startViewTransition) { update(); return; }
  const transition = scope.startViewTransition(() => new Promise((resolve) => {
    let finished = false;
    let timer = setTimeout(done, 1000);
    const observer = new MutationObserver(done);
    function done() { finished = true; observer.disconnect(); clearTimeout(timer); resolve(); }
    observer.observe(scope, { childList: true, subtree: true });
    Promise.resolve()
      .then(update)
      .catch(console.error)
      .finally(() => { if (!finished) { clearTimeout(timer); timer = setTimeout(done, 400); } });
  }));
  // A second transition on the same list skips the first; that is fine.
  transition.ready.catch(() => {});
}
