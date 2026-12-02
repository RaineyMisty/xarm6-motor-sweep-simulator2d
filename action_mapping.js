(function (root, factory) {
  const api=factory();
  if (typeof module==='object' && module.exports) module.exports=api;
  else root.ActionMapping=api;
})(globalThis,function () {
  'use strict';
  function validStep(step,count=20) {
    return Array.isArray(step) && step.length===2 &&
      step.every(level=>Number.isInteger(level)&&level>=0&&level<count);
  }
  function formatStep(step,index) {
    return `${index} 0 0 -> ${step[0]} 0 ${step[1]}`;
  }
  function formatTable(steps) {
    return steps.map(formatStep).join('\n');
  }
  function formatCode(steps) {
    return '[\n'+steps.map(([j3,j2],n)=>
      `  [[${n},0,0],[${j3},0,${j2}]]`).join(',\n')+'\n]';
  }
  function validatePreset(preset,count=20) {
    if (!preset || typeof preset.id!=='string' || typeof preset.name!=='string' ||
        !Array.isArray(preset.steps) || !preset.steps.every(step=>validStep(step,count)))
      throw new Error('Invalid action preset');
    return preset;
  }
  return {validStep,formatStep,formatTable,formatCode,validatePreset};
});
