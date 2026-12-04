const assert=require('node:assert/strict');
const {createBallPhysics}=require('../src/ball_physics');

const floor=createBallPhysics({x:0,z:0.04,vz:-2});
floor.step(0.02,null);
assert.ok(floor.state.z>=floor.state.radius);
assert.ok(floor.state.vz>0);

const wall=createBallPhysics({x:0.94,z:0.2,vx:2});
wall.step(0.05,null);
assert.ok(wall.state.x<=wall.maxX-wall.state.radius);
assert.ok(wall.state.vx<0);

const wide=createBallPhysics({x:0.95,z:0.4,vx:2});
wide.setBounds(-1.2,1.2);
wide.step(0.05,null);
assert.ok(wide.state.x>1);
assert.ok(wide.state.x<=wide.maxX-wide.state.radius);

const corner=createBallPhysics({x:0.965});
assert.equal(corner.groundHeight(-0.9),0);
assert.equal(corner.groundHeight(0.9),0);
assert.ok(corner.groundHeight(-0.965)>0);
assert.equal(corner.groundHeight(-0.965),corner.groundHeight(0.965));
corner.state.z=corner.groundHeight(corner.state.x)+corner.state.radius;
for(let i=0;i<60;i++) corner.step(1/60,null);
assert.ok(corner.state.x<0.9);
assert.ok(corner.state.z>=corner.groundHeight(corner.state.x)+corner.state.radius-1e-9);

const left=createBallPhysics({x:-0.965});
left.state.z=left.groundHeight(left.state.x)+left.state.radius;
for(let i=0;i<60;i++) left.step(1/60,null);
assert.ok(left.state.x> -0.9);
assert.ok(left.state.x< -0.65);

const sky=createBallPhysics({x:0,z:1.5,vz:5});
sky.step(0.05,null);
assert.ok(sky.state.z>1.5);

const tcp=[0,0,0.035];
const near=createBallPhysics({x:0.09});
const far=createBallPhysics({x:0.13});
assert.equal(near.toggleMagnet(tcp),'attracting');
assert.equal(far.toggleMagnet(tcp),'attracting');
for(let i=0;i<30;i++) {
  near.step(1/60,tcp);
  far.step(1/60,tcp);
}
assert.equal(near.state.held,true);
assert.equal(far.state.held,false);
assert.ok(far.state.x>0.12);
assert.equal(createBallPhysics({x:0.15}).toggleMagnet(tcp),'out-of-range');

const thrown=createBallPhysics({x:0.4});
assert.equal(thrown.toggleMagnet([0.4,0,0.035]),'held');
thrown.step(0.02,[0.4,0,0.3],{x:0,z:3});
assert.equal(thrown.state.z,0.3);
assert.equal(thrown.state.peakHeight,0);
assert.equal(thrown.toggleMagnet([0.4,0,0.3],{x:0,z:3}),'released');
assert.ok(thrown.state.vz>3);
thrown.step(0.05,null);
assert.ok(thrown.state.z>0.3);

function releaseSpeed(gripperSpeed) {
  const ball=createBallPhysics({x:0});
  ball.toggleMagnet([0,0,0.035]);
  ball.toggleMagnet([0,0,0.035],{x:0,z:gripperSpeed});
  return ball.state.vz;
}
assert.ok(releaseSpeed(5)<releaseSpeed(8));
assert.ok(releaseSpeed(8)<releaseSpeed(20));
assert.ok(releaseSpeed(20)>7);
assert.ok(releaseSpeed(20)<11);

const pressed=createBallPhysics({x:0});
assert.equal(pressed.toggleMagnet(tcp),'held');
pressed.step(0.02,[0,0,-0.06]);
assert.equal(pressed.state.held,true);
pressed.step(0.02,[0,0,-0.1]);
assert.equal(pressed.state.held,false);
assert.equal(pressed.state.magnet,false);
assert.equal(pressed.state.z,pressed.state.radius);

assert.equal(createBallPhysics().toggleMagnet([-0.4,0,0.035]),'out-of-range');
console.log('Ball floor, wall, magnet, and throw physics OK');
