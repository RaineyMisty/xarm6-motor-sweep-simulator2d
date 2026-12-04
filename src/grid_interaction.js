(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GridInteraction = api;
})(globalThis, function () {
  'use strict';

  function attachDragSelection(matrix, onSelect, elementAtPoint = (x, y) => document.elementFromPoint(x, y)) {
    let activePointer = null;
    let lastCell = null;

    function cellAt(event) {
      const cell = elementAtPoint(event.clientX, event.clientY)?.closest?.('.cell');
      return cell && matrix.contains(cell) ? cell : null;
    }
    function selectAt(event) {
      const cell = cellAt(event);
      if (!cell || cell === lastCell) return;
      lastCell = cell;
      onSelect(Number(cell.dataset.j2), Number(cell.dataset.j3));
    }
    function finish(event) {
      if (event.pointerId !== activePointer) return;
      activePointer = null;
      lastCell = null;
      if (matrix.hasPointerCapture?.(event.pointerId))
        matrix.releasePointerCapture(event.pointerId);
    }
    function down(event) {
      if (activePointer !== null || !['mouse','touch','pen'].includes(event.pointerType) ||
          event.button !== 0 || (event.pointerType !== 'mouse' && event.isPrimary === false) ||
          !cellAt(event)) return;
      if (event.pointerType !== 'mouse') event.preventDefault();
      activePointer = event.pointerId;
      matrix.setPointerCapture(event.pointerId);
      selectAt(event);
    }
    function move(event) {
      if (event.pointerId !== activePointer) return;
      if (event.pointerType === 'mouse' && !(event.buttons & 1)) { finish(event); return; }
      selectAt(event);
    }
    function up(event) {
      if (event.pointerId !== activePointer) return;
      selectAt(event);
      finish(event);
    }
    function lost(event) {
      if (event.pointerId === activePointer) {
        activePointer = null;
        lastCell = null;
      }
    }

    matrix.addEventListener('pointerdown', down);
    matrix.addEventListener('pointermove', move);
    matrix.addEventListener('pointerup', up);
    matrix.addEventListener('pointercancel', finish);
    matrix.addEventListener('lostpointercapture', lost);
    return () => {
      matrix.removeEventListener('pointerdown', down);
      matrix.removeEventListener('pointermove', move);
      matrix.removeEventListener('pointerup', up);
      matrix.removeEventListener('pointercancel', finish);
      matrix.removeEventListener('lostpointercapture', lost);
    };
  }
  return {attachDragSelection};
});
