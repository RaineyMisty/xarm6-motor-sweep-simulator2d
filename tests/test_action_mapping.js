const assert=require('node:assert/strict');
const mapping=require('../src/action_mapping');
const steps=[[19,0],[18,0],[18,1],[17,1],[17,2]];
assert.equal(mapping.formatTable(steps),
  '0 0 0 -> 0 0 19\n1 0 0 -> 1 0 19\n2 0 0 -> 1 0 18\n3 0 0 -> 2 0 18\n4 0 0 -> 2 0 17');
assert.equal(mapping.validStep([19,0]),true);
assert.equal(mapping.validStep([19,0,10]),true);
assert.equal(mapping.validStep([20,0]),false);
assert.equal(mapping.validStep([19,0,20]),false);
assert.equal(mapping.formatStep([19,0,10],0),'0 0 0 -> 0 0 19  | J5 → 10');
assert.match(mapping.formatCode([[19,0,10],[18,0]]),/\[\[0,0,0\],\[0,0,19\]\], \/\/ J5 → 10/);
const original=mapping.validatePreset(require('../actions/action1'));
mapping.validatePreset(require('../actions/action2'));
assert.equal(original.steps.length,58);
assert.deepEqual(original.steps.slice(0,4),[[19,10],[18,10],[17,10],[16,10]]);
assert.deepEqual(original.steps.at(-1),[0,19]);
assert.equal(new Set(original.steps.map(step=>step.join(','))).size,58);
console.log('Explicit action mapping table OK');
