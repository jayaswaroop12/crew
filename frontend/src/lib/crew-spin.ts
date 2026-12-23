// The spinning 3D friends and phones. It uses WebGL2, the browser's own 3D drawing, without a library.
// The browser downloads this file only when a 3D scene appears on the screen (see spin-scene.tsx).
import { colours, phonePictures, pictureFonts } from '@/lib/crew-spin-pictures'
import { cross, dot, normalize, PHONE_HEIGHT, PHONE_WIDTH, shapes, subtract, type ShapeName, type Vec3 } from '@/lib/crew-spin-shapes'
import { wrap } from '@/lib/motion'
import { DRAW_NOW } from '@/lib/photo'
import type { Theme } from '@/lib/themes'

/** What the scene shows at one moment. The page decides it, and the scene asks for it before every picture. */
export type Look = {
  /** Which friend or phone stands in front. 1.5 is halfway between number 1 and number 2. */
  at: number
  /** Where it stands in the scene: 0 is left or top, 1 is right or bottom. */
  x: number
  y: number
  /** 1 fills the height of the scene. */
  size: number
  /** Phones: 1 lets the phones beside it look in from the sides. */
  open?: number
  /** Phones: 1 is one more full turn. */
  turn?: number
  /** Friends: from 0 to 1 is one jump for joy. */
  joy?: number
}
export type SpinOptions = { kind: 'phones' | 'friends'; look: () => Look }
export type Spin = {
  /** Something has moved: draw again, and stay awake for a while. */
  wake: () => void
  destroy: () => void
}

const REST_AFTER = 5 // seconds without a movement; then the friends stand still and save battery

// ---- 4x4 matrices: they turn 3D positions into places on the screen ----

function multiply(a: number[], b: number[]) {
  const result: number[] = []
  for (let column = 0; column < 4; column++) {
    for (let row = 0; row < 4; row++) {
      let sum = 0
      for (let k = 0; k < 4; k++) sum += a[k * 4 + row] * b[column * 4 + k]
      result.push(sum)
    }
  }
  return result
}

/** The camera stands at `eye` and looks at `target`. */
function camera(eye: Vec3, target: Vec3) {
  const z = normalize(subtract(eye, target))
  const x = normalize(cross([0, 1, 0], z))
  const y = cross(z, x)
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]
}

/** Things that are further away look smaller. */
const perspective = (zoom: number, aspect: number, near: number, far: number) =>
  [zoom / aspect, 0, 0, 0, 0, zoom, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]

/** Turns by an angle around x, y and z. */
function rotation([x, y, z]: Vec3) {
  const [a, b, c, d, e, f] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)]
  return [c * e + d * b * f, a * f, -d * e + c * b * f, -c * f + d * b * e, a * e, d * f + c * b * e, d * a, -b, c * a]
}
const NO_ROTATION = [1, 0, 0, 0, 1, 0, 0, 0, 1]

/** "#ff8800" as red, green and blue from 0 to 1, for the light calculation. */
const light = (hex: string) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2) as Vec3

const PINK = light('#D794BC')
const ORANGE = light('#F47A52')
const YELLOW = light('#F2AC45')
const GREEN = light('#8BE08F')
const FRIENDS = [PINK, ORANGE, YELLOW, GREEN]
const PAPER = light('#FFF1D2')
const GOLD = light('#F2B63A')
const WOOD = light('#7A4B2C')
const DARK = light('#15110F')
const themeLight = Object.fromEntries(
  Object.entries(colours).map(([theme, { accent, body }]) => [theme, { accent: light(accent), body: light(body) }]),
) as Record<Theme, { accent: Vec3; body: Vec3 }>

// ---- shaders: two small programs for the graphics card. The first places every corner, the second colours every pixel ----

const PLACE = `#version 300 es
in vec3 p; in vec3 n; in vec2 a;
uniform mat4 uCamera; uniform vec3 uSize, uAt, uGroupAt; uniform mat3 uTurn, uGroupTurn;
out vec3 N, W; out vec2 U;
void main() {
  vec3 l = uTurn * (p * uSize) + uAt;
  vec3 w = uGroupTurn * l + uGroupAt;
  W = w; N = uGroupTurn * (uTurn * (n / uSize)); U = a;
  gl_Position = uCamera * vec4(w, 1.);
}`

const COLOUR = `#version 300 es
precision highp float;
in vec3 N, W; in vec2 U; out vec4 o;
uniform vec3 uColour, uEye, uAccent; uniform float uHasPicture, uGloss; uniform sampler2D uPicture;
void main() {
  vec3 n = normalize(N), v = normalize(uEye - W), c = uColour;
  if (uHasPicture > .5) c = pow(texture(uPicture, U).rgb, vec3(2.2));
  vec3 lamp = normalize(vec3(-.55, .8, .9));
  vec3 l = mix(vec3(.42, .38, .4), vec3(.66, .66, .64), n.y * .5 + .5) + vec3(.9, .85, .78) * max(dot(n, lamp), 0.);
  vec3 r = reflect(-v, n);
  float shine = smoothstep(.45, .62, r.x) * smoothstep(.95, .75, r.x) * .55 + smoothstep(-.62, -.74, r.x) * smoothstep(-.96, -.86, r.x) * .35;
  float edge = pow(1. - max(dot(n, v), 0.), 3.);
  vec3 h = normalize(lamp + v);
  c = c * l + uGloss * (shine * vec3(.55) * (.35 + edge) + pow(max(dot(n, h), 0.), 70.) * .5) + edge * .16 * uAccent;
  c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14);
  o = vec4(pow(clamp(c, 0., 1.), vec3(.4545)), 1.);
}`

function buildProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, PLACE], [gl.FRAGMENT_SHADER, COLOUR]] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  const inputs = ['p', 'n', 'a']
  inputs.forEach((name, i) => gl.bindAttribLocation(program, i, name))
  gl.linkProgram(program)
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null
}

function upload(gl: WebGL2RenderingContext, name: ShapeName) {
  const shape: { corners: number[]; uv?: number[] } = shapes[name]
  const vertices = gl.createVertexArray()
  gl.bindVertexArray(vertices)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shape.corners), gl.STATIC_DRAW)
  for (const i of [0, 1]) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12)
  }
  if (shape.uv) {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shape.uv), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(2)
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0)
  }
  return { vertices, count: shape.corners.length / 6 }
}

function uploadPicture(gl: WebGL2RenderingContext, picture: HTMLCanvasElement) {
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
  gl.generateMipmap(gl.TEXTURE_2D) // smaller copies, so that small text does not flicker
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  const sharper = gl.getExtension('EXT_texture_filter_anisotropic')
  if (sharper) gl.texParameteri(gl.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, 8)
  return texture
}

type Part = { at?: Vec3; size?: number | Vec3; turn?: Vec3; colour?: Vec3; gloss?: number; picture?: WebGLTexture }

/** What each of the five friends looks like, in the order of the menu. Two small friends always stand beside it. */
const cast: { colour: Vec3; carries: 'partyHat' | 'balloons' | 'sign' | 'coins' | 'crown'; small: [Vec3, Vec3] }[] = [
  { colour: PINK, carries: 'partyHat', small: [ORANGE, YELLOW] },
  { colour: PINK, carries: 'balloons', small: [GREEN, ORANGE] },
  { colour: ORANGE, carries: 'sign', small: [YELLOW, GREEN] },
  { colour: YELLOW, carries: 'coins', small: [GREEN, PINK] },
  { colour: GREEN, carries: 'crown', small: [PINK, ORANGE] },
]
const FRIEND_SIZE = 1.5
const phoneThemes: Theme[] = ['sage', 'blue', 'olive', 'rose']

/** Puts a 3D scene into `host`. Gives back null when this browser cannot draw it; the page works without it. */
export function mountSpin(host: HTMLElement, { kind, look }: SpinOptions): Spin | null {
  const canvas = document.createElement('canvas')
  canvas.className = 'absolute inset-0 size-full'
  const gl = canvas.getContext('webgl2', { antialias: true })
  const program = gl && buildProgram(gl)
  if (!gl || !program) return null

  gl.useProgram(program)
  gl.enable(gl.DEPTH_TEST)
  const place = (name: string) => gl.getUniformLocation(program, name)
  const uniform = {
    camera: place('uCamera'),
    size: place('uSize'),
    at: place('uAt'),
    turn: place('uTurn'),
    groupAt: place('uGroupAt'),
    groupTurn: place('uGroupTurn'),
    colour: place('uColour'),
    eye: place('uEye'),
    accent: place('uAccent'),
    hasPicture: place('uHasPicture'),
    gloss: place('uGloss'),
  }
  const meshes = new Map((Object.keys(shapes) as ShapeName[]).map((name) => [name, upload(gl, name)]))
  const pictures = new Map<Theme, { screen: WebGLTexture; back: WebGLTexture }>()

  const lessMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let time = 0 // real seconds
  let restAt = REST_AFTER
  let energy = 1 // 1 awake, 0 resting
  let clock = 0 // the time of the friends: it slows down and stops when they rest
  let pointer = { x: 0, y: 0 }
  let lean = { x: 0, y: 0 } // follows the pointer softly
  let visible = false
  let frame = 0
  let lastFrame = 0

  // ---- drawing ----
  let groupTurn = NO_ROTATION
  let groupAt: Vec3 = [0, 0, 0]

  function draw(name: ShapeName, { at = [0, 0, 0], size = 1, turn, colour = DARK, gloss = 0.6, picture }: Part = {}) {
    const mesh = meshes.get(name)
    const scale = typeof size === 'number' ? [size, size, size] : size
    if (!gl || !mesh) return
    gl.uniform3fv(uniform.size, scale)
    gl.uniform3fv(uniform.at, at)
    gl.uniformMatrix3fv(uniform.turn, false, turn ? rotation(turn) : NO_ROTATION)
    gl.uniformMatrix3fv(uniform.groupTurn, false, groupTurn)
    gl.uniform3fv(uniform.groupAt, groupAt)
    gl.uniform1f(uniform.hasPicture, picture ? 1 : 0)
    gl.uniform1f(uniform.gloss, gloss)
    gl.uniform3fv(uniform.colour, colour)
    if (picture) gl.bindTexture(gl.TEXTURE_2D, picture)
    gl.bindVertexArray(mesh.vertices)
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count)
  }

  function drawFriend(at: Vec3, size: number, turn: number, colour: Vec3, blink = false) {
    draw('friend', { at, size, turn: [0, turn, 0], colour })
    const c = Math.cos(turn)
    const s = Math.sin(turn)
    for (const x of [-0.095, 0.095]) {
      draw('ball', {
        at: [at[0] + x * size * c + 0.243 * size * s, at[1] + 1.02 * size, at[2] - x * size * s + 0.243 * size * c],
        size: [0.036 * size, 0.05 * size * (blink ? 0.15 : 1), 0.036 * size],
        turn: [0, turn, 0],
        gloss: 0.4,
      })
    }
  }

  /** Eyes close for a moment now and then, but never while the friends rest. */
  const blinks = (offset = 0) => energy > 0.5 && Math.sin(clock * 1.3 + offset) > 0.985

  function drawThing(name: (typeof cast)[number]['carries']) {
    const size = FRIEND_SIZE
    if (name === 'partyHat') {
      draw('partyHat', { at: [0, 1.2 * size, 0], size, colour: PAPER })
      draw('ball', { at: [0, 1.72 * size, 0], size: 0.1 * size, colour: ORANGE })
    } else if (name === 'balloons') {
      const balloons: [number, number, number, Vec3][] = [
        [0.98, 2.1, 0.1, YELLOW],
        [1.32, 1.72, 0.3, GREEN],
        [0.78, 1.55, 0.5, ORANGE],
      ]
      balloons.forEach(([left, height, z, colour], i) => {
        const x = left + Math.sin(clock + i) * 0.03
        const y = height + Math.sin(clock * 1.4 + i * 2) * 0.06
        draw('ball', { at: [x, y, z], size: [0.3, 0.36, 0.3], colour, gloss: 1 })
        draw('ball', { at: [x, y - 0.38, z], size: 0.05, colour })
        const string: Vec3 = [(x + 0.62) / 2 + 0.1, y - 1.12, z]
        draw('post', { at: string, size: [0.25, 0.62, 0.25], turn: [0, 0, (0.7 - x) * 0.5], colour: PAPER })
      })
    } else if (name === 'sign') {
      const slant: Vec3 = [0, 0, -0.1]
      draw('post', { at: [0.86, 0.42, 0.42], turn: slant, colour: WOOD })
      draw('sign', { at: [0.98, 1.72, 0.42], turn: slant, colour: PAPER })
      const bars = [0.16, 0.3, 0.44]
      bars.forEach((full, i) => {
        const height = full * (0.85 + 0.15 * Math.sin(clock * 1.6 + i * 1.7)) // the votes go up and down a little
        const at: Vec3 = [0.98 + (i - 1) * 0.2, 1.55 + height / 2, 0.475]
        draw('sign', { at, size: [0.14, height * 1.1, 0.3], turn: slant, colour: FRIENDS[i] })
      })
    } else if (name === 'coins') {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + clock * 0.8
        const y = 0.55 + Math.sin(a * 2 + clock) * 0.22
        draw('coin', { at: [Math.cos(a) * 1.05, y, Math.sin(a) * 1.05], size: 0.8, turn: [Math.PI / 2, a, 0], colour: GOLD, gloss: 1 })
      }
    } else {
      draw('band', { at: [0, 1.19 * size, 0], size, colour: GOLD, gloss: 1 })
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3
        draw('spike', { at: [Math.cos(a) * 0.23 * size, 1.31 * size, Math.sin(a) * 0.23 * size], size, colour: GOLD, gloss: 1 })
      }
    }
  }

  /** Five friends stand in a big circle. The circle turns until the right one is in front of us. */
  function drawFriends({ at, joy = 0 }: Look, radius: number) {
    cast.forEach(({ colour, carries, small }, i) => {
      const away = wrap(i - at, cast.length) // 0: in front of us, 1: one place to the right
      if (Math.abs(away) > 1.02) return
      const angle = (away * Math.PI * 2) / cast.length
      const x = Math.sin(angle) * radius
      const z = (Math.cos(angle) - 1) * radius
      const walking = Math.abs(Math.sin(Math.PI * away)) // 0 in its place, 1 on the way
      const hop = walking * 0.4 + Math.sin(Math.PI * joy) * 0.55 + Math.sin(clock * 1.5) * 0.03
      gl?.uniform3fv(uniform.accent, colour)
      groupTurn = rotation([
        lean.y * 0.15,
        (away + joy) * Math.PI * 2 + lean.x * 0.5 + Math.sin(clock * 0.8) * 0.16,
        walking * Math.sign(away) * -0.12,
      ])
      groupAt = [x, -1.02 + hop, z]
      drawFriend([0, 0, 0], FRIEND_SIZE, 0, colour, blinks())
      drawThing(carries)

      groupTurn = NO_ROTATION
      groupAt = [0, 0, 0]
      const places = [
        [-1.12, -0.5, 0.72],
        [1.15, -0.35, 0.6],
      ]
      places.forEach(([side, depth, size], j) => {
        const jump = Math.max(0, Math.sin(clock * 2.2 + j * 2)) ** 6 * 0.16 * energy
        const cheer = Math.max(0, Math.sin(Math.PI * Math.min(1, joy * 1.25 - j * 0.12))) * 0.45
        const step = Math.abs(Math.sin(Math.PI * away * 2)) * 0.2
        const where: Vec3 = [x + side, -1.05 + jump + cheer + step, z + depth]
        drawFriend(where, size, side * -0.3 + away * Math.PI * 2, small[j])
      })
    })
  }

  function drawPhone(theme: Theme, angle: number) {
    const { accent, body } = themeLight[theme]
    gl?.uniform3fv(uniform.accent, accent)
    draw('phone', { colour: body, gloss: 1 })
    draw('button', { at: [PHONE_WIDTH / 2 + 0.005, 0.55, 0], colour: accent })
    draw('button', { at: [-PHONE_WIDTH / 2 - 0.005, 0.75, 0], size: [1, 0.7, 1], colour: body })
    draw('button', { at: [-PHONE_WIDTH / 2 - 0.005, 0.38, 0], size: [1, 0.7, 1], colour: body })
    const facing = Math.cos(angle) // 1: we see the screen, -1: we see the back
    const picture = pictures.get(theme)
    if (facing > -0.35) {
      draw('screen', { gloss: 0.35, picture: picture?.screen })
      draw('camera', { at: [0, PHONE_HEIGHT / 2 - 0.2, 0.108], gloss: 0.3 })
    }
    if (facing < 0.35) {
      draw('back', { gloss: 0.8, picture: picture?.back })
      for (const y of [1.28, 0.86]) {
        draw('lens', { at: [0.42, y, -0.1], turn: [-Math.PI / 2, 0, 0], colour: accent })
        draw('lens', { at: [0.42, y, -0.135], size: 0.66, turn: [-Math.PI / 2, 0, 0], gloss: 1 })
      }
      draw('ball', { at: [0.06, 1.28, -0.1], size: 0.07, colour: GOLD })
    }
  }

  /** Four phones, one for each theme, in a circle too. Four small friends circle around the one in front. */
  function drawPhones({ at, open = 0, turn = 0 }: Look, narrow: boolean) {
    phoneThemes.forEach((theme, i) => {
      const away = i - at
      if (Math.abs(away) > 1.05 || (Math.abs(away) > 0.98 && open < 0.02)) return
      const radius = 13.5 - open * 2
      const angle = (away + turn) * Math.PI * 2 - away * 0.5 - 0.16 + Math.sin(clock * 0.8) * 0.1 + lean.x * 0.35
      groupTurn = rotation([lean.y * 0.22 + 0.04, angle, -0.05 - Math.sin(Math.PI * away) * 0.22])
      groupAt = [
        Math.sin(away * 1.05) * radius,
        Math.sin(clock * 1.5) * 0.05 + (narrow ? 0.1 : 0.16),
        (Math.cos(away * 1.05) - 1) * radius,
      ]
      drawPhone(theme, angle)
    })
    groupTurn = NO_ROTATION
    groupAt = [0, 0, 0]
    const turned = (turn - at) * Math.PI * 2
    const places = [
      [2.55, -1.3, 0.62],
      [0.62, -1.42, 0.74],
      [3.75, 0.3, 0.5],
      [5.7, 0.62, 0.5],
    ]
    places.forEach(([start, height, size], i) => {
      const a = start + turned + Math.sin(clock * 0.5 + i * 2) * 0.07
      const y = height + Math.sin(clock * 1.7 + i * 1.9) * 0.07
      const where: Vec3 = [Math.cos(a) * (narrow ? 1.344 : 1.68), y, Math.sin(a) * 0.95]
      drawFriend(where, size, -Math.cos(a) * 0.5 + turned, FRIENDS[i], blinks(i * 2))
    })
  }

  function render() {
    if (!gl) return
    const sharpness = Math.min(2, devicePixelRatio || 1)
    const width = Math.round(host.clientWidth * sharpness)
    const height = Math.round(host.clientHeight * sharpness)
    if (!width || !height) return
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    const now = look()
    const aspect = width / height
    const narrow = aspect < 1.25
    const friends = kind === 'friends'

    // The camera goes back until everything fits, and further back to make it smaller
    const zoom = 1 / Math.tan(0.2)
    const halfHeight = friends ? 1.75 : 2.32
    const halfWidth = friends ? 0 : narrow ? 1.72 : 2.35
    const distance = (Math.max(halfHeight * zoom, (halfWidth * zoom) / aspect) + 0.6) / now.size
    const middle = friends ? 0.2 : 0 // a little higher, so that the party hat fits
    const eye: Vec3 = [0, middle, distance]

    // The circle of friends is so big that the next friend waits just outside the picture
    const edge = (2 * Math.max(now.x, 1 - now.x) * aspect * distance) / zoom + 1.7
    const radius = edge / Math.max(0.15, 0.951 - (0.691 * edge) / distance)

    const lens = perspective(zoom, aspect, 1, distance + radius * 2 + 8)
    lens[8] = 1 - 2 * now.x // these two move everything on the screen without turning it
    lens[9] = 2 * now.y - 1
    gl.viewport(0, 0, width, height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniformMatrix4fv(uniform.camera, false, multiply(lens, camera(eye, [0, middle, 0])))
    gl.uniform3fv(uniform.eye, eye)
    if (friends) drawFriends(now, radius)
    else drawPhones(now, narrow)
  }

  // ---- movement: the browser calls `step` before it draws the next picture, about 60 times a second ----
  function step(milliseconds: number) {
    frame = 0
    const seconds = lastFrame ? Math.min(0.1, (milliseconds - lastFrame) / 1000) : 0
    lastFrame = milliseconds
    if (lessMotion.matches) {
      clock = lean.x = lean.y = 0
      render() // one still picture, then stop
      return
    }
    time += seconds
    const awake = time < restAt
    energy += ((awake ? 1 : 0) - energy) * Math.min(1, seconds * 3)
    clock += seconds * energy
    const follow = 1 - 0.92 ** (seconds * 60)
    lean.x += (pointer.x - lean.x) * follow
    lean.y += (pointer.y - lean.y) * follow
    render()
    if (awake || energy > 0.01) frame = requestAnimationFrame(step)
  }

  /** Draws at least one new picture. */
  function start() {
    if (frame || !visible) return
    lastFrame = 0
    frame = requestAnimationFrame(step)
  }
  function stop() {
    cancelAnimationFrame(frame)
    frame = 0
  }
  function wake() {
    restAt = time + REST_AFTER
    start()
  }

  // ---- what we listen to. `events.abort()` removes all of it at once ----
  const events = new AbortController()
  const { signal } = events
  window.addEventListener(
    'pointermove',
    (event) => {
      pointer = { x: (event.clientX / innerWidth) * 2 - 1, y: (event.clientY / innerHeight) * 2 - 1 }
      if (!lessMotion.matches) wake()
    },
    { signal },
  )
  canvas.addEventListener('webglcontextlost', () => (visible = false), { signal })
  canvas.addEventListener(DRAW_NOW, render, { signal })
  lessMotion.addEventListener('change', wake, { signal })

  // It does not work while nobody can see it
  const onScreen = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting
    if (visible) wake()
    else stop()
  })
  const resized = new ResizeObserver(start)

  function begin() {
    if (signal.aborted) return
    host.append(canvas)
    onScreen.observe(host)
    resized.observe(host)
  }
  if (kind === 'friends') {
    begin()
  } else {
    // The pictures on the phones need the fonts first
    void Promise.allSettled(pictureFonts.map(([font, letters]) => document.fonts.load(font, letters))).then(() => {
      if (signal.aborted) return
      for (const name of phoneThemes) {
        const { screen, back } = phonePictures(name)
        pictures.set(name, { screen: uploadPicture(gl, screen), back: uploadPicture(gl, back) })
      }
      begin()
    })
  }

  return {
    wake,
    destroy() {
      stop()
      events.abort()
      onScreen.disconnect()
      resized.disconnect()
      gl.getExtension('WEBGL_lose_context')?.loseContext() // gives the memory of the graphics card back
      canvas.remove()
    },
  }
}
