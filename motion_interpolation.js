(function (root, factory) {
  const api=factory();
  if (typeof module==='object' && module.exports) module.exports=api;
  else root.MotionInterpolation=api;
})(globalThis,function () {
  'use strict';
  function createJointAnimator(onFrame, options = {}) {
    const duration=options.durationMs ?? 180;
    const clock=options.clock ?? (()=>performance.now());
    const requestFrame=options.requestFrame ?? (callback=>requestAnimationFrame(callback));
    const cancelFrame=options.cancelFrame ?? (id=>cancelAnimationFrame(id));
    if (!(duration>0)) throw new RangeError('durationMs must be positive');
    let current=null,from=null,target=null,start=0,frameId=null;

    function interpolate(time) {
      const t=Math.max(0,Math.min(1,(time-start)/duration));
      const eased=t*t*(3-2*t);
      current=Object.fromEntries(Object.keys(target).map(name=>[
        name,from[name]+(target[name]-from[name])*eased
      ]));
      return t<1;
    }
    function tick(time) {
      frameId=null;
      const moving=interpolate(time);
      onFrame({...current});
      if(moving) frameId=requestFrame(tick);
    }
    function setTarget(angles) {
      if(!angles || !Object.keys(angles).length ||
          Object.values(angles).some(value=>!Number.isFinite(value)))
        throw new RangeError('Joint angles must be finite');
      const next={...angles};
      if(current===null) {
        current=next;
        target=next;
        onFrame({...current});
        return;
      }
      const now=clock();
      if(frameId!==null) interpolate(now);
      if(Object.keys(next).every(name=>current[name]===next[name])) {
        if(frameId!==null) cancelFrame(frameId);
        frameId=null;
        current=next;
        target=next;
        onFrame({...current});
        return;
      }
      from={...current};
      target=next;
      start=now;
      if(frameId===null) frameId=requestFrame(tick);
    }
    return {setTarget,getCurrent:()=>current===null?null:{...current}};
  }
  return {createJointAnimator};
});
