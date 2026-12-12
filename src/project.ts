export type Layer = { name: string; visible: boolean; builtin?: boolean }
export type Frame = { duration: number; pixels: Uint8ClampedArray<ArrayBuffer>[] }
export type Project = { width: number; height: number; layers: Layer[]; frames: Frame[] }
export type Tone = readonly [number, number, number, number]

export const palette = [
  '#18152a','#322548','#5c3a67','#93536f','#dc7763','#ffa458','#ffd184','#fff0b5',
  '#342d64','#5854a0','#8c80de','#c7b5ff','#245858','#389078','#78c9a1','#ffffff',
]

export function blank(project: Pick<Project, 'width' | 'height'>) {
  return new Uint8ClampedArray(project.width * project.height * 4)
}

export function canvas2D(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  return { canvas, ctx }
}

export function composite(project: Project, frame: number, ctx: CanvasRenderingContext2D) {
  const { width, height } = project
  ctx.clearRect(0, 0, width, height)
  const layerCanvas = canvas2D(width, height)
  for (let layer = 0; layer < project.layers.length; layer++) {
    if (!project.layers[layer].visible) continue
    layerCanvas.ctx.putImageData(new ImageData(project.frames[frame].pixels[layer], width, height), 0, 0)
    ctx.drawImage(layerCanvas.canvas, 0, 0)
  }
  return ctx.getImageData(0, 0, width, height)
}

export function tone(hex: string): Tone {
  const rgb = Number.parseInt(hex.slice(1), 16)
  return [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255, 255]
}

export function setPixel(pixels: Uint8ClampedArray, index: number, color: Tone): boolean {
  const i = index * 4
  if (pixels[i] === color[0] && pixels[i+1] === color[1] && pixels[i+2] === color[2] && pixels[i+3] === color[3]) return false
  pixels.set(color, i)
  return true
}

export function fill(pixels: Uint8ClampedArray, width: number, index: number, color: Tone): boolean {
  const i = index * 4
  const old: Tone = [pixels[i], pixels[i+1], pixels[i+2], pixels[i+3]]
  if (!setPixel(pixels, index, color)) return false
  const queue = new Int32Array(pixels.length / 4)
  queue[0] = index
  let tail = 1
  const enqueue = (cell: number) => {
    const j = cell * 4
    if (pixels[j] !== old[0] || pixels[j+1] !== old[1] || pixels[j+2] !== old[2] || pixels[j+3] !== old[3]) return
    setPixel(pixels, cell, color)
    queue[tail++] = cell
  }
  for (let head = 0; head < tail; head++) {
    const cell = queue[head]
    const x = cell % width
    if (x > 0) enqueue(cell-1)
    if (x < width-1) enqueue(cell+1)
    if (cell >= width) enqueue(cell-width)
    if (cell+width < queue.length) enqueue(cell+width)
  }
  return true
}

export function grow(project: Project, width: number, height: number) {
  if (width === project.width && height === project.height) return
  const oldWidth = project.width
  const oldHeight = project.height
  project.width = width
  project.height = height
  for (const frame of project.frames) {
    frame.pixels = frame.pixels.map(old => {
      const next = blank(project)
      for (let y = 0; y < oldHeight; y++) next.set(old.subarray(y * oldWidth * 4, (y+1) * oldWidth * 4), y * width * 4)
      return next
    })
  }
}

export function starter(): Project {
  const project: Project = { width: 48, height: 48, layers: [{ name: 'Kristal', visible: true, builtin: true }, { name: 'Parıltı', visible: true, builtin: true }], frames: [] }
  const rock = blank(project)
  const colors = ['#21182e','#513050','#824a69','#b45564','#e97866','#ffa15b','#ffcc79','#fff2bb'].map(tone)
  for (let y = 7; y <= 40; y++) {
    const limit = y < 17 ? Math.floor((y-7)*1.1)+1 : y < 24 ? 12 : Math.floor((40-y)*.76)+1
    for (let x = 24-limit; x <= 24+limit; x++) {
      const dx = x-24
      let color = 0
      if (Math.abs(dx) < limit && y > 7 && y < 40) {
        if (dx < -4 + Math.floor((y-19)/6)) color = y > 31 ? 2 : 4
        else if (dx <= 1 + Math.floor((y-15)/10)) color = y > 32 ? 4 : (y < 18 ? 6 : 5)
        else if (dx < 7 && y < 27) color = y < 18 ? 5 : 3
        else color = y > 27 ? 1 : 2
        if (y <= 16 && dx < -1 && dx > -limit+1) color = 7
        if ((x*37+y*101)%29===0) color = Math.min(7,color+1)
      }
      setPixel(rock,y*48+x,colors[color])
    }
  }
  for (const [x,y,size] of [[4,33,3],[38,31,4],[11,38,3],[34,42,2]]) {
    for (let row=0;row<size*2;row++) {
      for (let dx=0;dx<=Math.min(row,size*2-1-row)+1;dx++) {
        setPixel(rock,(y+row)*48+x+dx,colors[dx===0 || row===size*2-1 ? 0 : (dx===1 ? 4 : 2)])
      }
    }
  }
  for (let frame=0;frame<4;frame++) {
    const glow=blank(project)
    const shift = frame < 2 ? frame : 3-frame
    for (const [x,y] of [[8,17],[37,10],[42,24],[16,5],[32,38],[5,25],[37,21]]) {
      const center = (y+shift)*48+x
      setPixel(glow,center,colors[7])
      if ((x+frame)%3===0) for (const offset of [-48,-1,1,48]) setPixel(glow,center+offset,colors[4])
    }
    project.frames.push({ duration: 125, pixels: [rock.slice(),glow] })
  }
  return project
}

