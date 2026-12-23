// The pictures on the 3D phone, painted on a normal 2D canvas. All names and amounts are samples.
import type { Theme } from '@/lib/themes'

const CREAM = '#FFF8E6'
const INK = '#1E2420'
const PANEL = 'rgb(24 28 25 / 0.42)'
const POSTER = '"Londrina Solid", Impact, sans-serif'
const TEXT = 'Figtree, system-ui, sans-serif' // also for every amount: the poster font has no rupee sign
const WIDTH = 600
const HEIGHT = 1286

/** The same colours as in index.css (a test compares them), and the colour of the phone itself. */
export const colours: Record<Theme, { background: string; shade: string; accent: string; body: string }> = {
  sage: { background: '#5a6f60', shade: '#46584c', accent: '#d794bc', body: '#22332b' },
  blue: { background: '#56737f', shade: '#435c67', accent: '#f47a52', body: '#dce5e4' },
  olive: { background: '#69754f', shade: '#535d3e', accent: '#f2ac45', body: '#3a3626' },
  rose: { background: '#9a5260', shade: '#7d404d', accent: '#8be08f', body: '#571e2b' },
}

/** The browser must have these letters before we paint. The rupee sign is in a file of its own. */
export const pictureFonts: [font: string, letters: string][] = [
  [`900 60px ${POSTER}`, 'A'],
  [`600 40px ${TEXT}`, 'A'],
  [`700 40px ${TEXT}`, 'A₹'],
]

type Pen = CanvasRenderingContext2D
type WriteOptions = { size: number; colour?: string; font?: string; weight?: number; align?: CanvasTextAlign }

function write(pen: Pen, text: string, x: number, y: number, options: WriteOptions) {
  const { size, colour = CREAM, font = TEXT, weight = 700, align = 'left' } = options
  pen.fillStyle = colour
  pen.font = `${weight} ${size}px ${font}`
  pen.textAlign = align
  pen.fillText(text, x, y, 520)
}

function pill(pen: Pen, x: number, y: number, width: number, height: number, radius: number, colour: string) {
  pen.fillStyle = colour
  pen.beginPath()
  pen.roundRect(x, y, width, height, radius)
  pen.fill()
}

/** A round picture of a friend with the first letter of the name. */
function friend(pen: Pen, name: string, x: number, y: number, radius: number, colour: string, ink = INK) {
  pen.fillStyle = colour
  pen.beginPath()
  pen.arc(x, y, radius, 0, 7)
  pen.fill()
  write(pen, name[0], x, y + 14, { size: 40, colour: ink, align: 'center' })
}

/** The accent colour at the top with a big title and one line below it. */
function header(pen: Pen, theme: Theme, title: string, line: string, titleFont = POSTER) {
  pen.fillStyle = colours[theme].shade
  pen.fillRect(0, 0, WIDTH, HEIGHT)
  pen.fillStyle = colours[theme].accent
  pen.beginPath()
  pen.moveTo(0, 0)
  pen.lineTo(WIDTH, 0)
  pen.lineTo(WIDTH, 470)
  pen.quadraticCurveTo(300, 560, 0, 470)
  pen.fill()
  write(pen, title, 300, 260, { size: 150, colour: INK, font: titleFont, weight: titleFont === POSTER ? 900 : 700, align: 'center' })
  write(pen, line, 300, 330, { size: 36, colour: INK, weight: 600, align: 'center' })
}

const screens: Record<Theme, (pen: Pen) => void> = {
  sage(pen) {
    header(pen, 'sage', 'BONFIRE', 'Saturday 16 Jan, 7:30 pm')
    const going: [string, string, string][] = [
      ['Asha', colours.sage.background, CREAM],
      ['Ravi', '#F47A52', INK],
      ['Meena', '#F2AC45', INK],
      ['Kiran', '#56737F', CREAM],
      ['Sara', '#9A5260', CREAM],
    ]
    going.forEach(([name, colour, ink], i) => {
      friend(pen, name, 150 + i * 75, 640, 50, colour, ink)
      pen.lineWidth = 8
      pen.strokeStyle = colours.sage.shade
      pen.beginPath()
      pen.arc(150 + i * 75, 640, 50, 0, 7)
      pen.stroke()
    })
    write(pen, '6 friends are going', 300, 770, { size: 40, align: 'center' })
    pill(pen, 50, 850, 500, 110, 55, INK)
    write(pen, 'Going', 300, 920, { size: 46, align: 'center' })
    pill(pen, 50, 985, 240, 100, 50, PANEL)
    pill(pen, 310, 985, 240, 100, 50, PANEL)
    write(pen, 'Maybe', 170, 1048, { size: 38, align: 'center' })
    write(pen, "Can't go", 430, 1048, { size: 38, align: 'center' })
  },
  blue(pen) {
    header(pen, 'blue', 'WHERE TO?', '6 votes, closes Friday')
    const options: [string, number][] = [
      ['Beach', 3],
      ['Trek', 2],
      ['Movie', 1],
    ]
    options.forEach(([name, votes], i) => {
      const y = 610 + i * 175
      pill(pen, 50, y, 500, 140, 34, PANEL)
      pen.save()
      pen.beginPath()
      pen.roundRect(50, y, 500, 140, 34)
      pen.clip()
      pen.fillStyle = i ? '#A9BCC2' : colours.blue.accent
      pen.fillRect(50, y, i === 2 ? 26 : (500 * votes) / 6, 140)
      pen.restore()
      write(pen, name, 85, y + 88, { size: 52, colour: i === 2 ? CREAM : INK })
      write(pen, String(votes), 515, y + 92, { size: 64, font: POSTER, weight: 900, align: 'right' })
    })
  },
  olive(pen) {
    header(pen, 'olive', '₹2,400', 'Dinner, split between 6', TEXT)
    const shares: [string, string][] = [
      ['Asha', '#D794BC'],
      ['Ravi', '#F47A52'],
      ['Meena', '#8BE08F'],
      ['Kiran', '#A9BCC2'],
    ]
    shares.forEach(([name, colour], i) => {
      const y = 620 + i * 118
      friend(pen, name, 95, y + 30, 42, colour)
      write(pen, name, 165, y + 45, { size: 44, weight: 600 })
      write(pen, '₹400', 545, y + 47, { size: 54, align: 'right' })
    })
    pill(pen, 50, 1110, 500, 105, 52, INK)
    write(pen, 'Settle up', 300, 1177, { size: 44, align: 'center' })
  },
  rose(pen) {
    header(pen, 'rose', 'CAMPERS', '9 friends, 1 invite link')
    const members: [string, string, string][] = [
      ['Asha', 'Owner', '#D794BC'],
      ['Ravi', 'Admin', '#F47A52'],
      ['Meena', 'Member', '#F2AC45'],
      ['Kiran', 'Member', '#A9BCC2'],
    ]
    members.forEach(([name, role, colour], i) => {
      const y = 600 + i * 128
      pill(pen, 50, y, 500, 108, 30, PANEL)
      friend(pen, name, 112, y + 54, 38, colour)
      write(pen, name, 172, y + 69, { size: 42 })
      write(pen, role, 520, y + 67, { size: 34, colour: '#EFE4CC', weight: 600, align: 'right' })
    })
    pill(pen, 50, 1130, 500, 100, 50, INK)
    write(pen, 'Copy invite link', 300, 1194, { size: 42, align: 'center' })
  },
}

const backNames: Record<Theme, string> = { sage: 'Events', blue: 'Polls', olive: 'Bills', rose: 'Friends' }

/** The back of the phone: the name CREW, the area and a zigzag line. */
function back(pen: Pen, theme: Theme) {
  const { body, accent } = colours[theme]
  const light = theme === 'blue'
  pen.fillStyle = body
  pen.fillRect(0, 0, WIDTH, HEIGHT)
  write(pen, 'CREW', 300, 800, { size: 220, colour: light ? INK : CREAM, font: POSTER, weight: 900, align: 'center' })
  write(pen, backNames[theme], 300, 880, { size: 52, colour: light ? '#B8431E' : accent, align: 'center' })
  pen.strokeStyle = accent
  pen.lineWidth = 16
  pen.beginPath()
  pen.moveTo(150, 1010)
  pen.lineTo(250, 950)
  pen.lineTo(300, 1030)
  pen.lineTo(400, 950)
  pen.lineTo(450, 1010)
  pen.stroke()
}

function paint(draw: (pen: Pen) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const pen = canvas.getContext('2d')
  if (pen) draw(pen)
  return canvas
}

/** Both sides of the phone for one theme. */
export const phonePictures = (theme: Theme) => ({ screen: paint(screens[theme]), back: paint((pen) => back(pen, theme)) })
