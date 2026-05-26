// client/src/hooks/useDragDismiss.js
import { useEffect, useRef } from 'react';

// Drag-to-dismiss for bottom sheets.
// Attaches native touch + mouse listeners to a handle element and
// directly manipulates the sheet (and optional backdrop) DOM nodes
// so there are no React re-renders during the drag gesture.
//
// Returns { elementRef, handleRef, backdropRef } — attach each to
// the corresponding DOM element via ref={...}.
//
// threshold: drag distance in px that triggers dismiss (default 150)
export function useDragDismiss({ onClose, threshold = 150 }) {
  const elementRef  = useRef(null);
  const handleRef   = useRef(null);
  const backdropRef = useRef(null);
  const onCloseRef  = useRef(onClose);
  onCloseRef.current = onClose;

  const dragState     = useRef({ startY: 0, dragging: false });
  const lastPositions = useRef([]);

  useEffect(() => {
    const handle  = handleRef.current;
    const element = elementRef.current;
    if (!handle || !element) return;

    // Ghost events from the button tap that opened the sheet arrive within ~350ms.
    // Block the handle (and backdrop) until they've passed.
    handle.style.pointerEvents = 'none';
    if (backdropRef.current) backdropRef.current.style.pointerEvents = 'none';
    const unblockTimer = setTimeout(() => {
      handle.style.pointerEvents = '';
      if (backdropRef.current) backdropRef.current.style.pointerEvents = '';
    }, 400);

    function begin(clientY) {
      // Don't touch transitions yet — wait for confirmed movement in move().
      // This prevents ghost events from interrupting the entry animation.
      dragState.current = { startY: clientY, dragging: true, moved: false };
      lastPositions.current = [{ y: clientY, t: Date.now() }];
    }

    function move(clientY) {
      if (!dragState.current.dragging) return;
      const dy = clientY - dragState.current.startY;
      if (dy <= 0) return;
      if (!dragState.current.moved) {
        // First real downward movement — now safe to freeze transitions
        dragState.current.moved = true;
        element.style.transition = 'none';
        if (backdropRef.current) backdropRef.current.style.transition = 'none';
      }
      lastPositions.current.push({ y: clientY, t: Date.now() });
      if (lastPositions.current.length > 5) lastPositions.current.shift();
      element.style.transform = `translateY(${dy}px)`;
      if (backdropRef.current) {
        backdropRef.current.style.opacity = Math.max(0, 1 - dy / 200);
      }
    }

    function end(clientY) {
      if (!dragState.current.dragging) return;
      dragState.current.dragging = false;

      // No real movement means this was a ghost event — leave the sheet untouched.
      if (!dragState.current.moved) return;

      const dy = clientY - dragState.current.startY;

      // Calculate release velocity (px/ms) from recent tracked positions
      const positions = lastPositions.current;
      let velocity = 0;
      if (positions.length >= 2) {
        const recent = positions[positions.length - 1];
        const older  = positions[Math.max(0, positions.length - 3)];
        const dt = recent.t - older.t;
        if (dt > 0) velocity = (recent.y - older.y) / dt;
      }

      const shouldDismiss = dy > threshold || velocity > 0.5;

      if (shouldDismiss) {
        element.style.transition = 'transform 300ms cubic-bezier(0.4, 0, 1, 1)';
        if (backdropRef.current) backdropRef.current.style.transition = 'opacity 300ms ease';
        element.style.transform = 'translateY(100%)';
        if (backdropRef.current) backdropRef.current.style.opacity = '0';
        setTimeout(() => onCloseRef.current(), 300);
      } else {
        // Smooth snap-back — no overshoot so the sheet never goes above resting position
        element.style.transition = 'transform 400ms cubic-bezier(0.25, 1, 0.5, 1)';
        if (backdropRef.current) backdropRef.current.style.transition = 'opacity 300ms ease';
        element.style.transform = '';
        if (backdropRef.current) backdropRef.current.style.opacity = '';
      }
    }

    // ── Touch ──────────────────────────────────────────────────
    function onTouchStart(e) { begin(e.touches[0].clientY); }
    function onTouchMove(e)  {
      if (!dragState.current.dragging) return;
      const dy = e.touches[0].clientY - dragState.current.startY;
      if (dy <= 0) return;
      e.preventDefault();
      move(e.touches[0].clientY);
    }
    function onTouchEnd(e)   { end(e.changedTouches[0].clientY); }

    // ── Mouse (desktop) ────────────────────────────────────────
    function onMouseDown(e)  { begin(e.clientY); }
    function onMouseMove(e)  { move(e.clientY); }
    function onMouseUp(e)    { end(e.clientY); }

    handle.addEventListener('touchstart', onTouchStart, { passive: true });
    handle.addEventListener('touchmove',  onTouchMove,  { passive: false });
    handle.addEventListener('touchend',   onTouchEnd,   { passive: true });
    handle.addEventListener('mousedown',  onMouseDown);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup',   onMouseUp);

    return () => {
      clearTimeout(unblockTimer);
      handle.removeEventListener('touchstart', onTouchStart);
      handle.removeEventListener('touchmove',  onTouchMove);
      handle.removeEventListener('touchend',   onTouchEnd);
      handle.removeEventListener('mousedown',  onMouseDown);
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup',   onMouseUp);
    };
  }, [threshold]);

  return { elementRef, handleRef, backdropRef };
}
