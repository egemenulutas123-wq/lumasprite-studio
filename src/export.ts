import { canvas2D, composite, type Project } from './project'
import { surface, type NormalSettings } from './normal'

const crcTable = new Uint32Array(256)
for (let i=0;i<256;i++) {
  let code=i
  for(let bit=0;bit<8;bit++) code = (code>>>1)^((code&1)?0xedb88320:0)
  crcTable[i]=code
}

export function zip(entries: readonly { name: string; bytes: Uint8Array<ArrayBuffer> }[]): Blob {
  const local: BlobPart[] = []
  const central: Uint8Array<ArrayBuffer>[] = []
  const encoder = new TextEncoder()
  let offset=0
  let directoryLength=0
  for(const entry of entries) {
    const name=encoder.encode(entry.name)
    let crc=0xffffffff
    for(const byte of entry.bytes) crc=crcTable[(crc^byte)&255]^(crc>>>8)
    crc=(crc^0xffffffff)>>>0

    const file=new Uint8Array(30+name.length)
    const header=new DataView(file.buffer)
    header.setUint32(0,0x04034b50,true)
    header.setUint16(4,20,true)
    header.setUint16(6,0x800,true)
    header.setUint16(12,33,true)
    header.setUint32(14,crc,true)
    header.setUint32(18,entry.bytes.length,true)
    header.setUint32(22,entry.bytes.length,true)
    header.setUint16(26,name.length,true)
    file.set(name,30)
    local.push(file,entry.bytes)

    const record=new Uint8Array(46+name.length)
    const index=new DataView(record.buffer)
    index.setUint32(0,0x02014b50,true)
    index.setUint16(4,20,true)
    record.set(file.subarray(4,30),6)
    index.setUint32(42,offset,true)
    record.set(name,46)
    central.push(record)
    directoryLength+=record.length
    offset+=file.length+entry.bytes.length
  }
  const end=new Uint8Array(22)
  const endView=new DataView(end.buffer)
  endView.setUint32(0,0x06054b50,true)
  endView.setUint16(8,entries.length,true)
  endView.setUint16(10,entries.length,true)
  endView.setUint32(12,directoryLength,true)
  endView.setUint32(16,offset,true)
  return new Blob([...local,...central,end],{type:'application/zip'})
}

async function png(canvas: HTMLCanvasElement) {
  const blob=await new Promise<Blob>((resolve,reject) => canvas.toBlob(value => {
    if (value) resolve(value)
    else reject(new Error('PNG oluşturulamadı'))
  }, 'image/png'))
  return new Uint8Array(await blob.arrayBuffer())
}

export async function exportProject(project: Project, settings: NormalSettings) {
  const { width, height, frames } = project
  const columns = Math.min(frames.length,Math.ceil(Math.sqrt(frames.length*height/width)))
  const rows = Math.ceil(frames.length/columns)
  const atlas = canvas2D(columns*width,rows*height)
  const normals = canvas2D(atlas.canvas.width,atlas.canvas.height)
  const source = canvas2D(width,height)
  const coordinates = frames.map((frame,index) => {
    const x=(index%columns)*width
    const y=Math.floor(index/columns)*height
    const image=composite(project,index,source.ctx)
    const mapped=surface(image,settings)
    atlas.ctx.putImageData(image,x,y)
    normals.ctx.putImageData(mapped.normal,x,y)
    return { index, x, y, width, height, durationMs: frame.duration }
  })
  const [sprite,normal]=await Promise.all([png(atlas.canvas),png(normals.canvas)])
  const metadata = new TextEncoder().encode(JSON.stringify({
    version: 1,
    sprite: 'sprite-sheet.png',
    normal: 'normal-map.png',
    normalConvention: 'tangent-space +Y up',
    atlas: { width: atlas.canvas.width, height: atlas.canvas.height },
    frameSize: { width, height },
    frames: coordinates,
  },null,2))
  return zip([
    { name: 'sprite-sheet.png', bytes:sprite },
    { name: 'normal-map.png', bytes:normal },
    { name: 'frames.json', bytes:metadata },
  ])
}


