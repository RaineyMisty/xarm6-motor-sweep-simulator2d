(function (root, factory) {
  const api=factory();
  if (typeof module==='object' && module.exports) module.exports=api;
  else root.BallPhysics=api;
})(globalThis,function () {
  'use strict';
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

  function createBallPhysics(options={}) {
    const radius=options.radius??0.035;
    const minX=options.minX??-0.8;
    const maxX=options.maxX??0.8;
    const magnetRange=options.magnetRange??0.14;
    const attachRange=options.attachRange??0.075;
    const floorBreakDepth=options.floorBreakDepth??0.08;
    if (!(radius>0) || !(minX+2*radius<maxX) ||
        !(attachRange>0 && attachRange<magnetRange) || !(floorBreakDepth>=0))
      throw new RangeError('Invalid ball physics dimensions');

    const state={
      x:options.x??0.3,z:options.z??radius,
      vx:options.vx??0,vz:options.vz??0,
      radius,held:false,magnet:false,peakHeight:0
    };
    function targetPoint(tcp) {
      if (!tcp || !Number.isFinite(tcp[0]) || !Number.isFinite(tcp[2])) return null;
      return {x:clamp(tcp[0],minX+radius,maxX-radius),z:Math.max(radius,tcp[2])};
    }
    function attach(target,velocity) {
      state.held=true;
      state.x=target.x;
      state.z=target.z;
      state.vx=velocity?.x??0;
      state.vz=velocity?.z??0;
    }
    function toggleMagnet(tcp,velocity={x:0,z:0}) {
      if (state.held || state.magnet) {
        if (state.held) {
          state.vx=clamp((velocity.x??0)*1.15,-7,7);
          state.vz=clamp((velocity.z??0)*1.15,-7,7);
        }
        state.held=false;
        state.magnet=false;
        return 'released';
      }
      const target=targetPoint(tcp);
      if (!target || tcp[2]<-floorBreakDepth ||
          Math.hypot(target.x-state.x,target.z-state.z)>magnetRange)
        return 'out-of-range';
      state.magnet=true;
      if (Math.hypot(target.x-state.x,target.z-state.z)<=attachRange)
        attach(target,velocity);
      return state.held ? 'held' : 'attracting';
    }
    function step(dt,tcp,velocity={x:0,z:0}) {
      if (!Number.isFinite(dt) || dt<=0) return state;
      const elapsed=Math.min(dt,0.05);
      const count=Math.max(1,Math.ceil(elapsed/(1/120)));
      const h=elapsed/count;
      const target=targetPoint(tcp);
      for (let i=0;i<count;i++) {
        if (state.held && target && tcp[2]<-floorBreakDepth) {
          state.held=false;
          state.magnet=false;
          state.z=radius;
          state.vx=clamp(velocity.x??0,-7,7);
          state.vz=0;
        }
        if (state.held && target) {
          attach(target,velocity);
          continue;
        }
        if (state.held && !target) {state.held=false;state.magnet=false;}
        if (state.magnet && target) {
          const dx=target.x-state.x,dz=target.z-state.z;
          const distance=Math.hypot(dx,dz);
          if (distance<=attachRange) {
            attach(target,velocity);
            continue;
          }
          if (distance<magnetRange) {
            const proximity=1-distance/magnetRange;
            const acceleration=1400*proximity**4;
            state.vx+=acceleration*dx/distance*h;
            state.vz+=acceleration*dz/distance*h;
          }
        }
        state.vz-=9.81*h;
        state.vx*=Math.exp(-0.12*h);
        state.x+=state.vx*h;
        state.z+=state.vz*h;
        if (state.x<minX+radius) {
          state.x=minX+radius;
          state.vx=Math.abs(state.vx)*0.78;
        } else if (state.x>maxX-radius) {
          state.x=maxX-radius;
          state.vx=-Math.abs(state.vx)*0.78;
        }
        if (state.z<radius) {
          state.z=radius;
          state.vz=state.vz< -0.2 ? -state.vz*0.62 : 0;
          state.vx*=Math.exp(-3*h);
        }
      }
      state.peakHeight=Math.max(state.peakHeight,state.z-radius);
      return state;
    }
    return {state,step,toggleMagnet,magnetRange,minX,maxX};
  }
  return {createBallPhysics};
});
