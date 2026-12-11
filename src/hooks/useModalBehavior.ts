import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

// Gives a dialog the behavior people expect: Esc closes it, focus moves into it, Tab stays
// inside it, the page behind doesn't scroll, and focus returns to the button that opened it.
export function useModalBehavior<T extends HTMLElement>(
  isOpen: boolean,
  onClose: () => void,
  initialFocusRef?: RefObject<HTMLElement | null>,
) {
  const containerRef = useRef<T>(null);

  // Always call the latest onClose, without re-running the effect (and re-grabbing focus) each render
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!isOpen) return;

    const container = containerRef.current;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    // Lock page scroll while the dialog is open
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function getFocusable(): HTMLElement[] {
      if (!container) return [];
      return Array.from(
        container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter(
        (el) => el.offsetParent !== null, // skips anything hidden
      );
    }

    // Start on the requested element, or on the dialog itself. Not on the first field:
    // that would pop up the on-screen keyboard on phones, and a screen reader should
    // hear the dialog's title before its fields.
    (initialFocusRef?.current ?? container)?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented) return; // something inside (like an open dropdown) already handled it

      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;

      const items = getFocusable();
      if (items.length === 0) {
        event.preventDefault();
        container?.focus();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const insideDialog = container?.contains(active) ?? false;

      // Wrap around at either end, and pull focus back in if it ever escapes
      if (event.shiftKey) {
        if (!insideDialog || active === first || active === container) {
          event.preventDefault();
          last.focus();
        }
      } else if (!insideDialog || active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
      // Return focus to whatever opened the dialog, if it still exists
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus();
      }
    };
  }, [isOpen, initialFocusRef]);

  return containerRef;
}
