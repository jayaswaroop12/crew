// The spinning 3D friend and phone. It uses WebGL2, the browser's own 3D drawing, without a library.
// The browser downloads this file only when a 3D scene appears on the screen (see spin-scene.tsx).
import { colours, phonePictures, pictureFonts } from '@/lib/crew-spin-pictures'
import { cross, dot, normalize, PHONE_HEIGHT, PHONE_WIDTH, shapes, subtract, type ShapeName, type Vec3 } from '@/lib/crew-spin-shapes'
import type { Theme } from '@/lib/themes'

export type SpinOptions = {
  kind: 'phone' | 'friend'
  theme: Theme
  /** The object leans towards the pointer inside this element. Without it: inside the scene. */
  area?: HTMLElement | null
}
export type Spin = {
  /** One full turn. The new colours and pictures appear at a quarter of it, when nobody can see the change. */
  turnTo: (theme: Theme, direction: 1 | -1) => void
  destroy: () => void
}

const TURN = 1.25 // seconds
const REST_AFTER = 5 // seconds without a touch or a turn; then the friends stand still and save battery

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

/** Slow, fast, slow: from 0 to 1. */
const easeInOut = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)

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

/** Puts a 3D scene into `host`. Gives back null when this browser cannot draw it; the page works without it. */
export function mountSpin(host: HTMLElement, { kind, theme, area }: SpinOptions): Spin | null {
  const canvas = document.createElement('canvas')
  canvas.className = 'absolute inset-0 size-full cursor-grab touch-pan-y active:cursor-grabbing'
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
  let shown = theme
  let before = theme
  let direction = 1
  let turnStart = -TURN
  let time = 0 // real seconds
  let restAt = REST_AFTER
  let energy = 1 // 1 awake, 0 resting
  let clock = 0 // the time of the friends: it slows down and stops when they rest
  let yaw = 0 // how far someone has dragged the object
  let dragX: number | null = null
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
    if (!gl || !mesh || scale[0] < 0.02) return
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

  function drawFriend(at: Vec3, size: number, turn: number, colour: Vec3, blink: boolean) {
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

  function drawPhone(now: Theme, turned: number, still: boolean, tilt: number, narrow: boolean) {
    const { accent, body } = themeLight[now]
    const angle = turned + (still ? -0.2 : -0.16 + Math.sin(clock * 0.8) * 0.1) + yaw + lean.x * 0.35
    groupTurn = rotation([lean.y * 0.22 + 0.04, angle, -0.05 + tilt])
    groupAt = [0, (still ? 0 : Math.sin(clock * 1.5) * 0.05) + (narrow ? 0.1 : 0.16), 0]
    draw('phone', { colour: body, gloss: 1 })
    draw('button', { at: [PHONE_WIDTH / 2 + 0.005, 0.55, 0], colour: accent })
    draw('button', { at: [-PHONE_WIDTH / 2 - 0.005, 0.75, 0], size: [1, 0.7, 1], colour: body })
    draw('button', { at: [-PHONE_WIDTH / 2 - 0.005, 0.38, 0], size: [1, 0.7, 1], colour: body })
    const facing = Math.cos(angle)
    const picture = pictures.get(now)
    if (facing > -0.1) {
      draw('screen', { gloss: 0.35, picture: picture?.screen })
      draw('camera', { at: [0, PHONE_HEIGHT / 2 - 0.2, 0.108], gloss: 0.3 })
    }
    if (facing < 0.1) {
      draw('back', { gloss: 0.8, picture: picture?.back })
      for (const y of [1.28, 0.86]) {
        draw('lens', { at: [0.42, y, -0.1], turn: [-Math.PI / 2, 0, 0], colour: accent })
        draw('lens', { at: [0.42, y, -0.135], size: 0.66, turn: [-Math.PI / 2, 0, 0], gloss: 1 })
      }
      draw('ball', { at: [0.06, 1.28, -0.1], size: 0.07, colour: GOLD })
    }
    // Four friends circle around the phone while it turns
    groupTurn = NO_ROTATION
    groupAt = [0, 0, 0]
    const places = [
      [2.55, -1.3, 0.62],
      [0.62, -1.42, 0.74],
      [3.75, 0.3, 0.5],
      [5.7, 0.62, 0.5],
    ]
    places.forEach(([start, y, size], i) => {
      const a = start + turned + (still ? 0 : Math.sin(clock * 0.5 + i * 2) * 0.07)
      const height = y + (still ? 0 : Math.sin(clock * 1.7 + i * 1.9) * 0.07)
      const radius = narrow ? 1.344 : 1.68
      drawFriend([Math.cos(a) * radius, height, Math.sin(a) * 0.95], size, -Math.cos(a) * 0.5 + turned, FRIENDS[i], blinks(i * 2))
    })
  }

  function drawBigFriend(now: Theme, progress: number, turned: number, still: boolean, tilt: number) {
    const size = 1.5
    const angle = turned + yaw + lean.x * 0.5 + (still ? -0.15 : Math.sin(clock * 0.8) * 0.16)
    const hop = still ? 0 : Math.sin(Math.PI * progress) * 0.35 + Math.sin(clock * 1.5) * 0.03
    groupTurn = rotation([lean.y * 0.15, angle, tilt * 0.7])
    groupAt = [0, -1.02 + hop, 0]
    drawFriend([0, 0, 0], size, 0, themeLight[now].accent, !still && blinks())

    // What the friend carries shrinks away in the first quarter, and the next thing grows
    const grown = still ? 1 : progress > 0.25 ? easeInOut((progress - 0.25) / 0.5) : 1 - easeInOut(progress / 0.22)
    if (now === 'sage') {
      draw('partyHat', { at: [0, 1.2 * size, 0], size: size * grown, colour: PAPER })
      draw('ball', { at: [0, 1.72 * size, 0], size: 0.1 * grown * size, colour: ORANGE })
    } else if (now === 'blue') {
      const slant: Vec3 = [0, 0, -0.1]
      draw('post', { at: [0.86, 0.42, 0.42], size: grown, turn: slant, colour: WOOD })
      draw('sign', { at: [0.98, 1.72, 0.42], size: grown, turn: slant, colour: PAPER })
      const bars = [0.16, 0.3, 0.44]
      bars.forEach((height, i) => {
        const x = 0.98 + (i - 1) * 0.2
        draw('sign', { at: [x, 1.55 + height / 2, 0.475], size: [0.14 * grown, height * 1.1 * grown, 0.3], turn: slant, colour: FRIENDS[i] })
      })
    } else if (now === 'olive') {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + (still ? 0 : clock * 0.8)
        const y = 0.55 + Math.sin(a * 2 + (still ? 0 : clock)) * 0.22
        draw('coin', { at: [Math.cos(a) * 1.05, y, Math.sin(a) * 1.05], size: grown * 0.8, turn: [Math.PI / 2, a, 0], colour: GOLD, gloss: 1 })
      }
    } else {
      draw('band', { at: [0, 1.19 * size, 0], size: size * grown, colour: GOLD, gloss: 1 })
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3
        draw('spike', { at: [Math.cos(a) * 0.23 * size, 1.31 * size, Math.sin(a) * 0.23 * size], size: size * grown, colour: GOLD, gloss: 1 })
      }
    }

    // Two small friends stand beside it. They jump a little, and once during every turn
    groupTurn = NO_ROTATION
    groupAt = [0, 0, 0]
    const small = [
      [-1.12, -0.5, 0.72],
      [1.15, -0.35, 0.6],
    ]
    const order: Theme[] = ['sage', 'blue', 'olive', 'rose']
    small.forEach(([x, z, scale], i) => {
      const jump = Math.max(0, Math.sin(clock * 2.2 + i * 2)) ** 6 * 0.16 * energy
      const cheer = progress < 1 ? Math.max(0, Math.sin(Math.PI * Math.min(1, progress * 1.2 - i * 0.12))) * 0.4 : 0
      const colour = FRIENDS[(order.indexOf(now) + 1 + i) % 4]
      drawFriend([x, -1.05 + (still ? 0 : jump + cheer), z], scale, -x * 0.3, colour, false)
    })
  }

  function render(still: boolean) {
    if (!gl) return
    const sharpness = Math.min(2, devicePixelRatio || 1)
    const width = Math.round(host.clientWidth * sharpness)
    const height = Math.round(host.clientHeight * sharpness)
    if (!width || !height) return
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    const progress = still ? 1 : easeInOut((time - turnStart) / TURN)
    const now = progress > 0.25 ? shown : before
    const tilt = Math.sin(Math.PI * progress) * 0.2 * direction
    const turned = Math.PI * 2 * progress * direction

    // The camera goes back until everything fits
    const aspect = width / height
    const narrow = aspect < 0.8
    const zoom = 1 / Math.tan(0.2)
    const [halfWidth, halfHeight] = kind === 'friend' ? [1.75, 1.6] : [narrow ? 1.72 : 2.35, 2.32]
    const distance = Math.max(halfHeight * zoom, (halfWidth * zoom) / aspect) + 0.6
    const middle = kind === 'friend' ? 0.2 : 0 // a little higher, so that the party hat fits
    const eye: Vec3 = [0, middle, distance]
    gl.viewport(0, 0, width, height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniformMatrix4fv(uniform.camera, false, multiply(perspective(zoom, aspect, 1, distance + 8), camera(eye, [0, middle, 0])))
    gl.uniform3fv(uniform.eye, eye)
    gl.uniform3fv(uniform.accent, themeLight[now].accent)

    if (kind === 'phone') drawPhone(now, turned, still, tilt, narrow)
    else drawBigFriend(now, progress, turned, still, tilt)
  }

  // ---- movement: the browser calls `step` before it draws the next picture, up to 60 times a second ----
  function step(milliseconds: number) {
    frame = 0
    const seconds = lastFrame ? Math.min(0.1, (milliseconds - lastFrame) / 1000) : 0
    lastFrame = milliseconds
    if (lessMotion.matches) {
      yaw = lean.x = lean.y = 0
      render(true) // one still picture, then stop
      return
    }
    time += seconds
    const awake = time < restAt || dragX !== null
    energy += ((awake ? 1 : 0) - energy) * Math.min(1, seconds * 3)
    clock += seconds * energy
    const follow = 1 - 0.92 ** (seconds * 60)
    lean.x += (pointer.x - lean.x) * follow
    lean.y += (pointer.y - lean.y) * follow
    if (dragX === null) yaw *= 0.95 ** (seconds * 60)
    render(false)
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
  const zone = area ?? host
  zone.addEventListener(
    'pointermove',
    (event) => {
      if (lessMotion.matches) return
      const place = zone.getBoundingClientRect()
      pointer = { x: ((event.clientX - place.left) / place.width) * 2 - 1, y: ((event.clientY - place.top) / place.height) * 2 - 1 }
      if (dragX !== null) {
        yaw += (event.clientX - dragX) * 0.012
        dragX = event.clientX
      }
      wake()
    },
    { signal },
  )
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      if (lessMotion.matches) return
      dragX = event.clientX
      canvas.setPointerCapture(event.pointerId)
      wake()
    },
    { signal },
  )
  for (const name of ['pointerup', 'pointercancel'] as const) {
    canvas.addEventListener(
      name,
      () => {
        dragX = null
        wake()
      },
      { signal },
    )
  }
  canvas.addEventListener('webglcontextlost', () => (visible = false), { signal })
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
  if (kind === 'friend') {
    begin()
  } else {
    // The pictures on the phone need the fonts first
    void Promise.allSettled(pictureFonts.map(([font, letters]) => document.fonts.load(font, letters))).then(() => {
      if (signal.aborted) return
      for (const name of Object.keys(colours) as Theme[]) {
        const { screen, back } = phonePictures(name)
        pictures.set(name, { screen: uploadPicture(gl, screen), back: uploadPicture(gl, back) })
      }
      begin()
    })
  }

  return {
    turnTo(next, way) {
      before = shown
      shown = next
      direction = way
      turnStart = time
      wake()
    },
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
