// MIT. ACAL joint position samples, CC BY-SA 4.0. AI assisted, human review pending.
function setup(recording){
  const $=id=>document.getElementById(id)
  const {point,timing}=readPoses(recording)
  const {bones,travel,steps,fps}=recording
  const last=travel.length-1
  const canvas=$('stage'), ctx=canvas.getContext('2d')
  const labels=['待機','起步','步行一','步行二','急停','待機']
  const garment=b=>b.role==='garment_not_humanoid'
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
  const controls=['dx','dy','dz'].map($)
  let f=148,selected=bones.findIndex(b=>b.name==='Hand.R'),yaw=52
  let picking=[],running=false,epoch=0,origin=0
  const count=()=>controls.map(el=>clamp(Math.round(Number(el.value)||0),-500,500))
  const groups=new Map()
  for(const [i,b] of bones.entries()){
    const group=garment(b)?'衣襬':b.role==='required'?'必要骨位':b.targets.length?'選配骨位':'根節點與輔助骨'
    if(!groups.has(group)){
      const tag=document.createElement('optgroup');tag.label=group
      groups.set(group,tag)
    }
    groups.get(group).append(new Option(b.name+'　'+b.label,i))
  }
  for(const k of ['必要骨位','選配骨位','根節點與輔助骨','衣襬'])$('joints').append(groups.get(k))
  const segments=steps.map((step,i)=>{
    const el=document.createElement('button')
    el.textContent=labels[i]
    el.title=step.id+' · 第 '+step.first+' 格'
    el.setAttribute('aria-label',labels[i]+'，'+el.title)
    el.onclick=()=>go(step.first)
    $('segments').append(el)
    return el
  })
  const angleButtons=Array.from(document.querySelectorAll('[data-yaw]'))
  const markers=Array.from(document.querySelectorAll('[data-jump]'))
  $('sha').textContent=recording.sha
  function setBone(i){
    const b=bones[i]
    $('joints').value=String(selected=i)
    $('parent').textContent=bones[b.parent]?.name??'場景根節點'
    $('role').textContent=b.targets.join(' / ')||(i===0?'合併至 hips':'角色端保留')
    if(garment(b))$('hem').checked=true
    for(const el of controls)el.value=0
    render()
  }
  function draw(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const d=Math.min(2.5,devicePixelRatio||1)
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
    }
    ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h)
    const alpha=yaw*Math.PI/180,c=Math.cos(alpha),s=Math.sin(alpha)
    const scale=Math.min(w/1.64,(h-80)/1.73)
    const base=h*.5+scale*.78+6
    const pitch=.162
    const project=([x,y,z])=>[w*.5+scale*(x*c+z*s),base+scale*((z*c-x*s)*Math.sin(pitch)-y*Math.cos(pitch)),x*(-s)+z*c]
    function path(points,color,width,dash=[]){
      ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y)
      ctx.setLineDash(dash);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();ctx.setLineDash([])
    }
    function dot([x,y],r,fill,stroke,width=1.4){
      ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=fill;ctx.fill()
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
    }
    function text(t,x,y,color='#506e85',font='12px ui-monospace,monospace',align='left'){
      ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.font=font;ctx.fillText(t,x,y)
    }
    function plate(a,b,color,width){
      const [x,y]=a,[ex,ey]=b,l=Math.hypot(ex-x,ey-y)
      if(l<2)return
      const nx=(y-ey)*width/l,ny=(ex-x)*width/l
      const hx=x+(ex-x)*.28,hy=y+(ey-y)*.28
      function facet(mult,col){
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(hx+nx*mult,hy+ny*mult);ctx.lineTo(ex,ey);ctx.closePath()
        ctx.fillStyle=col;ctx.fill()
      }
      facet(1,color);facet(-1,color+'ae')
      path([a,b],'#ffffff8c',.75)
    }
    ctx.lineCap='round';ctx.lineJoin='round'
    // The rig is in place. The grid passes underneath by the host distance.
    ctx.save();ctx.beginPath();ctx.rect(0,base-scale*.222,w,h);ctx.clip()
    const travelOffset=travel[f]%.25
    for(let j=-15;j<=15;j++){
      const v=j*.25
      path([project([v,0,-4]),project([v,0,4])],j===0?'#85b3ca':'#c6dae7',j===0?1.6:1)
      path([project([-4,0,v-travelOffset]),project([4,0,v-travelOffset])],'#c6dae7',1)
    }
    const fade=ctx.createLinearGradient(0,base-scale*.224,0,base)
    fade.addColorStop(0,'#f4f9fc');fade.addColorStop(1,'#f4f9fc00')
    ctx.fillStyle=fade;ctx.fillRect(0,base-scale*.23,w,scale*.23);ctx.restore()
    const circle=Array.from({length:97},(_,k)=>project([.58*Math.sin(k*Math.PI/48),0,.58*Math.cos(k*Math.PI/48)]))
    path(circle,'#6496af',1.15)
    path([[0,0,.57],[-.045,0,.47],[.045,0,.47],[0,0,.57]].map(project),'#007574',2.4)
    if(w>460){
      const rx=26
      path([[rx,base],[rx,base-scale*1.5]],'#a1bace',1)
      for(let i=0;i<=15;i++){
        const y=base-i*scale*.1
        path([[rx,y],[rx+(i%5?5:11),y]],'#8baabf',1)
        if(i%5===0)text((i*.1).toFixed(1)+' m',rx+16,y)
      }
    }
    const off=count()
    const positions=bones.map((_,i)=>point(f,i))
    const coords=positions.map(project)
    if($('trace').checked){
      const tail=[]
      for(let i=Math.max(0,f-34);i<=f;i++)tail.push(project(point(i,selected,off)))
      if(tail.length>1)path(tail,'#c66a1ab3',1.8,[3,4])
    }
    const showHem=$('hem').checked
    picking=[]
    let marks=[]
    for(const [i,b] of bones.entries()){
      const hem=garment(b)
      if(!showHem&&hem)continue
      const end=coords[i],start=coords[b.parent]
      const tiny=b.name.startsWith('Twist')||b.name.startsWith('Thumb')||b.name.startsWith('Fingers')
      const color=hem?'#007f78':tiny?'#537997':b.name.endsWith('.L')?'#326ba3':'#123f68'
      if(b.parent>0)marks.push({z:(end[2]+start[2])/2,paint(){
        if(hem)path([start,end],'#13887cba',1.7,[4,3])
        else if(tiny)path([start,end],color,1.6)
        else plate(start,end,color,clamp(scale*.049,6,16)*clamp(Math.hypot(end[0]-start[0],end[1]-start[1])/62,.42,1))
      }})
      marks.push({z:end[2]+.015,paint(){
        if(b.name==='Head'){
          // Schematic outline only, actual joint remains at the measured node.
          const change=point(f,i,[0,89,0])
          const q=project(change)
          ctx.beginPath();ctx.ellipse(q[0],q[1],scale*.084,scale*.113,0,0,2*Math.PI)
          ctx.fillStyle='#a3c7db4f';ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle='#5483a3';ctx.stroke()
          path([q,project(point(f,i,[0,89,95]))],'#5483a3',1.5)
        }
        if(i===0)dot(end,4,'#e7f4fc','#7699af')
        else dot(end,hem?2.9:tiny?2.7:clamp(scale*.025,3,6),hem?'#d5f4ed':'#f7fcff',color,hem?1.4:2)
        picking.push([end,i])
      }})
    }
    marks.sort((a,b)=>a.z-b.z).forEach(m=>m.paint())
    const projected=project(point(f,selected,off)),joint=coords[selected]
    const anchor=[clamp(projected[0],15,w-15),clamp(projected[1],50,h-40)]
    const outside=projected[0]!==anchor[0]||projected[1]!==anchor[1]
    const accent='#b94f00'
    if(off.some(v=>v)){
      dot(joint,4.5,'#fff',accent,1.5)
      path([joint,anchor],accent,1.65,[4,3])
    }
    const [u,v]=anchor
    dot(anchor,10,'#ffe6cbb0',accent,1.4);dot(anchor,4.8,accent,'#fff',1.3)
    const name=bones[selected].name+(outside?' · 超出畫面':'')
    const font='bold 13px ui-monospace,monospace'
    ctx.font=font
    const bw=ctx.measureText(name).width+18
    const sign=u<w/2?-1:1
    const lx=clamp(u+sign*scale*.31-(sign<0?bw:0),8,w-bw-8)
    const ly=clamp(v-28,65,h-58)
    const bx=lx+(sign<0?bw:0)
    path([anchor,[bx-9*sign,ly],[bx,ly]],accent,1.25)
    ctx.fillStyle=accent;ctx.beginPath();ctx.roundRect(lx,ly-12,bw,24,5);ctx.fill()
    text(name,lx+9,ly+.5,'#fff',font)
    if(w>500){
      const q=[w-62,96]
      for(const [x,y,z,col,label] of [[1,0,0,'#994425','X'],[0,1,0,'#006e6b','Y'],[0,0,1,'#105caf','Z']]){
        const to=[q[0]+(x*c+z*s)*30,q[1]+16*(z*c-x*s)-30*y]
        path([q,to],col,1.8);dot(to,2.7,col)
        text(label,to[0]+(label==='Y'?0:to[0]<q[0]?-8:8),to[1]+(label==='Y'?-9:to[1]<q[1]?-5:6),col,'bold 12px ui-monospace,monospace','center')
      }
    }
  }
  function render(){
    const t=timing(f)
    $('clip').textContent=t.id
    $('phase').textContent=labels[t.index]+' · '+t.local+' 格'
    $('seek').value=f
    $('seek').setAttribute('aria-valuetext','第 '+f+' 格，'+labels[t.index])
    $('frame').textContent=f
    $('seconds').textContent=(f/fps).toFixed(3)+' s'
    $('distance').textContent=t.distance.toFixed(3)+' m'
    $('progress').value=t.distance
    segments.forEach((el,k)=>el.setAttribute('aria-current',String(k===t.index)))
    markers.forEach(el=>el.setAttribute('aria-current',String(f===+el.dataset.jump)))
    const world=$('route').checked
    const at=point(f,selected,count(),world)
    for(let i=0;i<3;i++)$('xyz'[i]).textContent=(Math.abs(at[i])<.0005?0:at[i]).toFixed(3)
    $('reference').textContent=world?'世界座標已加上 +Z 路程。左圖維持跟拍。':'原地座標。掛點偏移依選定骨位的局部軸旋轉。'
    draw()
  }
  function angle(degrees){
    yaw=Math.round((degrees%360+360)%360)%360
    $('azimuth').textContent=yaw+'°'
    angleButtons.forEach(el=>el.setAttribute('aria-pressed',String(+el.dataset.yaw===yaw)))
    draw()
  }
  let ticket=0
  function play(on){
    running=on
    if(ticket)cancelAnimationFrame(ticket)
    $('playicon').setAttribute('d',on?'M4 2H8V18H4ZM12 2H16V18H12Z':'M4 2 18 10 4 18Z')
    $('playtext').textContent=on?'暫停':'播放'
    $('play').setAttribute('aria-label',$('playtext').textContent)
    if(on){
      if(f===last){f=0;render()}
      origin=f;epoch=performance.now();ticket=requestAnimationFrame(tick)
    }
  }
  function tick(now){
    if(!running)return
    let next=origin+Math.floor(Math.max(0,now-epoch)/1000*fps*Number($('rate').value))
    if(next>last){
      if($('loop').checked)next%=last+1
      else{next=last;play(false)}
    }
    if(next!==f){f=next;render()}
    if(running)ticket=requestAnimationFrame(tick)
  }
  function go(value){
    play(false);f=clamp(Math.round(value),0,last);render()
  }
  $('play').onclick=()=>play(!running)
  $('seek').oninput=e=>go(+e.target.value)
  $('rate').onchange=()=>{epoch=performance.now();origin=f}
  $('joints').onchange=e=>setBone(+e.target.value)
  $('reset').onclick=()=>{controls.forEach(el=>el.value=0);render()}
  for(const el of controls){
    el.oninput=render
    el.onchange=()=>{el.value=count()[controls.indexOf(el)];render()}
  }
  $('hem').onchange=()=>{if(!$('hem').checked&&garment(bones[selected]))setBone(1);else draw()}
  $('trace').onchange=draw
  $('route').onchange=render
  for(const el of markers)el.onclick=()=>go(+el.dataset.jump)
  for(const el of angleButtons)el.onclick=()=>angle(+el.dataset.yaw)
  for(const el of document.querySelectorAll('[data-delta]'))el.onclick=()=>go(f+Number(el.dataset.delta))
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||['SELECT','TEXTAREA'].includes(e.target.tagName)||e.target.type==='number')return
    if(e.target.type==='range'&&e.code!=='Space')return
    if(e.target.type==='checkbox'&&e.code==='Space')return
    if(['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();go(f+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?10:1))
    }else if(e.code==='Space'&&!e.repeat&&!['BUTTON','SUMMARY'].includes(e.target.tagName)){
      e.preventDefault();play(!running)
    }
  })
  let drag=null
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    drag={x:e.clientX,y:e.clientY,yaw,id:e.pointerId,moved:false}
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id)return
    const delta=e.clientX-drag.x
    if(Math.abs(delta)>3||drag.moved){drag.moved=true;angle(drag.yaw+delta*.6)}
  }
  canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null}
  canvas.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return
    if(!drag.moved){
      const r=canvas.getBoundingClientRect()
      const x=e.clientX-r.left,y=e.clientY-r.top
      let pick=-1,limit=e.pointerType==='touch'?20:12
      for(const [[u,v],i] of picking){
        const dist=Math.hypot(u-x,v-y)
        if(dist<=limit){pick=i;limit=dist}
      }
      if(pick>=0)setBone(pick)
    }
    drag=null
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)play(false)})
  setBone(selected)
  new ResizeObserver(draw).observe(canvas)
}
if(typeof document!=='undefined')setup(recording)
