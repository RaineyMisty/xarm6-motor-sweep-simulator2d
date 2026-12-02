(function (root, factory) {
  const api=factory();
  if (typeof module==='object' && module.exports) module.exports=api;
  else root.ActionMapping=api;
})(globalThis,function () {
  'use strict';
  function validStep(step,count=20) {
    return Array.isArray(step) && (step.length===2 || step.length===3) &&
      step.every(level=>Number.isInteger(level)&&level>=0&&level<count);
  }
  function formatStep(step,index,count=20) {
    return `${index} 0 0 -> ${count-1-step[0]} 0 ${count-1-step[1]}`+
      (step.length===3 ? `  | J5 → ${step[2]}` : '');
  }
  function formatTable(steps,count=20) {
    return steps.map((step,index)=>formatStep(step,index,count)).join('\n');
  }
  function formatCode(steps,count=20) {
    return '[\n'+steps.map(([j3,j2,j5],n)=>
      `  [[${n},0,0],[${count-1-j3},0,${count-1-j2}]]${n<steps.length-1?',':''}`+
      (j5===undefined ? '' : ` // J5 → ${j5}`)).join('\n')+'\n]';
  }
  function validatePreset(preset,count=20) {
    if (!preset || typeof preset.id!=='string' || typeof preset.name!=='string' ||
        !Array.isArray(preset.steps) || !preset.steps.every(step=>validStep(step,count)))
      throw new Error('Invalid action preset');
    return preset;
  }
  return {validStep,formatStep,formatTable,formatCode,validatePreset};
});
