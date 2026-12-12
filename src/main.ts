import { blank, canvas2D, composite, fill, grow, palette, setPixel, starter, tone, type Frame, type Project, type Tone } from './project'
import { surface } from './normal'
import { Lighting } from './lighting'
import { exportProject } from './export'
import { bindLocale } from './locale'
import { english } from './copy'
import './style.css'

const icons = {
  logo:'<path d="M12 2 21 7v10l-9 5-9-5V7Z"/><path d="m3 7 9 5 9-5M12 12v10m-5-9 3 2"/>',
  import:'<path d="M12 16V4m-4 4 4-4 4 4M4 14v5h16v-5"/>',
  export:'<path d="M12 4v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',
  pencil:'<path d="m4 15 11-11 5 5L9 20H4Zm9-9 5 5"/>',
  eraser:'<path d="m3 14 10-10 8 8-8 8H9Zm5-5 8 8m-3 3h8"/>',
  fill:'<path d="m4 12 7-7 8 8-7 7a2 2 0 0 1-3 0l-5-5a2 2 0 0 1 0-3Zm4-9 6 6M3 13h16m2 1c-5 5 3 8 1 2Z"/>',
  undo:'<path d="M9 6 4 11l5 5M4 11h11a5 5 0 0 1 0 10"/>',
  redo:'<path d="m15 6 5 5-5 5m5-5H9a5 5 0 0 0 0 10"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  minus:'<path d="M5 12h14"/>',
  copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
  play:'<path d="m9 5 11 7-11 7Z" fill="currentColor"/>',
  pause:'<path d="M9 5v14m6-14v14"/>',
  eye:'<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2"/>',
  hidden:'<path d="m4 4 16 16M6 7c-2 1-4 5-4 5s4 6 10 6l3-.5m2-1.5c3-2 5-4 5-4s-4-6-10-6l-3 .5"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
  light:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2"/>',
  grid:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12h16M12 4v16"/>',
} as const

function icon(name: keyof typeof icons, size = 18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`
}
function iconButton(id: string, glyph: keyof typeof icons, label: string, extra='') {
  return `<button id="${id}" type="button" class="icon-button" title="${label}" aria-label="${label}" ${extra}>${icon(glyph)}</button>`
}

const app=document.querySelector<HTMLDivElement>('#app')!
app.innerHTML=`
  <header class="mast">
    <div class="brand"><div class="brand-icon">${icon('logo',23)}</div><div>LumaSprite <span>Studio</span></div></div>
    <div class="top-actions"><button id="import" class="button">${icon('import',16)} PNG yükle</button>
      <input id="file" type="file" accept="image/png,.png" hidden>
      <button id="export" class="button primary">${icon('export',16)} ZIP dışa aktar</button><div class="language-switch" role="group" aria-label="Dil seçimi"><button type="button" data-language="tr" lang="tr">Türkçe</button><button type="button" data-language="en" lang="en">English</button></div></div>
  </header>
  <main>
    <div class="project-bar"><div><h1>Sprite çalışma alanı</h1><p id="project-description">Kristal · 48 × 48 px</p></div>
      <div class="history"><button id="new-project" class="button" type="button">Yeni çalışma</button>${iconButton('undo','undo','Geri al (Ctrl+Z)')}${iconButton('redo','redo','İleri al (Ctrl+Shift+Z)')}</div></div>
    <div class="workspace">
      <aside class="left-panel">
        <section class="panel tools-panel">
          <h2>Araçlar</h2>
          <div id="tools" class="tools" role="group" aria-label="Çizim araçları">
            <button data-tool="pencil" aria-pressed="true">${icon('pencil')} Kalem <kbd>B</kbd></button>
            <button data-tool="eraser" aria-pressed="false">${icon('eraser')} Silgi <kbd>E</kbd></button>
            <button data-tool="fill" aria-pressed="false">${icon('fill')} Kova <kbd>G</kbd></button>
          </div>
          <div class="field-label">Simetri</div>
          <div class="axes"><button id="mirror-x" aria-pressed="false">X ayna</button><button id="mirror-y" aria-pressed="false">Y ayna</button></div>
        </section>
        <section class="panel palette-panel">
          <h2>Renk paleti</h2>
          <div class="palette">${palette.map(color=>`<button type="button" data-color="${color}" style="--swatch:${color}" aria-label="${color}" title="${color}" aria-pressed="${color===palette[5]}"></button>`).join('')}</div>
          <label class="custom-color"><input id="color" type="color" value="${palette[5]}"><span id="hex">${palette[5].toUpperCase()}</span></label>
        </section>
        <section class="panel layers-panel">
          <div class="section-heading"><h2>${icon('layers',15)} Katmanlar</h2><div class="mini-actions">${iconButton('layer-add','plus','Katman ekle')}${iconButton('layer-remove','minus','Katmanı sil')}</div></div>
          <div id="layers" class="layer-list"></div>
        </section>
      </aside>
      <div class="center-panel">
        <section class="panel editor-panel">
          <div class="canvas-head"><h2>Piksel editörü</h2><button id="grid" class="icon-button" aria-pressed="true" aria-label="Izgarayı göster" title="Izgarayı göster">${icon('grid',16)}</button></div>
          <div class="artboard" id="artboard"><div class="art-surface" id="art-surface"><canvas id="editor" aria-label="Piksel çizim tuvali"></canvas><i id="grid-overlay"></i></div></div>
          <div class="canvas-foot"><span id="pixel-location">X — &nbsp; Y —</span><span id="dimensions">48 × 48 px</span></div>
        </section>
        <section class="panel timeline">
          <div class="section-heading"><h2>Zaman çizelgesi</h2><div class="mini-actions">
            ${iconButton('play','play','Animasyonu oynat (Space)','aria-pressed="false"')}
            ${iconButton('frame-add','plus','Boş kare ekle')}
            ${iconButton('frame-copy','copy','Kareyi çoğalt')}
            ${iconButton('frame-remove','minus','Kareyi sil')}
          </div></div>
          <div id="frames" class="frames"></div>
          <div class="timeline-foot"><span id="frame-caption">Kare 01 / 04</span><label>Süre <input id="duration" type="number" min="40" max="5000" step="5" value="125"> ms</label></div>
        </section>
      </div>
      <aside class="right-panel">
        <section class="panel preview-panel">
          <div class="canvas-head"><h2>${icon('light',16)} Işık önizleme</h2><span id="gl-label" class="gl-label">WEBGL2</span></div>
          <div class="preview-tabs" role="group" aria-label="Önizleme türü">
            <button id="mode-light" aria-pressed="true">Işık</button><button id="mode-normal" aria-pressed="false">Normal map</button>
          </div>
          <div id="light-stage" class="light-stage">
            <canvas id="lighting" width="384" height="384" aria-label="Işık konumunu değiştirmek için işaretçiyi gezdirin"></canvas>
            <canvas id="normal" aria-label="Normal map önizlemesi" hidden></canvas><span id="light-target" class="light-target"></span>
          </div>
          <div class="canvas-foot preview-foot"><span id="preview-hint">Işığı taşımak için önizlemede gezdir.</span></div>
        </section>
        <section class="panel adjustments">
          <h2>Normal map</h2>
          ${range('depth','Derinlik',0,8,.1,4.4)}
          ${range('softness','Yumuşaklık',0,6,1,1)}
          ${range('sharpness','Kenar keskinliği',0,100,1,65,'%')}
          <h2 class="light-heading">Işık ayarları</h2>
          ${range('elevation','Işık yüksekliği',.08,.74,.01,.34)}
          ${range('specular','Parlama',0,100,1,45,'%')}
        </section>
      </aside>
    </div>
    <footer><span role="status" id="status"></span><span>PNG sprite sheet &nbsp;·&nbsp; Normal map &nbsp;·&nbsp; JSON</span></footer>
  </main>
  <dialog id="new-dialog">
    <form id="new-form">
      <h2>Yeni sprite</h2>
      <div class="new-dimensions">
        <label>Genişlik <input id="new-width" type="number" min="1" max="256" value="48" required></label>
        <label>Yükseklik <input id="new-height" type="number" min="1" max="256" value="48" required></label>
      </div>
      <div class="top-actions"><button id="new-cancel" class="button" type="button">Vazgeç</button><button class="button primary" type="submit">Oluştur</button></div>
    </form>
  </dialog>
`

function range(id:string,label:string,min:number,max:number,step:number,value:number,suffix='') {
  return `<label class="range"><span>${label}<output id="${id}-value" for="${id}">${value}${suffix}</output></span><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"></label>`
}
const get = <T extends HTMLElement = HTMLButtonElement>(id:string) => document.getElementById(id) as T
const editor=get<HTMLCanvasElement>('editor')
const editorCtx=editor.getContext('2d',{willReadFrequently:true})!
const glCanvas=get<HTMLCanvasElement>('lighting')
const normalCanvas=get<HTMLCanvasElement>('normal')
const art=get('art-surface')
const status=get('status')
const stages=get('frames')
const duration=get<HTMLInputElement>('duration')
const file=get<HTMLInputElement>('file')
const colorInput=get<HTMLInputElement>('color')
const layers=get('layers')
let project=starter()
let frame=0
let layer=1
let projectName={value:'Kristal',local:true}
let statusMessage=''
const t=(value:string)=>document.documentElement.lang==='en' ? english[value]??value : value
const isEnglish=()=>document.documentElement.lang==='en'
let playback=-1
let playbackStart=0
let playbackRequest=0
let tool:'pencil'|'eraser'|'fill'='pencil'
let color=tone(palette[5])
let mirrorX=false
let mirrorY=false
let lightX=.31
let lightY=.32
let normalMode=false
let lighting:Lighting|undefined
let dirty=false
let timelineDirty=false

let pointer=-1
let lastX=0
let lastY=0
let beforeStroke:Snapshot|undefined
let changed=false

type Snapshot={project:Project; frame:number; layer:number; projectName:{value:string;local:boolean}}
const undo:Snapshot[]=[]
const redo:Snapshot[]=[]
const projectBytes=(width=project.width,height=project.height,frames=project.frames.length,layers=project.layers.length)=>width*height*frames*layers*4
const historyLimit=48*1024*1024
const projectLimit=24*1024*1024

function say(message:string){statusMessage=message;status.textContent=t(message)}
function snapshot():Snapshot {
  return { project:structuredClone(project), frame, layer, projectName }
}
function record(previous:Snapshot) {
  undo.push(previous)
  redo.length=0
  let bytes=undo.reduce((sum,{project:p})=>sum+projectBytes(p.width,p.height,p.frames.length,p.layers.length),0)
  while (undo.length>32 || bytes>historyLimit) {
    const {project:p}=undo.shift()!
    bytes-=projectBytes(p.width,p.height,p.frames.length,p.layers.length)
  }
  historyButtons()
}
function historyButtons() {
  get('undo').disabled=!undo.length
  get('redo').disabled=!redo.length
}
function mutate(action:()=>void){
  finishStroke()
  stop()
  const old=snapshot()
  action()
  record(old)
  updateControls()
  queue(true)
}
function restore(from:Snapshot[],to:Snapshot[]){
  finishStroke()
  if (!from.length) return
  stop()
  to.push(snapshot())
  const state=from.pop()!
  ;({project,frame,layer,projectName}=state)
  updateControls()
  queue(true)
}

function setupLighting() {
  try { lighting=new Lighting(glCanvas) }
  catch (error) {
    lighting=undefined
    say(error instanceof Error?error.message:'WebGL2 başlatılamadı.')
  }
  get('gl-label').textContent=lighting?'WEBGL2':t('ÇEVRİMDIŞI')
}
function currentSettings(){
  return {depth:number('depth'),softness:number('softness'),sharpness:number('sharpness')/100}
}
function number(id:string){return get<HTMLInputElement>(id).valueAsNumber}
function activeFrame(){return playback<0?frame:playback}

function setMode(normal:boolean){
  normalMode=normal
  get('mode-light').setAttribute('aria-pressed',String(!normal))
  get('mode-normal').setAttribute('aria-pressed',String(normal))
  glCanvas.hidden=normal
  normalCanvas.hidden=!normal
  get('light-target').hidden=normal || !lighting
  get('preview-hint').textContent=t(normal?'Teğet uzayı normal haritası · +Y yukarı':lighting?'Işığı taşımak için önizlemede gezdir.':'Bu tarayıcıda WebGL2 kullanılamıyor.')
}
function drawLight(){
  const target=get('light-target')
  target.style.left=(lightX*100)+'%'
  target.style.top=(lightY*100)+'%'
  lighting?.draw(lightX,lightY,number('elevation'),number('specular')/100,number('depth'))
}
function refresh(){
  if(editor.width!==project.width || editor.height!==project.height){
    editor.width=project.width
    editor.height=project.height
  }
  art.style.setProperty('--ratio',String(project.width/project.height))
  art.style.setProperty('--cols',String(project.width))
  art.style.setProperty('--rows',String(project.height))
  const lastImage=composite(project,activeFrame(),editorCtx)
  const mapped=surface(lastImage,currentSettings())
  if(normalCanvas.width!==project.width || normalCanvas.height!==project.height) {
    normalCanvas.width=project.width
    normalCanvas.height=project.height
    normalCanvas.style.setProperty('--ratio',String(project.width/project.height))
  }
  normalCanvas.getContext('2d')!.putImageData(mapped.normal,0,0)
  lighting?.update(lastImage,mapped)
  drawLight()
}
function queue(thumbnails=false){
  timelineDirty ||= thumbnails
  if(dirty) return
  dirty=true
  requestAnimationFrame(()=>{
    dirty=false
    refresh()
    if(timelineDirty) renderFrames()
    timelineDirty=false
  })
}

function renderLayers(){
  layers.replaceChildren()
  for(let index=project.layers.length-1; index>=0; index--){
    const info=project.layers[index]
    const name=info.builtin ? (info.name.startsWith('Katman ') && isEnglish() ? info.name.replace('Katman ', 'Layer ') : t(info.name)) : info.name
    const item=document.createElement('div')
    item.className='layer-row'+(layer===index?' selected':'')
    const visibility=document.createElement('button')
    visibility.className='icon-button'
    visibility.innerHTML=icon(info.visible?'eye':'hidden',15)
    visibility.setAttribute('aria-label',name+(isEnglish()?' visibility':' görünürlüğü'))
    visibility.setAttribute('aria-pressed',String(info.visible))
    visibility.onclick=()=>mutate(()=>{info.visible=!info.visible})
    const select=document.createElement('button')
    select.className='layer-select'
    select.textContent=name
    select.setAttribute('aria-pressed',String(layer===index))
    select.onclick=()=>{finishStroke();layer=index;renderLayers()}
    item.append(visibility,select)
    layers.append(item)
  }
}
function markFrame(){
  for(const button of stages.querySelectorAll<HTMLButtonElement>('button')){
    button.classList.toggle('current',Number(button.dataset.frame)===activeFrame())
    button.setAttribute('aria-pressed',String(Number(button.dataset.frame)===frame))
    button.setAttribute('aria-label',(isEnglish()?'Frame ':'Kare ')+(Number(button.dataset.frame)+1))
  }
  get('frame-caption').textContent=(isEnglish()?'Frame ':'Kare ')+String(activeFrame()+1).padStart(2,'0')+' / '+String(project.frames.length).padStart(2,'0')
  duration.value=String(project.frames[frame].duration)
}
function renderFrames(){
  const originalScroll=stages.scrollLeft
  const source=canvas2D(project.width,project.height)
  stages.replaceChildren()
  project.frames.forEach((_,index)=>{
    const image=document.createElement('canvas')
    image.width=project.width
    image.height=project.height
    const result=composite(project,index,source.ctx)
    image.getContext('2d')!.putImageData(result,0,0)
    const item=document.createElement('button')
    item.dataset.frame=String(index)
    item.className='frame'
    const label=document.createElement('span')
    label.textContent=String(index+1).padStart(2,'0')
    item.append(image,label)
    item.onclick=()=>{finishStroke();stop();frame=index;markFrame();queue()}
    stages.append(item)
  })
  stages.scrollLeft=originalScroll
  markFrame()
}

function updateControls(){
  get('project-description').textContent=(projectName.local?t(projectName.value):projectName.value)+' · '+project.width+' × '+project.height+' px'
  get('dimensions').textContent=project.width+' × '+project.height+' px'
  get('layer-add').disabled=project.layers.length>=16 || projectBytes(project.width,project.height,project.frames.length,project.layers.length+1)>projectLimit
  get('layer-remove').disabled=project.layers.length===1
  get('frame-add').disabled=project.frames.length>=64 || projectBytes(project.width,project.height,project.frames.length+1)>projectLimit
  get('frame-copy').disabled=get('frame-add').disabled
  get('frame-remove').disabled=project.frames.length===1
  renderLayers()
  historyButtons()
}

function addFrame(copy:boolean){
  if(get('frame-add').disabled) return
  mutate(()=>{
    const next:Frame={duration:project.frames[frame].duration,pixels:copy?project.frames[frame].pixels.map(pixels=>pixels.slice()):project.layers.map(()=>blank(project))}
    project.frames.splice(frame+1,0,next)
    frame++
  })
  requestAnimationFrame(()=>stages.querySelector('.current')?.scrollIntoView({block:'nearest',inline:'nearest'}))
}
function updatePlayLabel(){
  const label=t(playback<0?'Animasyonu oynat (Space)':'Animasyonu duraklat (Space)')
  get('play').setAttribute('aria-label',label)
  get('play').title=label
}
function stop(){
  if(playback<0) return
  playback=-1
  cancelAnimationFrame(playbackRequest)
  get('play').innerHTML=icon('play')
  get('play').setAttribute('aria-pressed','false')
  updatePlayLabel()
  markFrame()
  queue()
}
function animate(time:number){
  if(playback<0) return
  const total=project.frames.reduce((sum,item)=>sum+item.duration,0)
  let timeInLoop=(time-playbackStart)%total
  let next=frame
  while(timeInLoop>=project.frames[next].duration){
    timeInLoop-=project.frames[next].duration
    next=(next+1)%project.frames.length
  }
  if(next!==playback){playback=next;markFrame();queue()}
  playbackRequest=requestAnimationFrame(animate)
}
function play(){
  if(playback>=0){stop();return}
  finishStroke()
  playback=frame
  playbackStart=performance.now()
  get('play').innerHTML=icon('pause')
  get('play').setAttribute('aria-pressed','true')
  updatePlayLabel()
  playbackRequest=requestAnimationFrame(animate)
}

function setTool(value:typeof tool){
  finishStroke()
  tool=value
  for(const button of get('tools').querySelectorAll<HTMLButtonElement>('button')){
    button.setAttribute('aria-pressed',String(button.dataset.tool===tool))
  }
}
function pick(hex:string){
  color=tone(hex)
  colorInput.value=hex
  get('hex').textContent=hex.toUpperCase()
  for(const swatch of app.querySelectorAll<HTMLButtonElement>('[data-color]')) swatch.setAttribute('aria-pressed',String(swatch.dataset.color===hex))
}
function mark(x:number,y:number){
  const width=project.width
  const height=project.height
  const pixels=project.frames[frame].pixels[layer]
  const ink:Tone=tool==='eraser'?[0,0,0,0]:color
  const apply=(px:number,py:number)=>{
    const index=py*width+px
    changed=(tool==='fill'?fill(pixels,width,index,ink):setPixel(pixels,index,ink)) || changed
  }
  apply(x,y)
  if(mirrorX) apply(width-1-x,y)
  if(mirrorY) apply(x,height-1-y)
  if(mirrorX&&mirrorY) apply(width-1-x,height-1-y)
}
function finishStroke(){
  if(pointer<0) return
  const ending=pointer
  pointer=-1
  if(editor.hasPointerCapture(ending)) editor.releasePointerCapture(ending)
  if(changed && beforeStroke){record(beforeStroke);queue(true)}
  beforeStroke=undefined
  changed=false
}
function position(event:PointerEvent){
  const bounds=editor.getBoundingClientRect()
  const x=Math.min(project.width-1,Math.max(0,Math.floor((event.clientX-bounds.left)/bounds.width*project.width)))
  const y=Math.min(project.height-1,Math.max(0,Math.floor((event.clientY-bounds.top)/bounds.height*project.height)))
  get('pixel-location').textContent='X '+x+'   Y '+y
  return {x,y}
}
editor.addEventListener('pointerdown',event=>{
  if(event.button!==0 || pointer>=0) return
  if(!project.layers[layer].visible){say('Çizmek için katmanı görünür yap.');return}
  stop()
  pointer=event.pointerId
  editor.setPointerCapture(pointer)
  beforeStroke=snapshot()
  const {x,y}=position(event)
  lastX=x
  lastY=y
  mark(x,y)
  queue()
  if(tool==='fill') finishStroke()
})
editor.addEventListener('pointermove',event=>{
  const {x,y}=position(event)
  if(pointer!==event.pointerId) return
  const dx=Math.abs(x-lastX)
  const dy=-Math.abs(y-lastY)
  const sx=lastX<x?1:-1
  const sy=lastY<y?1:-1
  let err=dx+dy
  while(lastX!==x || lastY!==y){
    const twice=2*err
    if(twice>=dy){err+=dy;lastX+=sx}
    if(twice<=dx){err+=dx;lastY+=sy}
    mark(lastX,lastY)
  }
  queue()
})
for(const name of ['pointerup','pointercancel','lostpointercapture'] as const){
  editor.addEventListener(name,event=>{if(event.pointerId===pointer)finishStroke()})
}
editor.addEventListener('pointerleave',()=>{get('pixel-location').textContent='X —   Y —'})
get('light-stage').addEventListener('pointermove',event=>{
  if(normalMode) return
  const rect=glCanvas.getBoundingClientRect()
  lightX=(event.clientX-rect.left)/rect.width
  lightY=(event.clientY-rect.top)/rect.height
  drawLight()
})
glCanvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lighting=undefined;get('gl-label').textContent=t('ÇEVRİMDIŞI');setMode(normalMode)})
glCanvas.addEventListener('webglcontextrestored',()=>{setupLighting();setMode(normalMode);queue()})

for(const id of ['depth','softness','sharpness','elevation','specular']){
  get(id).addEventListener('input',()=>{
    get(id+'-value').textContent=String(number(id))+(id==='sharpness'||id==='specular'?'%':'')
    if(id==='elevation'||id==='specular') drawLight()
    else queue()
  })
}
for(const button of get('tools').querySelectorAll<HTMLButtonElement>('button')){
  button.onclick=()=>setTool(button.dataset.tool as typeof tool)
}
for(const button of app.querySelectorAll<HTMLButtonElement>('[data-color]')){
  button.onclick=()=>pick(button.dataset.color!)
}
colorInput.oninput=()=>pick(colorInput.value)
get('mirror-x').onclick=()=>{mirrorX=!mirrorX;get('mirror-x').setAttribute('aria-pressed',String(mirrorX))}
get('mirror-y').onclick=()=>{mirrorY=!mirrorY;get('mirror-y').setAttribute('aria-pressed',String(mirrorY))}
get('grid').onclick=()=>{
  const overlay=get('grid-overlay')
  overlay.hidden=!overlay.hidden
  get('grid').setAttribute('aria-pressed',String(!overlay.hidden))
}
get('undo').onclick=()=>restore(undo,redo)
get('redo').onclick=()=>restore(redo,undo)
get('play').onclick=play
get('frame-add').onclick=()=>addFrame(false)
get('frame-copy').onclick=()=>addFrame(true)
get('frame-remove').onclick=()=>mutate(()=>{project.frames.splice(frame,1);frame=Math.min(frame,project.frames.length-1)})
duration.onchange=()=>{
  const value=Number.isFinite(duration.valueAsNumber)?Math.max(40,Math.min(5000,Math.round(duration.valueAsNumber))):project.frames[frame].duration
  if(value!==project.frames[frame].duration) mutate(()=>{project.frames[frame].duration=value})
  else duration.value=String(value)
}
get('layer-add').onclick=()=>mutate(()=>{
  project.layers.push({name:'Katman '+(project.layers.length+1),visible:true,builtin:true})
  for(const item of project.frames) item.pixels.push(blank(project))
  layer=project.layers.length-1
})
get('layer-remove').onclick=()=>mutate(()=>{
  project.layers.splice(layer,1)
  for(const item of project.frames) item.pixels.splice(layer,1)
  layer=Math.min(layer,project.layers.length-1)
})
get('mode-light').onclick=()=>setMode(false)
get('mode-normal').onclick=()=>setMode(true)
const newDialog=get<HTMLDialogElement>('new-dialog')
get('new-project').onclick=()=>newDialog.showModal()
get('new-cancel').onclick=()=>newDialog.close()
get('new-form').onsubmit=event=>{
  event.preventDefault()
  mutate(()=>{
    const width=number('new-width')
    const height=number('new-height')
    project={width,height,layers:[{name:'Katman 1',visible:true,builtin:true}],frames:[{duration:125,pixels:[blank({width,height})]}]}
    frame=0
    layer=0
    projectName={value:'Adsız sprite',local:true}
  })
  newDialog.close()
  say('Yeni çalışma oluşturuldu.')
}
get('import').onclick=()=>file.click()
file.onchange=async ()=>{
  const selected=file.files?.[0]
  file.value=''
  if(!selected) return
  try{
    const header=new DataView(await selected.slice(0,24).arrayBuffer())
    if(header.byteLength!==24 || header.getUint32(0)!==0x89504e47 || header.getUint32(4)!==0x0d0a1a0a || header.getUint32(12)!==0x49484452) throw Error('Geçerli bir PNG seç.')
    const w=header.getUint32(16)
    const h=header.getUint32(20)
    if(!w || !h || w>256 || h>256) throw Error('PNG boyutu en fazla 256 × 256 px olabilir.')
    const image=await createImageBitmap(selected)
    try {
      const width=Math.max(project.width,w)
      const height=Math.max(project.height,h)
      if(project.layers.length>=16 || projectBytes(width,height,project.frames.length,project.layers.length+1)>projectLimit) throw Error('Çalışma alanında yeni katman için yer yok.')
      mutate(()=>{
        grow(project,width,height)
        const name=selected.name.replace(/\.png$/i,'')
        project.layers.push({name,visible:true})
        for(const item of project.frames) item.pixels.push(blank(project))
        const imported=canvas2D(width,height)
        imported.ctx.drawImage(image,0,0)
        layer=project.layers.length-1
        project.frames[frame].pixels[layer]=imported.ctx.getImageData(0,0,width,height).data
        projectName={value:name,local:false}
      })
      say('PNG, seçili kareye yeni katman olarak eklendi.')
    } finally {image.close()}
  }catch(error){say(error instanceof Error?error.message:'PNG yüklenemedi.')}
}
get('export').onclick=async()=>{
  const button=get('export')
  button.disabled=true
  say('Sprite sheet ve normal map hazırlanıyor…')
  try{
    const blob=await exportProject(project,currentSettings())
    const href=URL.createObjectURL(blob)
    const link=document.createElement('a')
    link.href=href
    link.download='lumasprite-export.zip'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(href),10000)
    say('ZIP hazır. Üç dosya dışa aktarıldı.')
  }catch(error){say(error instanceof Error?error.message:'ZIP oluşturulamadı.')}
  finally{button.disabled=false}
}

window.addEventListener('keydown',event=>{
  if(event.target instanceof HTMLElement && event.target.closest('input,textarea,[contenteditable]')) return
  const key=event.key.toLowerCase()
  if((event.ctrlKey||event.metaKey)&&!event.altKey){
    if(key==='z'||key==='y'){
      event.preventDefault()
      if(key==='y'||event.shiftKey) restore(redo,undo)
      else restore(undo,redo)
    }
    return
  }
  if(event.altKey||event.repeat) return
  if(key==='b') setTool('pencil')
  if(key==='e') setTool('eraser')
  if(key==='g') setTool('fill')
  if(event.code==='Space' && !(event.target instanceof HTMLButtonElement)){
    event.preventDefault()
    play()
  }
})

setupLighting()
bindLocale(app,english,'lumasprite-studio:language',()=>{
  setMode(normalMode)
  updateControls()
  markFrame()
  updatePlayLabel()
  get('gl-label').textContent=lighting?'WEBGL2':t('ÇEVRİMDIŞI')
  say(statusMessage)
})
queue(true)



