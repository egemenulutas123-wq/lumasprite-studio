import type { Surface } from './normal'

const vertex = `#version 300 es
out vec2 vUv;
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = vec2(p.x, 1.0-p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

const fragment = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 frag;
uniform sampler2D uSprite;
uniform sampler2D uNormal;
uniform sampler2D uHeight;
uniform vec2 uLight;
uniform vec2 uScale;
uniform float uRelief;
uniform float uElevation;
uniform float uSpecular;

float sampleHeight(vec2 uv) {
  if(any(lessThan(uv, vec2(0))) || any(greaterThan(uv, vec2(1)))) return 0.0;
  return texture(uHeight, uv).r * uRelief;
}
void main() {
  vec2 uv = (vUv - 0.5) / uScale + 0.5;
  if(any(lessThan(uv, vec2(0))) || any(greaterThanEqual(uv, vec2(1)))) discard;
  vec4 color = texture(uSprite, uv);
  if(color.a < 0.005) discard;
  vec3 n = normalize(texture(uNormal, uv).rgb * 2.0 - 1.0);
  float base = sampleHeight(uv);
  vec2 lightUV = (uLight - 0.5) / uScale + 0.5;
  vec2 ray = lightUV - uv;
  vec3 toLight = vec3(ray.x*uScale.x, -ray.y*uScale.y, max(uElevation-base,0.03));
  vec3 l = normalize(toLight);
  float distanceToLight = length(toLight);
  float shadow = 1.0;
  for(int i=1;i<=18;i++) {
    float t = float(i)/19.0;
    float rayZ = mix(base+0.013, uElevation, t);
    float gap = sampleHeight(uv + ray*t) - rayZ;
    shadow = min(shadow, 1.0 - smoothstep(0.0,0.035,gap)*0.82);
  }
  float attenuation = 1.0 / (0.72 + 2.1 * distanceToLight * distanceToLight);
  float diffuse = max(dot(n,l),0.0) * shadow * attenuation;
  float shiny = pow(max(dot(n,normalize(l+vec3(0.0,0.0,1.0))),0.0),28.0);
  shiny *= uSpecular * shadow * attenuation * step(0.001,diffuse);
  vec3 linearColor = pow(color.rgb, vec3(2.2));
  vec3 result = linearColor * (0.25 + diffuse * vec3(1.13,0.98,0.83)) + shiny * vec3(1.0,0.84,0.66);
  frag = vec4(pow(max(result,0.0),vec3(1.0/2.2)), color.a);
}`

function compile(gl: WebGL2RenderingContext, stage: number, source: string) {
  const shader = gl.createShader(stage)!
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader)
    gl.deleteShader(shader)
    throw new Error(log || 'Shader derlenemedi')
  }
  return shader
}

export class Lighting {
  readonly gl: WebGL2RenderingContext
  private readonly textures: WebGLTexture[]
  private readonly uniforms: Record<string, WebGLUniformLocation | null> = {}
  private ratio = 1
  private readonly program: WebGLProgram

  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true })
    if (!gl) throw new Error('WebGL2 bu tarayıcıda kullanılamıyor')
    this.gl = gl
    const program = gl.createProgram()!
    this.program = program
    const vertexShader = compile(gl, gl.VERTEX_SHADER, vertex)
    const fragmentShader = compile(gl, gl.FRAGMENT_SHADER, fragment)
    gl.attachShader(program, vertexShader)
    gl.attachShader(program, fragmentShader)
    gl.linkProgram(program)
    gl.deleteShader(vertexShader)
    gl.deleteShader(fragmentShader)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'Shader bağlanamadı')
    gl.useProgram(program)
    gl.bindVertexArray(gl.createVertexArray())
    this.textures = ['uSprite','uNormal','uHeight'].map((name, index) => {
      const texture = gl.createTexture()!
      gl.activeTexture(gl.TEXTURE0 + index)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.uniform1i(gl.getUniformLocation(program,name),index)
      return texture
    })
    for (const name of ['uLight','uScale','uRelief','uElevation','uSpecular']) {
      this.uniforms[name] = gl.getUniformLocation(program,name)
    }
  }

  update(image: ImageData, surface: Surface) {
    const gl = this.gl
    this.ratio = image.width/image.height
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
    for (let i=0;i<this.textures.length;i++) {
      gl.activeTexture(gl.TEXTURE0+i)
      gl.bindTexture(gl.TEXTURE_2D,this.textures[i])
      if (i === 2) {
        gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,image.width,image.height,0,gl.RED,gl.UNSIGNED_BYTE,surface.height)
      } else {
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,image.width,image.height,0,gl.RGBA,gl.UNSIGNED_BYTE,i===0?image.data:surface.normal.data)
      }
    }
  }

  draw(x: number, y: number, elevation: number, specular: number, depth: number) {
    const { gl, uniforms } = this
    const width = this.canvas.width
    const height = this.canvas.height
    const fraction = Math.min(.76, .76*width/(height*this.ratio))
    gl.viewport(0,0,width,height)
    gl.clearColor(0,0,0,0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.useProgram(this.program)
    gl.uniform2f(uniforms.uLight,x,y)
    gl.uniform2f(uniforms.uScale,fraction*this.ratio*height/width,fraction)
    gl.uniform1f(uniforms.uElevation,elevation)
    gl.uniform1f(uniforms.uSpecular,specular)
    gl.uniform1f(uniforms.uRelief, Math.min(.34,depth*.042))
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
}

