const assert=require('node:assert/strict');
const mapping=require('./action_mapping');
const steps=[[19,0],[18,0],[18,1],[17,1],[17,2]];
assert.equal(mapping.formatTable(steps),
  '0 0 0 -> 19 0 0\n1 0 0 -> 18 0 0\n2 0 0 -> 18 0 1\n3 0 0 -> 17 0 1\n4 0 0 -> 17 0 2');
assert.equal(mapping.validStep([19,0]),true);
assert.equal(mapping.validStep([20,0]),false);
const original=mapping.validatePreset(require('./actions/action1'));
const second=mapping.validatePreset(require('./actions/action2'));
assert.equal(original.steps.length,58);
assert.deepEqual(original.steps.slice(0,4),[[19,10],[18,10],[17,10],[16,10]]);
assert.deepEqual(original.steps.at(-1),[0,19]);
assert.equal(new Set(original.steps.map(step=>step.join(','))).size,58);
assert.deepEqual(second.steps,[]);
console.log('Explicit action mapping table OK');
