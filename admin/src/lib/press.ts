// A press moves the focus before it becomes a click. What the blur changes on the screen then has to
// wait: a message that appears above a button pushes it from under the pointer, and the click is lost.

let pressed = false;
const waiting = new Set<() => void>();

function release(): void {
  if (!pressed) return;
  pressed = false;
  // The click follows the release in the same task.
  setTimeout(() => {
    const due = [...waiting];
    waiting.clear();
    for (const run of due) run();
  });
}

if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", () => (pressed = true), true);
  window.addEventListener("pointerup", release, true);
  window.addEventListener("pointercancel", release, true);
  // The release never arrives outside the window or under a menu of the system.
  for (const type of ["keydown", "contextmenu", "blur"]) {
    window.addEventListener(
      type,
      (event) => {
        if (type !== "blur" || event.target === window) release();
      },
      true,
    );
  }
}

/** Runs `change` now, or once the press that is under way has become its click. */
export function afterPress(change: () => void): void {
  if (pressed) waiting.add(change);
  else change();
}
