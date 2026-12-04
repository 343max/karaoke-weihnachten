import { useEffect, useRef } from 'react'

type Flake = {
  x: number
  y: number
  r: number
  vy: number
  vx: number
  phase: number
  alpha: number
}

export function Snow() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let width = 0
    let height = 0
    let flakes: Flake[] = []
    let frame = 0
    let running = true

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const count = Math.round(Math.min(90, Math.max(35, (width * height) / 14000)))
      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.7 + Math.random() * 2.1,
        vy: 8 + Math.random() * 22,
        vx: -6 + Math.random() * 12,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.25 + Math.random() * 0.6,
      }))
    }

    let last = performance.now()

    const draw = (now: number) => {
      if (!running) return
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      ctx.clearRect(0, 0, width, height)
      ctx.fillStyle = '#fff'

      for (const flake of flakes) {
        if (!reduceMotion) {
          flake.phase += dt * 0.9
          flake.y += flake.vy * dt
          flake.x += (flake.vx + Math.sin(flake.phase) * 6) * dt
          if (flake.y - flake.r > height) {
            flake.y = -flake.r * 2
            flake.x = Math.random() * width
          }
          if (flake.x < -10) flake.x = width + 10
          if (flake.x > width + 10) flake.x = -10
        }
        ctx.globalAlpha = flake.alpha
        ctx.beginPath()
        ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      frame = requestAnimationFrame(draw)
    }

    resize()
    frame = requestAnimationFrame(draw)
    window.addEventListener('resize', resize)

    return () => {
      running = false
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return <canvas ref={canvasRef} className="snow" aria-hidden="true" />
}
