// Copy this file for a new experiment. Run: node experiments/experiment.js [J5 level]
const model = require('../data/model_data');
const {createSimulator} = require('../src/simulator');

const sim = createSimulator(model);
const j5 = process.argv[2] === undefined ? 15 : Number(process.argv[2]);
const rows = sim.sweep(j5);

// Example: rank all 400 points by J5 center height while keeping clearance >= 0.
const candidates = rows.filter(row => row.minMovingZ >= 0)
  .sort((a, b) => a.j5Height - b.j5Height);
for (const row of candidates.slice(0, 10)) {
  console.log(`point ${row.point}: J2=${row.displayedLevels.J2}, J3=${row.displayedLevels.J3}, ` +
    `J5=${row.displayedLevels.J5}, J5 z=${(row.j5Height*1000).toFixed(1)} mm, ` +
    `lowest z=${(row.minMovingZ*1000).toFixed(1)} mm`);
}
