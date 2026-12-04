const assert = require('node:assert/strict');
const {attachDragSelection} = require('../src/grid_interaction');

const cells = [0, 1].map(j3 => ({
  dataset: {j2:'4', j3:String(j3)},
  closest(selector) { return selector === '.cell' ? this : null; }
}));
const handlers = new Map();
let captured = null;
const matrix = {
  contains: cell => cells.includes(cell),
  addEventListener: (name, fn) => handlers.set(name, fn),
  removeEventListener: name => handlers.delete(name),
  setPointerCapture: id => { captured = id; },
  hasPointerCapture: id => captured === id,
  releasePointerCapture: id => { if (captured === id) captured = null; }
};
const selected = [];
attachDragSelection(matrix, (j2,j3) => selected.push([j2,j3]),
  x => cells[x] || null);
const fire = (name,x,button=0,buttons=1,pointerType='mouse',pointerId=7) => {
  let prevented=false;
  handlers.get(name)({pointerId,pointerType,button,buttons,clientX:x,clientY:0,
    isPrimary:true,preventDefault:()=>{prevented=true;}});
  return prevented;
};

fire('pointerdown',0,2,2);
assert.deepEqual(selected,[]);
fire('pointerdown',0);
assert.deepEqual(selected,[[4,0]]);
assert.equal(captured,7);
fire('pointermove',1);
fire('pointermove',1);
fire('pointermove',9);
assert.deepEqual(selected,[[4,0],[4,1]]);
fire('pointerup',9,0,0);
assert.equal(captured,null);
fire('pointermove',0);
assert.deepEqual(selected,[[4,0],[4,1]]);
fire('pointerdown',0);
fire('pointermove',1,0,0);
assert.equal(captured,null);
assert.deepEqual(selected,[[4,0],[4,1],[4,0]]);
assert.equal(fire('pointerdown',0,0,1,'touch',8),true);
assert.equal(captured,8);
fire('pointermove',1,0,0,'touch',8);
fire('pointerup',1,0,0,'touch',8);
assert.equal(captured,null);
assert.deepEqual(selected,[[4,0],[4,1],[4,0],[4,0],[4,1]]);
console.log('Grid drag selection OK');
