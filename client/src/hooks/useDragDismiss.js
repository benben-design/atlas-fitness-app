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

  const dragState = useRef({ startY: 0, dragging: false });

  useEffect(() => {
    const handle  = handleRef.current;
    const element = elementRef.current;
    if (!handle || !element) return;

    function begin(clientY) {
      dragState.current = { startY: clientY, dragging: true };
      element.style.transition = 'none';
      if (backdropRef.current) backdropRef.current.style.transition = 'none';
    }

    function move(clientY) {
      if (!dragState.current.dragging) return;
      const dy = clientY - dragState.current.startY;
      if (dy <= 0) return;
      element.style.transform = `translateY(${dy}px)`;
      if (backdropRef.current) {
        backdropRef.current.style.opacity = Math.max(0, 1 - dy / 200);
      }
    }

    function end(clientY) {
      if (!dragState.current.dragging) return;
      dragState.current.dragging = false;
      const dy = clientY - dragState.current.startY;
      element.style.transition = '';
      if (backdropRef.current) backdropRef.current.style.transition = '';
      if (dy > threshold) {
        element.style.transform = 'translateY(100%)';
        if (backdropRef.current) backdropRef.current.style.opacity = '0';
        setTimeout(() => onCloseRef.current(), 300);
      } else {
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
