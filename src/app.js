(() => {
  'use strict';
  const model = window.MODEL_DATA;
  if (!model) throw new Error('data/model_data.js could not be loaded. Run node scripts/build_model_data.js.');

  const simulator = window.XArmSimulator.createSimulator(model);
  const count = simulator.count;
  const state = {j2: null, j3: null, j5: null, dragPose:null};
  const {shownLevel} = simulator;
  const mobilePortraitQuery=window.matchMedia('(max-width:700px) and (orientation:portrait)');

  const matrix = document.getElementById('matrix');
  let pendingGridFrame=null,pendingGridDuration=140,lastDragSample=null;
  function clearPendingGridFrame() {
    if (pendingGridFrame!==null) cancelAnimationFrame(pendingGridFrame);
    pendingGridFrame=null;
  }
  function selectGridPose(j2, j3, event) {
    if (playing) stopPlayback();
    clearPendingGridFrame();
    lastDragSample=event?.type==='pointerdown' ?
      {pointerId:event.pointerId,time:event.timeStamp,j2,j3} : null;
    if (state.j2 === j2 && state.j3 === j3 && state.dragPose===null) return;
    state.dragPose=null;
    state.j2 = j2;
    state.j3 = j3;
    update();
  }
  function dragGridPose(event) {
    const first=gridButtons[0].button.getBoundingClientRect();
    const last=gridButtons.at(-1).button.getBoundingClientRect();
    const pose=window.GridInteraction.pointerToLevels(
      event.clientX,event.clientY,first,last,count);
    let duration=event.type==='pointerup' ? pendingGridDuration : 140;
    if (lastDragSample && lastDragSample.pointerId===event.pointerId) {
      const elapsed=event.timeStamp-lastDragSample.time;
      if (elapsed>0 && elapsed<160) {
        const distance=Math.hypot(pose.j2-lastDragSample.j2,pose.j3-lastDragSample.j3);
        if (distance>0.01)
          duration=Math.max(28,140/(1+distance*1000/elapsed/35));
      }
    }
    lastDragSample=event.type==='pointerup' ? null :
      {pointerId:event.pointerId,time:event.timeStamp,...pose};
    if (playing) stopPlayback();
    state.dragPose=pose;
    state.j2=Math.round(pose.j2);
    state.j3=Math.round(pose.j3);
    pendingGridDuration=duration;
    if (event.type==='pointerup') {
      clearPendingGridFrame();
      update(duration);
    } else if (pendingGridFrame===null) {
      pendingGridFrame=requestAnimationFrame(()=>{
        pendingGridFrame=null;
        update(pendingGridDuration);
      });
    }
  }
  const labels = document.getElementById('colLabels');
  labels.innerHTML = '<span></span>' + Array.from({length:count}, (_, col) => `<span>${col}</span>`).join('');
  const gridButtons = [];
  for (let row = 0; row < count; row++) {
    const line = document.createElement('div');
    line.className = 'matrix-row';
    line.innerHTML = `<span class="row-label">${shownLevel(row)}</span>`;
    for (let col = 0; col < count; col++) {
      const j3 = count - 1 - col;
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'cell';
      button.dataset.j2 = String(row);
      button.dataset.j3 = String(j3);
      button.title = `J3 ${shownLevel(j3)} · J2 ${shownLevel(row)}`;
      button.setAttribute('aria-label', button.title);
      button.addEventListener('click', event=>{
        if (event.detail===0) selectGridPose(row,j3);
      });
      line.append(button);
      gridButtons.push({row, j3, button});
    }
    matrix.append(line);
  }
  window.GridInteraction.attachDragSelection(
    matrix,selectGridPose,undefined,dragGridPose,setGridMagnet);

  const j5List = document.getElementById('j5List');
  const j5Buttons = [];
  for (let level = count - 1; level >= 0; level--) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'j5-cell';
    button.textContent = String(level);
    button.title = `J5 ${level}`;
    button.setAttribute('aria-label', button.title);
    button.addEventListener('click', () => { if (playing) stopPlayback(); state.j5 = level; update(); });
    j5List.append(button);
    j5Buttons.push({level, button});
  }

  const canvas = document.getElementById('view');
  const ctx = canvas.getContext('2d');
  const homeJ5Level=Array.from({length:count},(_,level)=>level)
    .reduce((best,level)=>Math.abs(simulator.levelAngle(5,level))<
      Math.abs(simulator.levelAngle(5,best)) ? level : best,0);
  window.J5Wheel.attachWheelSelection([canvas,matrix,j5List],{
    count,
    homeLevel:homeJ5Level,
    getLevel:()=>state.j5,
    setLevel:level=>{if (playing) playbackWaitsForJ5=false;state.j5=level;update();}
  });
  let currentGeometry;
  const ball=window.BallPhysics.createBallPhysics();
  const throwVelocity=window.ThrowVelocity.createThrowVelocitySampler();
  const heightRecord=window.HeightRecord.createHeightRecord();
  const ballHeight=document.getElementById('ballHeight');
  const ballPeak=document.getElementById('ballPeak');
  const ballStatus=document.getElementById('ballStatus');
  const ballRecord=document.getElementById('ballRecord');
  let gripperVelocity={x:0,z:0};
  function setGridMagnet(pressed) {
    const wasHeld=ball.state.held;
    const velocity=pressed ? gripperVelocity : throwVelocity.velocity(performance.now());
    const result=ball.setMagnet(pressed,currentGeometry?.sites.link_tcp,velocity);
    if (!pressed) throwVelocity.reset();
    else if (!wasHeld && ball.state.held) {
      throwVelocity.reset();
      throwVelocity.push(performance.now(),ball.state.x,ball.state.z);
    }
    ballStatus.textContent=pressed ?
      (result==='held' ? 'HELD · RELEASE GRID TO THROW' : 'MAGNET ON · MOVE TCP NEAR BALL') :
      'HOLD GRID · MAGNET';
    draw();
  }
  for (const area of [canvas,matrix,j5List])
    area.addEventListener('contextmenu',event=>event.preventDefault());
  const trajectory=window.Trajectory.createTrajectory();
  const trajectoryToggle=document.getElementById('trajectoryToggle');
  document.getElementById('trajectoryClear').addEventListener('click',()=>{
    trajectory.clear(currentGeometry?.sites.link_tcp);
    draw();
  });
  trajectoryToggle.addEventListener('click',()=>{
    if (trajectory.enabled) trajectory.disable();
    else trajectory.enable(currentGeometry?.sites.link_tcp);
    trajectoryToggle.textContent=trajectory.enabled ? 'Hide trajectory' : 'Show trajectory';
    trajectoryToggle.setAttribute('aria-pressed',String(trajectory.enabled));
    draw();
  });
  const gridAnalysis=window.GridAnalysis.createGridAnalysis(
    simulator,window.SelfCollision,window.COLLISION_DATA);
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
    const scale = Math.max(1,Math.min(mobilePortraitQuery.matches ? W/2.12 : (W-78)/1.78,(H-55)/1.55));
    const originX=W/2, originY=H-42-0.42*scale;
    ball.setBounds(-originX/scale,(W-originX)/scale);
    const project=p=>({x:originX+p[0]*scale,y:originY-p[2]*scale});
    const surfaceY=px=>originY-ball.groundHeight((px-originX)/scale)*scale;

    ctx.fillStyle='#f4f2ec';ctx.fillRect(0,0,W,H);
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
    ctx.beginPath();ctx.moveTo(0,H);ctx.lineTo(0,surfaceY(0));
    for (let px=1;px<W;px++) ctx.lineTo(px,surfaceY(px));
    ctx.lineTo(W,surfaceY(W));ctx.lineTo(W,H);ctx.closePath();
    ctx.fillStyle='#e7eded';ctx.fill();
    ctx.beginPath();ctx.moveTo(0,surfaceY(0));
    for (let px=1;px<W;px++) ctx.lineTo(px,surfaceY(px));
    ctx.lineTo(W,surfaceY(W));
    ctx.strokeStyle='#435d68';ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle='#375363';ctx.fillText('Z = 0',project([0.48,0,0]).x,floorY-7);
    for (const px of [0.5,W-0.5]) {
      ctx.beginPath();ctx.moveTo(px,0);ctx.lineTo(px,surfaceY(px));
      ctx.strokeStyle='#aab5b1';ctx.lineWidth=2;ctx.stroke();
    }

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
    if (trajectory.enabled) {
      ctx.fillStyle='#c23832';
      for (const segment of trajectory.segments) {
        for (const [x,z] of segment) {
          const p=project([x,0,z]);
          ctx.beginPath();ctx.arc(p.x,p.y,3.5,0,Math.PI*2);ctx.fill();
        }
      }
    }
    const sphere=ball.state;
    const center=project([sphere.x,0,sphere.z]);
    const radius=Math.max(5,sphere.radius*scale);
    if (sphere.magnet && !sphere.held && currentGeometry.sites.link_tcp &&
        Math.hypot(sphere.x-currentGeometry.sites.link_tcp[0],
          sphere.z-Math.max(sphere.radius,currentGeometry.sites.link_tcp[2]))<ball.magnetRange) {
      const tcp=currentGeometry.sites.link_tcp;
      const target=project([tcp[0],0,Math.max(sphere.radius,tcp[2])]);
      ctx.beginPath();ctx.moveTo(center.x,center.y);ctx.lineTo(target.x,target.y);
      ctx.setLineDash([3,4]);ctx.strokeStyle='rgba(178,127,27,.7)';
      ctx.lineWidth=1.5;ctx.stroke();ctx.setLineDash([]);
    }
    ctx.beginPath();ctx.ellipse(center.x,surfaceY(center.x)+5,radius*1.15,3,0,0,Math.PI*2);
    ctx.fillStyle='rgba(90,75,39,.16)';ctx.fill();
    const shine=ctx.createRadialGradient(
      center.x-radius*.35,center.y-radius*.4,1,center.x,center.y,radius);
    shine.addColorStop(0,'#fff7bd');
    shine.addColorStop(.55,'#f4cd53');
    shine.addColorStop(1,'#d99b13');
    ctx.beginPath();ctx.arc(center.x,center.y,radius,0,Math.PI*2);
    ctx.fillStyle=shine;ctx.fill();
    ctx.lineWidth=1.5;ctx.strokeStyle='#a97713';ctx.stroke();
  }

  const animator=window.MotionInterpolation.createJointAnimator(angles=>{
    currentGeometry=simulator.poseRadians(angles);
    trajectory.record(currentGeometry.sites.link_tcp);
    draw();
  },{durationMs:180});

  function update(motionDuration) {
    const steps=presets.get(select.value)?.steps||[];
    const order=new Map();
    steps.forEach(([j3,j2],index)=>{
      const key=`${j3},${j2}`;
      if (!order.has(key)) order.set(key,[]);
      order.get(key).push(index);
    });
    const metrics=gridAnalysis.forJ5(state.j5);
    for (const {row,j3,button} of gridButtons) {
      const selected=row===state.j2 && j3===state.j3;
      const sequence=order.get(`${j3},${row}`);
      const j5Changes=sequence?.filter(index=>steps[index].length===3) || [];
      const {lowest,contacts}=metrics[row*count+j3];
      const ground=lowest<=0;
      button.classList.toggle('selected',selected);
      button.classList.toggle('in-memory',Boolean(sequence));
      button.classList.toggle('j5-change',j5Changes.length>0);
      button.classList.toggle('ground',ground);
      button.classList.toggle('self-contact',contacts.length>0);
      button.textContent=sequence ? String(sequence[0]) : '';
      button.title=`J3 ${shownLevel(j3)} · J2 ${shownLevel(row)} · lowest Z ${(lowest*1000).toFixed(1)} mm`+
        (sequence ? ` · action steps ${sequence.join(', ')}` : '')+
        (j5Changes.length ? ` · J5 changes ${j5Changes.map(index=>`${index}→${steps[index][2]}`).join(', ')}` : '')+
        (contacts.length ? ` · self-collision warning: ${contacts.map(pair=>pair.join(' / ')).join(', ')}` : '');
      button.setAttribute('aria-label',button.title);
      button.setAttribute('aria-pressed',String(selected));
    }
    for (const {level,button} of j5Buttons) {
      const selected=level===state.j5;
      button.classList.toggle('selected',selected);
      button.setAttribute('aria-pressed',String(selected));
    }
    function angleAtLevel(joint,level) {
      if (level===null) return 0;
      const lower=Math.floor(level),upper=Math.min(count-1,lower+1);
      const start=simulator.levelAngle(joint,lower);
      return start+(simulator.levelAngle(joint,upper)-start)*(level-lower);
    }
    animator.setTarget({
      joint2:angleAtLevel(2,state.dragPose?.j2??state.j2),
      joint3:angleAtLevel(3,state.dragPose?.j3??state.j3),
      joint5:state.j5===null ? 0 : simulator.levelAngle(5,state.j5)
    },motionDuration);
  }
  const select=document.getElementById('presetSelect');
  const preview=document.getElementById('mappingPreview');
  const pageLabel=document.getElementById('mappingPage');
  const mappingPanel=document.querySelector('.mapping-panel');
  const mobileMappingToggle=document.getElementById('mobileMappingToggle');
  const mobileMappingClose=document.getElementById('mobileMappingClose');
  function setMobileMappingOpen(open) {
    mappingPanel.classList.toggle('mapping-open',open);
    mobileMappingToggle.setAttribute('aria-expanded',String(open));
    if (open) {renderMapping();mobileMappingClose.focus();}
    else if (mobilePortraitQuery.matches) mobileMappingToggle.focus();
  }
  mobileMappingToggle.addEventListener('click',()=>setMobileMappingOpen(true));
  mobileMappingClose.addEventListener('click',()=>setMobileMappingOpen(false));
  document.getElementById('mobileMappingScrim').addEventListener('click',()=>setMobileMappingOpen(false));
  document.addEventListener('keydown',event=>{
    if (event.key==='Escape' && mappingPanel.classList.contains('mapping-open'))
      setMobileMappingOpen(false);
  });
  mobilePortraitQuery.addEventListener('change',event=>{
      if (!event.matches && mappingPanel.classList.contains('mapping-open'))
        setMobileMappingOpen(false);
    });
  const mappingRowHeight=28;
  const playbackToggle=document.getElementById('playbackToggle');
  const playbackStatus=document.getElementById('playbackStatus');
  const playbackDurations={slow:360,normal:180,fast:90};
  const speedButtons=[...document.querySelectorAll('[data-playback-speed]')];
  const presets=new Map();
  for (const raw of window.ACTION_PRESETS||[]) {
    const preset=window.ActionMapping.validatePreset(raw,count);
    if (presets.has(preset.id)) throw new Error(`Duplicate action preset: ${preset.id}`);
    presets.set(preset.id,preset);
    const option=document.createElement('option');
    option.value=preset.id;
    option.textContent=preset.name;
    select.append(option);
  }
  if (!presets.size) throw new Error('No action presets loaded');
  if (presets.has('action2')) select.value='action2';
  let mapping=[], playing=false, playbackFrame=null, activeStep=-1,
    playbackWaitsForJ5=false, playbackSpeed='normal';
  for (const button of speedButtons) button.addEventListener('click',()=>{
    const speed=button.dataset.playbackSpeed;
    if (!(speed in playbackDurations)) return;
    playbackSpeed=speed;
    for (const item of speedButtons)
      item.setAttribute('aria-pressed',String(item.dataset.playbackSpeed===speed));
    if (playing) animator.retime(
      playbackWaitsForJ5 ? ['joint2','joint3','joint5'] : ['joint2','joint3'],
      playbackDurations[speed]);
  });
  function stopPlayback(completed=false) {
    if (playbackFrame!==null) cancelAnimationFrame(playbackFrame);
    playbackFrame=null;
    playing=false;
    playbackWaitsForJ5=false;
    playbackToggle.textContent='Play action';
    playbackToggle.setAttribute('aria-pressed','false');
    playbackStatus.textContent=completed ? `Complete ${mapping.length} / ${mapping.length}` : 'Stopped';
    if (!completed) activeStep=-1;
    renderMapping();
  }
  function playNextStep() {
    if (!playing) return;
    if (activeStep+1>=mapping.length) {stopPlayback(true);return;}
    clearPendingGridFrame();
    state.dragPose=null;
    activeStep++;
    const [j3,j2,j5]=mapping[activeStep];
    state.j3=j3;
    state.j2=j2;
    if (j5!==undefined) state.j5=j5;
    playbackWaitsForJ5=j5!==undefined;
    update(playbackDurations[playbackSpeed]);
    const target={
      joint2:simulator.levelAngle(2,j2),
      joint3:simulator.levelAngle(3,j3),
      joint5:state.j5===null ? 0 : simulator.levelAngle(5,state.j5)
    };
    renderMapping();
    playbackStatus.textContent=`${activeStep+1} / ${mapping.length}`;
    function waitForPose() {
      if (!playing) return;
      const current=animator.getCurrent();
      if (current?.joint2===target.joint2 && current?.joint3===target.joint3 &&
          (!playbackWaitsForJ5 || current?.joint5===target.joint5)) playNextStep();
      else playbackFrame=requestAnimationFrame(waitForPose);
    }
    playbackFrame=requestAnimationFrame(waitForPose);
  }
  playbackToggle.addEventListener('click',()=>{
    if (playing) {stopPlayback();return;}
    if (!mapping.length) return;
    playing=true;
    activeStep=-1;
    playbackToggle.textContent='Stop action';
    playbackToggle.setAttribute('aria-pressed','true');
    playNextStep();
  });
  function updateVisibleRange() {
    if (!mapping.length) {pageLabel.textContent='0 STEPS';return;}
    const first=Math.min(mapping.length-1,Math.floor(preview.scrollTop/mappingRowHeight));
    const visibleRows=Math.max(1,Math.ceil((preview.clientHeight-46)/mappingRowHeight));
    const last=Math.min(mapping.length-1,first+visibleRows-1);
    pageLabel.textContent=`STEPS ${String(first).padStart(2,'0')}–${String(last).padStart(2,'0')} / ${mapping.length}`;
  }
  function renderMapping() {
    if (!mapping.length) {
      preview.textContent='No steps in this action';
      pageLabel.textContent='0 STEPS';
      return;
    }
    const previousScroll=preview.scrollTop;
    preview.replaceChildren();
    const heading=document.createElement('div');
    heading.className='mapping-head';
    heading.innerHTML='<span class="mapping-title"><strong>SOURCE</strong><small>N · 0 · 0</small></span><span></span><span class="mapping-title"><strong>DEST<span class="mapping-long">INATION</span></strong><small>J3 · 0 · J2</small></span><span class="mapping-j5-title">J5</span>';
    preview.append(heading);
    function triplet(values) {
      const group=document.createElement('span');
      group.className='mapping-triplet';
      for (const value of values) {
        const cell=document.createElement('span');
        cell.className='mapping-value';
        cell.textContent=String(value);
        group.append(cell);
      }
      return group;
    }
    for (let index=0;index<mapping.length;index++) {
      const step=mapping[index];
      const line=document.createElement('button');
      line.type='button';
      line.className='mapping-row';
      line.classList.toggle('playing',index===activeStep);
      line.title=window.ActionMapping.formatStep(step,index);
      line.setAttribute('aria-label',line.title);
      const from=triplet([index,0,0]);
      const arrow=document.createElement('span');
      arrow.className='mapping-arrow';
      arrow.setAttribute('aria-hidden','true');
      const to=triplet([shownLevel(step[0]),0,shownLevel(step[1])]);
      const j5=document.createElement('span');
      j5.className='mapping-j5';
      j5.classList.toggle('changed',step.length===3);
      j5.textContent=step.length===3 ? String(step[2]) : '';
      line.append(from,arrow,to,j5);
      line.addEventListener('click',()=>{
        if (playing) stopPlayback();
        clearPendingGridFrame();
        state.dragPose=null;
        state.j3=step[0];
        state.j2=step[1];
        for (let cursor=index;cursor>=0;cursor--) {
          if (mapping[cursor].length===3) {state.j5=mapping[cursor][2];break;}
        }
        update();
      });
      preview.append(line);
    }
    preview.scrollTop=previousScroll;
    if (playing && activeStep>=0) {
      const rowTop=36+activeStep*mappingRowHeight;
      if (rowTop<preview.scrollTop+36) preview.scrollTop=Math.max(0,rowTop-36);
      else if (rowTop+mappingRowHeight>preview.scrollTop+preview.clientHeight-8)
        preview.scrollTop=rowTop+mappingRowHeight-preview.clientHeight+8;
    }
    updateVisibleRange();
  }
  function changePreset() {
    if (playing) stopPlayback();
    activeStep=-1;
    mapping=presets.get(select.value).steps;
    playbackToggle.disabled=!mapping.length;
    playbackStatus.textContent=`${mapping.length} steps`;
    preview.scrollTop=0;
    renderMapping();
    update();
  }
  select.addEventListener('change',changePreset);
  preview.addEventListener('copy',event=>{
    if (!mapping.length) return;
    event.clipboardData.setData('text/plain',window.ActionMapping.formatCode(mapping));
    event.preventDefault();
  });
  preview.addEventListener('scroll',updateVisibleRange,{passive:true});
  preview.addEventListener('wheel',event=>{
    event.preventDefault();
    const delta=event.deltaMode===1 ? event.deltaY*16 :
      event.deltaMode===2 ? event.deltaY*preview.clientHeight : event.deltaY;
    preview.scrollTop+=Math.sign(delta)*Math.min(Math.abs(delta),mappingRowHeight);
    updateVisibleRange();
  },{passive:false});
  preview.addEventListener('keydown',event=>{
    let delta;
    if (event.key==='ArrowDown') delta=mappingRowHeight;
    else if (event.key==='ArrowUp') delta=-mappingRowHeight;
    else if (event.key==='PageDown') delta=Math.max(mappingRowHeight,preview.clientHeight-46);
    else if (event.key==='PageUp') delta=-Math.max(mappingRowHeight,preview.clientHeight-46);
    else return;
    event.preventDefault();
    preview.scrollTop+=delta;
    updateVisibleRange();
  });
  new ResizeObserver(draw).observe(canvas);
  new ResizeObserver(renderMapping).observe(preview);
  changePreset();
  update();
  let lastBallFrame=null,lastTcp=null;
  function animateBall(time) {
    const tcp=currentGeometry?.sites.link_tcp;
    if (lastBallFrame!==null) {
      const rawDt=Math.max(0,(time-lastBallFrame)/1000);
      const dt=Math.min(rawDt,0.05);
      const dx=tcp && lastTcp && rawDt>0 ? (tcp[0]-lastTcp[0])/rawDt : 0;
      const dz=tcp && lastTcp && rawDt>0 ? (tcp[2]-lastTcp[1])/rawDt : 0;
      gripperVelocity=Number.isFinite(dx) && Number.isFinite(dz) && Math.hypot(dx,dz)<=300 ?
        {x:dx,z:dz} : {x:0,z:0};
      const wasHeld=ball.state.held;
      ball.step(dt,tcp,gripperVelocity);
      if (!wasHeld && ball.state.held) throwVelocity.reset();
      if (ball.state.held) throwVelocity.push(time,ball.state.x,ball.state.z);
      else if (wasHeld) throwVelocity.reset();
      if (wasHeld && !ball.state.held)
        ballStatus.textContent='MAGNET ON · MOVE TCP ABOVE FLOOR';
    }
    lastBallFrame=time;
    lastTcp=tcp ? [tcp[0],tcp[2]] : null;
    if (ball.state.held && ballStatus.textContent.startsWith('MAGNET'))
      ballStatus.textContent='HELD · RELEASE GRID TO THROW';
    const record=heightRecord.update(time,ball.state);
    ballHeight.textContent=`${record.currentMm} mm`;
    ballPeak.textContent=`BEST ${record.bestMm} mm`;
    ballRecord.hidden=record.badgeMm===null;
    if (record.badgeMm!==null)
      ballRecord.textContent=`NEW HEIGHT · ${record.badgeMm} mm`;
    draw();
    requestAnimationFrame(animateBall);
  }
  requestAnimationFrame(animateBall);
})();
