export interface NormalSettings { depth: number; softness: number; sharpness: number }
export interface Surface { normal: ImageData; height: Uint8Array<ArrayBuffer> }

export function surface(image: ImageData, settings: NormalSettings): Surface {
  const { width, height, data } = image
  const count = width * height
  const heights = new Float32Array(count)
  const smooth = new Float32Array(count)
  const radius = Math.round(settings.softness)
  for (let i = 0; i < count; i++) {
    const p = i * 4
    const lum = (data[p] * .2126 + data[p+1] * .7152 + data[p+2] * .0722) / 255
    heights[i] = (data[p+3] / 255) * (.32 + lum * .68)
  }
  const span = radius * 2 + 1
  for (let y=0; y<height; y++) {
    for (let x=0; x<width; x++) {
      let sum = 0
      for (let offset=-radius; offset<=radius; offset++) {
        sum += heights[y * width + Math.min(width-1, Math.max(0,x+offset))]
      }
      smooth[y*width+x] = sum / span
    }
  }
  const field = new Float32Array(count)
  const relief = new Uint8Array(count)
  for (let y=0; y<height; y++) {
    for (let x=0; x<width; x++) {
      let sum = 0
      for (let offset=-radius; offset<=radius; offset++) {
        sum += smooth[Math.min(height-1,Math.max(0,y+offset))*width+x]
      }
      const i = y*width+x
      field[i] = (sum/span)*(1-settings.sharpness) + heights[i]*settings.sharpness
      relief[i] = Math.round(field[i]*255)
    }
  }
  const normal = new ImageData(width,height)
  for (let y=0; y<height; y++) {
    const top = Math.max(0,y-1)*width
    const middle = y*width
    const bottom = Math.min(height-1,y+1)*width
    for(let x=0;x<width;x++) {
      const left = Math.max(0,x-1)
      const right = Math.min(width-1,x+1)
      const dx = field[top+right]+2*field[middle+right]+field[bottom+right]-field[top+left]-2*field[middle+left]-field[bottom+left]
      const dy = field[bottom+left]+2*field[bottom+x]+field[bottom+right]-field[top+left]-2*field[top+x]-field[top+right]
      // +Y points up in tangent space while image rows increase downwards.
      const nx = -dx * settings.depth * .25
      const ny = dy * settings.depth * .25
      const length = Math.hypot(nx,ny,1)
      const p = (middle+x)*4
      normal.data[p] = (nx/length*.5+.5)*255
      normal.data[p+1] = (ny/length*.5+.5)*255
      normal.data[p+2] = (1/length*.5+.5)*255
      normal.data[p+3] = data[p+3]
    }
  }
  return { normal, height: relief }
}

