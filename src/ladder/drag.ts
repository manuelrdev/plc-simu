import type { PointerEvent } from 'react';
import { useStore, type Drag } from '../store';
import type { Slot } from './edit';

const THRESHOLD = 5;

/** Pointer drag shared by the palette and placed instructions. A press without movement counts as a click. */
export function startDrag(event: PointerEvent, drag: Drag, onClick: () => void): void {
  if (event.button !== 0) return;
  const { clientX, clientY } = event;
  const { setDrag, insert, move } = useStore.getState();
  const root = document.documentElement.style;
  let dragging = false;

  const onMove = (e: globalThis.PointerEvent) => {
    if (!dragging && Math.hypot(e.clientX - clientX, e.clientY - clientY) > THRESHOLD) {
      dragging = true;
      setDrag(drag);
    }
    root.setProperty('--drag-x', `${e.clientX}px`);
    root.setProperty('--drag-y', `${e.clientY}px`);
  };
  const finish = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', finish);
    setDrag(null);
  };
  const onUp = (e: globalThis.PointerEvent) => {
    finish();
    if (!dragging) return onClick();
    const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<SVGElement>('[data-slot]');
    if (!target) return;
    const slot = JSON.parse(target.dataset.slot!) as Slot;
    if ('nodeId' in drag) move(drag.nodeId, slot);
    else insert(drag.op, slot);
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', finish);
}
