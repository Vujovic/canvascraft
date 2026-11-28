import { createRandom, defineSketch, lerp, mapRange } from "@canvascraft/core"

const seed = new URLSearchParams(location.search).get("seed") ?? String(Math.floor(Math.random() * 1_000_000))
console.info(`[dots] seed ${seed}. Add ?seed=${seed} to the URL to keep it.`)

export default defineSketch(
  {
    dimensions: "A4",
    units: "cm",
    pixelsPerInch: 72,
    bleed: 0.3,
    animate: true,
    duration: 6,
    fps: 30,
    name: `dots-${seed}`,
  },
  () => {
    const random = createRandom(seed)
    const palette = random.shuffle(["#e63946", "#1d3557", "#457b9d", "#f4a261", "#2a9d8f"]).slice(0, 3)

    const points = Array.from({ length: 600 }, () => {
      const [u, v] = random.insideCircle(1)
      return { u, v, color: random.pick(palette), size: Math.abs(random.gaussian(0.3, 0.1)) }
    })

    const loopNoise = (x: number, y: number, time: number, duration: number) =>
      lerp(random.noise3D(x, y, time, 1.5), random.noise3D(x, y, time - duration, 1.5), time / duration)

    return ({ context, width, height, time, duration }) => {
      context.fillStyle = "#f4efe6"
      context.fillRect(0, 0, width, height)

      const radius = Math.min(width, height) * 0.38
      for (const p of points) {
        const n = loopNoise(p.u, p.v, time * 0.4, duration * 0.4)
        context.beginPath()
        context.arc(
          width / 2 + p.u * radius,
          height / 2 + p.v * radius,
          p.size * mapRange(n, -1, 1, 0.1, 1.4, true),
          0,
          Math.PI * 2,
        )
        context.fillStyle = p.color
        context.fill()
      }
    }
  },
)
