import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const root = new URL('../dist/', import.meta.url)
const target = resolve(process.env.LUMA_WORK_DIR ?? tmpdir())
await mkdir(target, { recursive: true })
const work = await mkdtemp(join(target, 'lumasprite-'))
const downloads = join(work, 'downloads')
await mkdir(downloads)
const chromePath = process.env.CHROME_PATH ?? (process.platform === 'win32'
  ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : 'google-chrome')
const files = await readdir(new URL('assets/',root))
const routes = new Set(['/','/index.html',...files.map(file=>'/assets/'+file)])
const server = createServer(async (req,res)=>{
  if(!routes.has(req.url)){res.writeHead(404).end();return}
  const path=req.url==='/'?'index.html':req.url.slice(1)
  try{
    const mime=path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':'text/html'
    res.writeHead(200,{'Content-Type':mime}).end(await readFile(new URL(path,root)))
  }catch{res.end()}
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const chrome = spawn(chromePath, [
  '--headless','--no-first-run','--disable-background-networking','--remote-debugging-port=0',
  '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
  '--user-data-dir='+join(work,'profile'),'about:blank',
],{stdio:'ignore',windowsHide:true})
let chromeError
chrome.on('error',error=>{chromeError=error})
let ws
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
try{
  let port
  for(let i=0;i<150&&!port;i++){
    if(chromeError) throw chromeError
    if(chrome.exitCode!==null) throw Error('Chrome exited before DevTools was available')
    await wait(100)
    try{port=(await readFile(join(work,'profile','DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]}catch{}
  }
  assert.ok(port,'Chrome DevTools port')
  const [page]=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()
  ws=new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject})
  const pending=new Map()
  let id=0
  ws.onmessage=event=>{
    const message=JSON.parse(event.data)
    const commands=pending.get(message.id)
    if(commands){
      pending.delete(message.id)
      if(message.error) commands.reject(Error(message.error.message))
      else commands.resolve(message.result)
    }
  }
  const send=(method,params={})=>new Promise((resolve,reject)=>{
    pending.set(++id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))
  })
  const js=async expression=>{
    const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})
    if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description??result.exceptionDetails.text)
    return result.result.value
  }
  const settle=()=>js('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))')
  const click=id=>js('document.getElementById('+JSON.stringify(id)+').click()')
  const setRange=(id,value)=>js(`(()=>{const e=document.getElementById(${JSON.stringify(id)});e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('input'));})()`)
  const pointer=async (selector,x,y,press=false)=>{
    const point=await js(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.left+r.width*${x},y:r.top+r.height*${y}}})()`)
    if(press){
      await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point})
      await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point})
    }else await send('Input.dispatchMouseEvent',{type:'mouseMoved',...point})
  }
  const alpha=(selector,x,y)=>js(`document.querySelector(${JSON.stringify(selector)}).getContext('2d').getImageData(${x},${y},1,1).data[3]`)
  const glSnapshot=()=>js(`(()=>{
    const c=document.getElementById('lighting'),gl=c.getContext('webgl2'),rgba=new Uint8Array(c.width*c.height*4)
    gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
    let hash=2166136261,visible=0,energy=0
    for(let i=0;i<rgba.length;i+=4){
      if(rgba[i+3]){visible++;energy+=rgba[i]+rgba[i+1]+rgba[i+2]}
      for(let k=0;k<4;k++)hash=Math.imul(hash^rgba[i+k],16777619)
    }
    return {hash,visible,energy,error:gl.getError()}
  })()`)
  const capture=async name=>{
    if(process.env.LUMA_SCREENSHOT_DIR){
      await mkdir(process.env.LUMA_SCREENSHOT_DIR,{recursive:true})
      const shot=await send('Page.captureScreenshot',{format:'png'})
      await writeFile(join(process.env.LUMA_SCREENSHOT_DIR,name+'.png'),Buffer.from(shot.data,'base64'))
    }
  }

  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1070,deviceScaleFactor:1,mobile:false})
  await send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:downloads})
  await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/'})
  for(let i=0;i<100;i++){if(await js('!!document.querySelector("#gl-label")'))break;await wait(100)}
  await settle()
  assert.equal(await js('document.querySelector("#gl-label").textContent'),'WEBGL2')
  const lightA=await glSnapshot()
  assert.equal(lightA.error,0)
  assert.ok(lightA.visible>5000)
  await capture('lumasprite-studio')
  await pointer('#lighting',.73,.58)
  const lightB=await glSnapshot()
  assert.equal(lightB.error,0)
  assert.notEqual(lightA.hash,lightB.hash)
  await setRange('specular',0)
  const matte=await glSnapshot()
  await setRange('specular',100)
  const glossy=await glSnapshot()
  assert.ok(glossy.energy>matte.energy,'Specular increases rendered energy')
  await setRange('elevation',.08)
  const low=await glSnapshot()
  const unshadowed=await js(`(()=>{
    const c=document.getElementById('lighting'),gl=c.getContext('webgl2')
    const original=gl.getParameter(gl.CURRENT_PROGRAM)
    const shaders=gl.getAttachedShaders(original)
    const vertex=shaders.find(s=>gl.getShaderParameter(s,gl.SHADER_TYPE)===gl.VERTEX_SHADER)
    const fragment=shaders.find(s=>gl.getShaderParameter(s,gl.SHADER_TYPE)===gl.FRAGMENT_SHADER)
    const flat=gl.createShader(gl.FRAGMENT_SHADER)
    const source=gl.getShaderSource(fragment)
    if(!source.includes('float attenuation')) throw Error('Shadow test insertion point missing')
    gl.shaderSource(flat,source.replace('float attenuation','shadow = 1.0; float attenuation'))
    gl.compileShader(flat)
    if(!gl.getShaderParameter(flat,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(flat))
    const variant=gl.createProgram()
    gl.attachShader(variant,vertex)
    gl.attachShader(variant,flat)
    gl.linkProgram(variant)
    if(!gl.getProgramParameter(variant,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(variant))
    gl.useProgram(variant)
    for(const [i,name] of ['uSprite','uNormal','uHeight'].entries())gl.uniform1i(gl.getUniformLocation(variant,name),i)
    for(const name of ['uLight','uScale'])gl.uniform2fv(gl.getUniformLocation(variant,name),gl.getUniform(original,gl.getUniformLocation(original,name)))
    for(const name of ['uRelief','uElevation','uSpecular'])gl.uniform1f(gl.getUniformLocation(variant,name),gl.getUniform(original,gl.getUniformLocation(original,name)))
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLES,0,3)
    const pixels=new Uint8Array(c.width*c.height*4)
    gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    let energy=0
    for(let i=0;i<pixels.length;i+=4)if(pixels[i+3])energy+=pixels[i]+pixels[i+1]+pixels[i+2]
    gl.useProgram(original)
    gl.deleteProgram(variant)
    gl.deleteShader(flat)
    return {energy,error:gl.getError()}
  })()`)
  assert.equal(unshadowed.error,0)
  assert.ok(unshadowed.energy>low.energy,'Height ray occlusion darkens the fragment output')
  await setRange('elevation',.74)
  const high=await glSnapshot()
  assert.equal(low.error|high.error,0)
  assert.notEqual(low.hash,high.hash)
  await click('mode-normal')
  assert.equal(await js('document.querySelector("#normal").hidden'),false)
  await capture('lumasprite-normal')
  const normal=()=>js('document.querySelector("#normal").toDataURL()')
  const steep=await normal()
  await setRange('depth',0)
  await settle()
  const flat=await normal()
  assert.notEqual(steep,flat)
  assert.deepEqual(await js('Array.from(document.querySelector("#normal").getContext("2d").getImageData(24,20,1,1).data)'),[128,128,255,255])
  await setRange('depth',4.4)
  await setRange('softness',4)
  await setRange('sharpness',0)
  await settle()
  const blurred=await normal()
  assert.notEqual(blurred,steep)
  await setRange('sharpness',100)
  await settle()
  assert.notEqual(await normal(),blurred)
  await setRange('sharpness',65)
  await setRange('softness',1)

  await click('mirror-x')
  await click('mirror-y')
  await pointer('#editor',2.5/48,2.5/48,true)
  await settle()
  for(const [x,y] of [[2,2],[45,2],[2,45],[45,45]])assert.equal(await alpha('#editor',x,y),255)
  await click('undo')
  await settle()
  assert.equal(await alpha('#editor',2,2),0)
  await click('redo')
  await settle()
  assert.equal(await alpha('#editor',45,45),255)
  await js('document.querySelector("[data-tool=eraser]").click()')
  await pointer('#editor',2.5/48,2.5/48,true)
  await settle()
  assert.equal(await alpha('#editor',45,45),0)
  await click('layer-add')
  assert.equal(await js('document.querySelectorAll(".layer-row").length'),3)
  await click('frame-add')
  await settle()
  assert.equal(await js('document.querySelectorAll(".frame").length'),5)
  assert.equal(await alpha('#editor',20,20),0)
  await js('document.querySelector("[data-tool=fill]").click()')
  await pointer('#editor',.4,.4,true)
  await settle()
  assert.equal(await alpha('#editor',20,20),255)
  await js('document.querySelector(".layer-row .icon-button").click()')
  await settle()
  assert.equal(await alpha('#editor',20,20),0)
  await click('undo')
  await click('frame-copy')
  await settle()
  assert.equal(await js('document.querySelectorAll(".frame").length'),6)
  assert.equal(await alpha('#editor',20,20),255)
  const current=()=>js('document.querySelector(".frame.current").dataset.frame')
  const selected=await current()
  await click('play')
  for(let i=0;i<25;i++){if(await current()!==selected)break;await wait(50)}
  assert.notEqual(await current(),selected)
  await click('play')
  assert.equal(await current(),selected)

  const imported=Buffer.from(await js(`(()=>{
    const c=document.createElement('canvas');c.width=50;c.height=12
    const ctx=c.getContext('2d');ctx.fillStyle='#22ccee';ctx.fillRect(49,0,1,1);return c.toDataURL().split(',')[1]
  })()`),'base64')
  const pngPath=join(work,'incoming.png')
  await writeFile(pngPath,imported)
  const document=await send('DOM.getDocument')
  const node=await send('DOM.querySelector',{nodeId:document.root.nodeId,selector:'#file'})
  await send('DOM.setFileInputFiles',{nodeId:node.nodeId,files:[pngPath]})
  for(let i=0;i<30;i++){if(await js('document.querySelector("#editor").width')===50)break;await wait(70)}
  assert.equal(await js('document.querySelector("#editor").width'),50)
  assert.equal(await alpha('#editor',49,0),255)
  await js('(()=>{const input=document.querySelector("#duration");input.value=180;input.dispatchEvent(new Event("change"))})()')
  await click('export')
  let archive
  for(let i=0;i<75;i++){
    try{archive=await readFile(join(downloads,'lumasprite-export.zip'));break}catch{await wait(100)}
  }
  assert.ok(archive,'ZIP download')
  const members=verifyZip(archive)
  assert.deepEqual([...members.keys()],['sprite-sheet.png','normal-map.png','frames.json'])
  const meta=JSON.parse(members.get('frames.json').toString('utf8'))
  const pngs=[members.get('sprite-sheet.png'),members.get('normal-map.png')]
  assert.equal(meta.frames.length,6)
  assert.equal(meta.frames[Number(selected)].durationMs,180)
  assert.equal(meta.normalConvention,'tangent-space +Y up')
  for(const png of pngs){
    assert.equal(png.subarray(1,4).toString(),'PNG')
    assert.equal(png.readUInt32BE(16),meta.atlas.width)
    assert.equal(png.readUInt32BE(20),meta.atlas.height)
  }
  for(const [index,cell] of meta.frames.entries()){
    assert.deepEqual([cell.index,cell.width,cell.height],[index,50,48])
    assert.equal(cell.x,index%(meta.atlas.width/50)*50)
    assert.equal(cell.y,Math.floor(index/(meta.atlas.width/50))*48)
  }
  const drawn=meta.frames[Number(selected)]
  const pngInfo=await js(`(async()=>{
    const data=[]
    for(const encoded of ${JSON.stringify(pngs.map(png=>png.toString('base64')))}){
      const image=await createImageBitmap(await (await fetch('data:image/png;base64,'+encoded)).blob())
      const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height
      const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0)
      data.push(ctx.getImageData(0,0,image.width,image.height).data)
    }
    let alphaMatch=true
    for(let i=3;i<data[0].length;i+=4)alphaMatch&&=data[0][i]===data[1][i]
    const p=(${drawn.y}*${meta.atlas.width}+${drawn.x+49})*4
    return {alphaMatch,pixel:Array.from(data[0].slice(p,p+4)),normal:Array.from(data[1].slice(p,p+4))}
  })()`)
  assert.equal(pngInfo.alphaMatch,true)
  assert.deepEqual(pngInfo.pixel,[34,204,238,255])
  assert.equal(pngInfo.normal[3],255)
  assert.ok(pngInfo.normal[2]>128)

  await click('new-project')
  await js('document.querySelector("#new-form").requestSubmit()')
  await settle()
  assert.equal(await js('document.querySelectorAll(".frame").length'),1)
  assert.equal(await alpha('#editor',24,24),0)
  await click('undo')
  await settle()
  assert.equal(await js('document.querySelector("#editor").width'),50)
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
  assert.ok(await js('document.documentElement.scrollWidth<=innerWidth'))
  console.log('PASS: WebGL2 shader and lighting, Sobel controls, editing, history, playback, PNG import, ZIP/CRC, both decoded atlases, frame metadata and responsive layout')
}finally{
  ws?.close()
  chrome.kill()
  server.close()
  console.log('Test files:', work)
}

function verifyZip(buffer){
  const archive=new Map()
  const end=buffer.length-22
  assert.equal(buffer.readUInt32LE(end),0x06054b50)
  const count=buffer.readUInt16LE(end+10)
  let index=buffer.readUInt32LE(end+16)
  for(let i=0;i<count;i++){
    assert.equal(buffer.readUInt32LE(index),0x02014b50)
    const nameLength=buffer.readUInt16LE(index+28)
    const name=buffer.subarray(index+46,index+46+nameLength).toString('utf8')
    const offset=buffer.readUInt32LE(index+42)
    const size=buffer.readUInt32LE(index+24)
    assert.equal(buffer.readUInt32LE(offset),0x04034b50)
    assert.equal(buffer.readUInt16LE(index+10),0)
    assert.equal(buffer.subarray(offset+30,offset+30+nameLength).toString('utf8'),name)
    const data=buffer.subarray(offset+30+nameLength,offset+30+nameLength+size)
    let crc=0xffffffff
    for(const byte of data){
      crc^=byte
      for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
    }
    assert.equal((crc^0xffffffff)>>>0,buffer.readUInt32LE(index+16))
    assert.equal(buffer.readUInt32LE(offset+14),buffer.readUInt32LE(index+16))
    archive.set(name,data)
    index+=46+nameLength
  }
  assert.equal(index,end)
  return archive
}


