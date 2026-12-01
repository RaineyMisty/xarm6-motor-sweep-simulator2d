(() => {
  'use strict';
  const model = window.MODEL_DATA;
  if (!model) throw new Error('model_data.js 未加载。请先运行 node build_model_data.js');

  const count = model.levelCount;
  const state = {j2: 10, j3: 10, j5: 15};
  const jointNodes = {};
  function visit(nodes, fn) { for (const n of nodes) { fn(n); visit(n.children, fn); } }
  visit(model.nodes, n => { if (n.joint) jointNodes[n.joint.name] = n; });
  const ranges = Object.fromEntries([2, 3, 5].map(i => [i, jointNodes[`joint${i}`].joint.range]));
  const levelAngle = (joint, level) => {
    const [lo, hi] = ranges[joint];
    // J5 selector counts in the opposite direction to its physical joint angle.
    const physicalLevel = joint === 5 ? count - 1 - level : level;
    return lo + (hi - lo) * physicalLevel / (count - 1);
  };
  const deg = rad => rad * 180 / Math.PI;
  const nice = value => value.toFixed(1);
  const shownLevel = level => count - 1 - level;

  const matrix = document.getElementById('matrix');
  const labels = document.getElementById('colLabels');
  labels.innerHTML = '<span></span>' + Array.from({length:count}, (_, col) => `<span>${col}</span>`).join('');
  const gridButtons = [];
  for (let row = 0; row < count; row++) {
    const line = document.createElement('div');
    line.className = 'matrix-row';
    line.innerHTML = `<span class="row-label">${shownLevel(row)}</span>`;
    for (let col = 0; col < count; col++) {
      const j3 = count - 1 - col;
      const point = row * count + j3 + 1;
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'cell'; button.textContent = point;
      button.title = `点 ${point} · J2 档 ${shownLevel(row)} (${nice(deg(levelAngle(2,row)))}°) · J3 档 ${shownLevel(j3)} (${nice(deg(levelAngle(3,j3)))}°)`;
      button.setAttribute('aria-label', button.title);
      button.addEventListener('click', () => { state.j2 = row; state.j3 = j3; update(); });
      line.append(button);
      gridButtons.push({row, j3, button});
    }
    matrix.append(line);
  }

  const j5List = document.getElementById('j5List');
  const j5Buttons = [];
  for (let level = count - 1; level >= 0; level--) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'j5-cell';
    button.textContent = `${level} · ${nice(deg(levelAngle(5,level)))}°`;
    button.title = `J5 档位 ${level}，目标 ${nice(deg(levelAngle(5,level)))}°`;
    button.setAttribute('aria-label', button.title);
    button.addEventListener('click', () => { state.j5 = level; update(); });
    j5List.append(button);
    j5Buttons.push({level, button});
  }

  // MuJoCo body transform at each joint: parent * body(pos,quat) * joint(axis,q).
  // All arm-joint origins in this model are at their body origins.
  function qmul(a, b) {
    return [a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],
      a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],
      a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],
      a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]];
  }
  function qrot(q, v) {
    const u = [q[1],q[2],q[3]], s = q[0];
    const dot = u[0]*v[0]+u[1]*v[1]+u[2]*v[2];
    const cross = [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const uu = u[0]*u[0]+u[1]*u[1]+u[2]*u[2];
    return [0,1,2].map(i => 2*dot*u[i]+(s*s-uu)*v[i]+2*s*cross[i]);
  }
  const add = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  function compose(parent, pos, quat) {
    return {p:add(parent.p,qrot(parent.q,pos)), q:qmul(parent.q,quat)};
  }
  const pointAt = (pose,p) => add(pose.p,qrot(pose.q,p));
  function axisQuat(axis, angle) {
    const half = angle/2, sin = Math.sin(half);
    return [Math.cos(half),axis[0]*sin,axis[1]*sin,axis[2]*sin];
  }
  function forward() {
    const result = {parts:[], joints:{}, sites:{}, minMovingZ:Infinity};
    function walk(node, parent) {
      let pose = compose(parent,node.pos,node.quat);
      if (node.joint) {
        const name = node.joint.name;
        const level = name === 'joint2' ? state.j2 : name === 'joint3' ? state.j3 : name === 'joint5' ? state.j5 : null;
        const angle = level === null ? 0 : levelAngle(Number(name.slice(-1)),level);
        const origin = pointAt(pose,node.joint.pos);
        if (/^joint[1-6]$/.test(name)) result.joints[name] = origin;
        if (angle !== 0) {
          const r = axisQuat(node.joint.axis,angle);
          const shift = qrot(pose.q,add(node.joint.pos,qrot(r,node.joint.pos.map(v => -v))));
          pose = {p:add(pose.p,shift),q:qmul(pose.q,r)};
        }
      }
      for (const site of node.sites || []) result.sites[site.name] = pointAt(pose,site.pos);
      for (const geom of node.meshes) {
        const geomPose = compose(pose,geom.pos,geom.quat);
        const points = model.clouds[geom.name].map(p => pointAt(geomPose,p));
        if (node.name !== 'link_base') {
          for (const p of points) result.minMovingZ = Math.min(result.minMovingZ,p[2]);
        }
        result.parts.push({name:geom.name, points});
      }
      for (const child of node.children) walk(child,pose);
    }
    for (const node of model.nodes) walk(node,{p:[0,0,0],q:[1,0,0,0]});
    return result;
  }

  const canvas = document.getElementById('view');
  const ctx = canvas.getContext('2d');
  let currentGeometry;
  function hull(points) {
    const sorted = [...points].sort((a,b) => a.x-b.x || a.y-b.y);
    const cross = (a,b,c) => (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    const lower=[], upper=[];
    for (const p of sorted) {while(lower.length>1 && cross(lower.at(-2),lower.at(-1),p)<=0)lower.pop();lower.push(p);}
    for (let i=sorted.length-1;i>=0;i--) {const p=sorted[i];while(upper.length>1 && cross(upper.at(-2),upper.at(-1),p)<=0)upper.pop();upper.push(p);}
    lower.pop();upper.pop();return lower.concat(upper);
  }
  function draw() {
    if (!currentGeometry) return;
    const box = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    const width = Math.max(1,Math.round(box.width*dpr)), height = Math.max(1,Math.round(box.height*dpr));
    if (canvas.width!==width || canvas.height!==height) {canvas.width=width;canvas.height=height;}
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const W=box.width,H=box.height;
    ctx.clearRect(0,0,W,H);
    const scale = Math.min((W-78)/1.78,(H-55)/1.55);
    const originX=W/2, originY=H-42-0.42*scale;
    const project=p=>({x:originX+p[0]*scale,y:originY-p[2]*scale});

    ctx.fillStyle='#f9fcfd';ctx.fillRect(0,0,W,H);
    ctx.font='11px "Segoe UI",sans-serif';ctx.textAlign='left';
    for (let x=-0.8;x<=0.801;x+=0.2) {
      const px=originX+x*scale;ctx.beginPath();ctx.moveTo(px,12);ctx.lineTo(px,H-24);
      ctx.strokeStyle='#e7eff1';ctx.lineWidth=1;ctx.stroke();
      ctx.fillStyle='#82939c';ctx.fillText(`${x.toFixed(1)}`,px+3,H-10);
    }
    for (let z=-0.4;z<=1.001;z+=0.2) {
      const py=originY-z*scale;ctx.beginPath();ctx.moveTo(35,py);ctx.lineTo(W-12,py);
      ctx.strokeStyle='#e7eff1';ctx.lineWidth=1;ctx.stroke();
      ctx.fillStyle='#82939c';ctx.fillText(`${z.toFixed(1)}`,5,py-4);
    }
    const floorY=originY;
    ctx.fillStyle='#e7eded';ctx.fillRect(0,floorY,W,H-floorY);
    ctx.beginPath();ctx.moveTo(0,floorY);ctx.lineTo(W,floorY);
    ctx.strokeStyle='#435d68';ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle='#375363';ctx.fillText('Z = 0',W-48,floorY-7);

    const colors={base:'#8d9ca8',link1:'#90adba',link2:'#6eacc4',link3:'#4f94b2',
      link4:'#647eb3',link5:'#836fae',link6:'#8b6a9f'};
    for (const part of currentGeometry.parts) {
      const outline=hull(part.points.map(project));
      if (outline.length<3) continue;
      ctx.beginPath();ctx.moveTo(outline[0].x,outline[0].y);
      for (let i=1;i<outline.length;i++)ctx.lineTo(outline[i].x,outline[i].y);
      ctx.closePath();
      ctx.fillStyle=colors[part.name] || '#4e8f91';ctx.globalAlpha=.82;ctx.fill();ctx.globalAlpha=1;
      ctx.lineWidth=1.3;ctx.strokeStyle='#294657';ctx.stroke();
    }
    if (currentGeometry.minMovingZ<0) {
      ctx.fillStyle='rgba(203,62,58,.16)';ctx.fillRect(0,floorY,W,H-floorY);
    }

    const j=currentGeometry.joints;
    ctx.setLineDash([5,5]);ctx.lineWidth=1.5;ctx.strokeStyle='#183e52';
    const chain=['joint1','joint2','joint3','joint4','joint5','joint6'];
    ctx.beginPath();chain.forEach((name,i)=>{const p=project(j[name]);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);});
    if (currentGeometry.sites.link_tcp) {const p=project(currentGeometry.sites.link_tcp);ctx.lineTo(p.x,p.y);}
    ctx.stroke();ctx.setLineDash([]);
    for (const name of ['joint2','joint3','joint5']) {
      const p=project(j[name]);ctx.beginPath();ctx.arc(p.x,p.y,5.5,0,Math.PI*2);
      ctx.fillStyle='#fff';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#173f53';ctx.stroke();
      ctx.fillStyle='#173f53';ctx.font='bold 13px "Segoe UI",sans-serif';ctx.fillText(name.toUpperCase(),p.x+9,p.y-8);
    }
    if (currentGeometry.sites.link_tcp) {
      const p=project(currentGeometry.sites.link_tcp);
      ctx.beginPath();ctx.arc(p.x,p.y,5,0,Math.PI*2);ctx.fillStyle='#e15d4c';ctx.fill();
      ctx.fillStyle='#a13b31';ctx.font='bold 12px "Segoe UI",sans-serif';ctx.fillText('TCP',p.x+9,p.y+3);
    }
  }

  function update() {
    for (const {row,j3,button} of gridButtons) {
      const selected=row===state.j2 && j3===state.j3;
      button.classList.toggle('selected',selected);
      button.setAttribute('aria-pressed',String(selected));
    }
    for (const {level,button} of j5Buttons) {
      const selected=level===state.j5;
      button.classList.toggle('selected',selected);
      button.setAttribute('aria-pressed',String(selected));
    }
    currentGeometry=forward();
    const point=state.j2*count+state.j3+1;
    document.getElementById('pointValue').textContent=`${point} / ${state.j5}`;
    document.getElementById('angles').textContent=`J2 ${nice(deg(levelAngle(2,state.j2)))}°  ·  J3 ${nice(deg(levelAngle(3,state.j3)))}°  ·  J5 ${nice(deg(levelAngle(5,state.j5)))}°`;
    document.getElementById('j5Height').textContent=`${nice(currentGeometry.joints.joint5[2]*1000)} mm`;
    document.getElementById('tcpHeight').textContent=`${nice(currentGeometry.sites.link_tcp[2]*1000)} mm`;
    const lowest=currentGeometry.minMovingZ*1000;
    const clearance=document.getElementById('clearance');
    clearance.textContent=`${nice(lowest)} mm`;
    clearance.style.color=lowest<0?'#bd423a':'#224e62';
    draw();
  }
  document.getElementById('reset').addEventListener('click',()=>{state.j2=10;state.j3=10;state.j5=15;update();});
  document.getElementById('copy').addEventListener('click',async()=>{
    const joints={joint1:0,joint2:levelAngle(2,state.j2),joint3:levelAngle(3,state.j3),
      joint4:0,joint5:levelAngle(5,state.j5),joint6:0};
    const text=JSON.stringify({point:state.j2*count+state.j3+1,levels:{J2:shownLevel(state.j2),J3:shownLevel(state.j3),J5:state.j5},radians:joints},null,2);
    try {await navigator.clipboard.writeText(text);document.getElementById('copy').textContent='已复制';}
    catch {window.prompt('复制关节角度：',text);}
    setTimeout(()=>document.getElementById('copy').textContent='复制关节角度',1600);
  });
  new ResizeObserver(draw).observe(canvas);
  update();
})();
