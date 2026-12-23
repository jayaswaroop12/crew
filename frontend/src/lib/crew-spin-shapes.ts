// The 3D shapes of the friends and the phone, and the small vector maths they need.
// Every shape is a list of triangles. Each corner has six numbers: its position (x, y, z)
// and its "normal", the direction the surface looks. The light needs the normal.

export type Vec3 = [number, number, number]
type Point = [number, number]
export type Shape = { corners: number[]; uv?: number[] } // uv: which part of a picture belongs to a corner

export const subtract = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export function normalize(a: Vec3): Vec3 {
  const length = Math.hypot(...a) || 1
  return [a[0] / length, a[1] / length, a[2] / length]
}

/** Turns an outline around the middle, like clay on a potter's wheel. */
function lathe(outline: Point[], segments = 40): Shape {
  const normals = outline.map((_, i): Point => {
    const a = outline[Math.max(0, i - 1)]
    const b = outline[Math.min(outline.length - 1, i + 1)]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [(b[1] - a[1]) / length, -(b[0] - a[0]) / length]
  })
  const corners: number[] = []
  const put = (i: number, k: number) => {
    const angle = (k / segments) * Math.PI * 2
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    corners.push(outline[i][0] * c, outline[i][1], outline[i][0] * s, normals[i][0] * c, normals[i][1], normals[i][0] * s)
  }
  for (let i = 0; i < outline.length - 1; i++) {
    for (let k = 0; k < segments; k++) {
      put(i, k)
      put(i + 1, k)
      put(i + 1, k + 1)
      put(i, k)
      put(i + 1, k + 1)
      put(i, k + 1)
    }
  }
  return { corners }
}

/** The outline of a ball, or of a part of one. */
function arc(radius: number, y = 0, from = 0, steps = 18): Point[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = from + ((Math.PI - from) * i) / steps
    return [Math.max(0, Math.sin(angle) * radius), y - Math.cos(angle) * radius]
  })
}

/** The outline of a flat disc with soft edges. */
const disc = (radius: number, height: number, edge: number): Point[] => [
  [0, 0],
  [radius - edge, 0],
  [radius - edge * 0.3, edge * 0.3],
  [radius, edge],
  [radius, height - edge],
  [radius - edge * 0.3, height - edge * 0.3],
  [radius - edge, height],
  [radius - edge * 1.6, height],
  [0, height],
]

/** A box with rounded edges. */
function box(width: number, height: number, depth: number, round: number): Shape {
  const half: Vec3 = [width / 2, height / 2, depth / 2]
  const steps = half.map((x) => [-x, -x + round * 0.12, -x + round * 0.45, -x + round, x - round, x - round * 0.45, x - round * 0.12, x])
  const corners: number[] = []
  const put = (point: Vec3) => {
    const inner = point.map((c, k) => Math.max(-half[k] + round, Math.min(half[k] - round, c))) as Vec3
    const normal = normalize(subtract(point, inner))
    corners.push(inner[0] + normal[0] * round, inner[1] + normal[1] * round, inner[2] + normal[2] * round, ...normal)
  }
  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3
    const v = (axis + 2) % 3
    for (const side of [-1, 1]) {
      const corner = (i: number, j: number) => {
        const point: Vec3 = [0, 0, 0]
        point[axis] = side * half[axis]
        point[u] = steps[u][i]
        point[v] = steps[v][j]
        put(point)
      }
      for (let i = 0; i < 7; i++) {
        for (let j = 0; j < 7; j++) {
          corner(i, j)
          corner(i + 1, j)
          corner(i + 1, j + 1)
          corner(i, j)
          corner(i + 1, j + 1)
          corner(i, j + 1)
        }
      }
    }
  }
  return { corners }
}

/** A rounded rectangle: x, y and the direction outwards. */
function roundedOutline(width: number, height: number, radius: number, steps = 10) {
  const quarters = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ]
  return quarters.flatMap(([x, y], quarter) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const angle = ((quarter + i / steps) * Math.PI) / 2
      const c = Math.cos(angle)
      const s = Math.sin(angle)
      return [x * (width / 2 - radius) + c * radius, y * (height / 2 - radius) + s * radius, c, s]
    }),
  )
}

/** A rounded rectangle with a thickness and soft edges: the body of the phone. */
function slab(width: number, height: number, radius: number, depth: number, edge: number): Shape {
  const outline = roundedOutline(width, height, radius)
  const corners: number[] = []
  const front = Array.from({ length: 6 }, (_, i) => {
    const angle = ((i / 5) * Math.PI) / 2
    return [-(1 - Math.sin(angle)) * edge, depth / 2 - edge + Math.cos(angle) * edge, Math.sin(angle), Math.cos(angle)]
  })
  const levels = [...front, ...front.map(([inset, z, out, up]) => [inset, -z, out, -up]).reverse()]
  const put = (e: number[], [inset, z, out, up]: number[]) =>
    corners.push(e[0] + e[2] * inset, e[1] + e[3] * inset, z, e[2] * out, e[3] * out, up)
  const next = (i: number) => outline[(i + 1) % outline.length]
  for (let j = 0; j < levels.length - 1; j++) {
    outline.forEach((e, i) => {
      put(e, levels[j])
      put(e, levels[j + 1])
      put(next(i), levels[j + 1])
      put(e, levels[j])
      put(next(i), levels[j + 1])
      put(next(i), levels[j])
    })
  }
  for (const side of [1, -1]) {
    outline.forEach((e, i) => {
      for (const q of [[0, 0, 0, 0], e, next(i)]) {
        corners.push(q[0] - q[2] * edge, q[1] - q[3] * edge, (side * depth) / 2, 0, 0, side)
      }
    })
  }
  return { corners }
}

/** A flat rounded rectangle that carries a picture. */
function face(width: number, height: number, radius: number, z: number): Shape {
  const outline = roundedOutline(width, height, radius)
  const side = Math.sign(z)
  const corners: number[] = []
  const uv: number[] = []
  outline.forEach((e, i) => {
    for (const q of [[0, 0], e, outline[(i + 1) % outline.length]]) {
      corners.push(q[0], q[1], z, 0, 0, side)
      uv.push((side * q[0]) / width + 0.5, 0.5 - q[1] / height)
    }
  })
  return { corners, uv }
}

export const PHONE_WIDTH = 1.62
export const PHONE_HEIGHT = 3.3

/** Built once, when the 3D file is downloaded. */
export const shapes = {
  friend: lathe([[0, 0], [0.31, 0], [0.35, 0.02], [0.36, 0.06], [0.34, 0.12], [0.27, 0.36], [0.205, 0.6], [0.17, 0.74], ...arc(0.27, 0.99, 0.68)]),
  ball: lathe(arc(1), 24),
  coin: lathe(disc(0.24, 0.085, 0.025), 28),
  // crown
  band: lathe([[0.2, 0], [0.23, 0], [0.25, 0.13], [0.215, 0.13], [0.19, 0.02]], 32),
  spike: lathe([[0.055, 0], [0.03, 0.1], [0, 0.17]], 12),
  partyHat: lathe([[0.2, 0], [0.03, 0.5], [0, 0.52]], 28),
  sign: box(0.95, 0.62, 0.08, 0.035),
  post: lathe([[0.035, 0], [0.035, 1.1], [0, 1.1]], 12),
  phone: slab(PHONE_WIDTH, PHONE_HEIGHT, 0.27, 0.2, 0.07),
  screen: face(PHONE_WIDTH - 0.15, PHONE_HEIGHT - 0.15, 0.2, 0.1025),
  back: face(PHONE_WIDTH - 0.15, PHONE_HEIGHT - 0.15, 0.2, -0.1025),
  camera: slab(0.42, 0.11, 0.054, 0.02, 0.008), // the dark pill at the top of the screen
  button: box(0.05, 0.42, 0.07, 0.02),
  lens: lathe(disc(0.17, 0.06, 0.02), 36),
} satisfies Record<string, Shape>

export type ShapeName = keyof typeof shapes
