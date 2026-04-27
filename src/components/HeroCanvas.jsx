import { useEffect, useRef } from 'react'

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function createFibonacciSpherePoints(count, radius) {
  const points = []
  const goldenAngle = Math.PI * (3 - Math.sqrt(5))

  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2
    const r = Math.sqrt(1 - y * y)
    const theta = goldenAngle * i

    points.push({
      x: Math.cos(theta) * r * radius,
      y: y * radius,
      z: Math.sin(theta) * r * radius,
    })
  }

  return points
}

export default function HeroCanvas() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return

    const state = {
      animationFrame: 0,
      dpr: 1,
      width: 1,
      height: 1,
      cx: 0,
      cy: 0,
      radius: 220,
      points: createFibonacciSpherePoints(720, 220),
      lastTime: performance.now(),
      rotX: 0,
      rotY: 0,
      tiltX: 0,
      tiltY: 0,
      targetTiltX: 0,
      targetTiltY: 0,
      running: true,
      accent: '#aa3bff',
    }

    const updateColors = () => {
      const root = getComputedStyle(document.documentElement)
      const accent = root.getPropertyValue('--accent').trim()
      if (accent) state.accent = accent
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      state.dpr = clamp(window.devicePixelRatio || 1, 1, 2)
      state.width = Math.max(1, Math.floor(rect.width * state.dpr))
      state.height = Math.max(1, Math.floor(rect.height * state.dpr))
      canvas.width = state.width
      canvas.height = state.height
      state.cx = state.width / 2
      state.cy = state.height / 2

      const minSide = Math.min(state.width, state.height)
      state.radius = clamp(minSide * 0.24, 140, 280)
      state.points = createFibonacciSpherePoints(720, state.radius)
    }

    const project = (p) => {
      const cameraDistance = state.radius * 3.1
      const scale = cameraDistance / (cameraDistance - p.z)
      return {
        x: p.x * scale + state.cx,
        y: p.y * scale + state.cy,
        scale,
        z: p.z,
      }
    }

    const rotate = (p, sinX, cosX, sinY, cosY) => {
      let x = p.x
      let y = p.y
      let z = p.z

      // rotate around Y
      const x1 = x * cosY + z * sinY
      const z1 = -x * sinY + z * cosY
      x = x1
      z = z1

      // rotate around X
      const y2 = y * cosX - z * sinX
      const z2 = y * sinX + z * cosX
      y = y2
      z = z2

      return { x, y, z }
    }

    const draw = (now) => {
      if (!state.running) return

      const dt = clamp((now - state.lastTime) / 1000, 0, 0.05)
      state.lastTime = now

      // base rotation
      state.rotY += dt * 0.55
      state.rotX += dt * 0.25

      // pointer tilt (lerp)
      state.tiltX += (state.targetTiltX - state.tiltX) * 0.08
      state.tiltY += (state.targetTiltY - state.tiltY) * 0.08

      const sinX = Math.sin(state.rotX + state.tiltX)
      const cosX = Math.cos(state.rotX + state.tiltX)
      const sinY = Math.sin(state.rotY + state.tiltY)
      const cosY = Math.cos(state.rotY + state.tiltY)

      ctx.clearRect(0, 0, state.width, state.height)

      // soft vignette
      const grad = ctx.createRadialGradient(
        state.cx,
        state.cy,
        state.radius * 0.4,
        state.cx,
        state.cy,
        state.radius * 2.2,
      )
      grad.addColorStop(0, 'rgba(0,0,0,0)')
      grad.addColorStop(1, 'rgba(0,0,0,0.25)')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, state.width, state.height)

      const projected = state.points
        .map((p) => rotate(p, sinX, cosX, sinY, cosY))
        .map((p) => project(p))
        .sort((a, b) => a.z - b.z)

      // connections
      ctx.lineWidth = 1 * state.dpr
      for (let i = 0; i < projected.length; i++) {
        const a = projected[i]
        const depthA = (a.z + state.radius) / (2 * state.radius)
        for (let j = i + 1; j < i + 10 && j < projected.length; j++) {
          const b = projected[j]
          const dx = a.x - b.x
          const dy = a.y - b.y
          const dist = Math.sqrt(dx * dx + dy * dy)
          const maxDist = 48 * state.dpr
          if (dist > maxDist) continue

          const t = 1 - dist / maxDist
          const alpha = 0.18 * t * (0.35 + depthA * 0.65)
          ctx.globalAlpha = alpha
          ctx.strokeStyle = state.accent
          ctx.beginPath()
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(b.x, b.y)
          ctx.stroke()
        }
      }

      // points
      const pulse = 0.6 + Math.sin(now / 900) * 0.4
      for (const p of projected) {
        const depth = (p.z + state.radius) / (2 * state.radius)
        const r = (0.9 + depth * 1.9 + pulse * 0.35) * state.dpr
        const alpha = 0.25 + depth * 0.55

        ctx.globalAlpha = alpha
        ctx.fillStyle = state.accent
        ctx.beginPath()
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.globalAlpha = 1

      state.animationFrame = window.requestAnimationFrame(draw)
    }

    updateColors()
    resize()
    state.animationFrame = window.requestAnimationFrame(draw)

    const onResize = () => resize()

    const onPointerMove = (e) => {
      const rect = canvas.getBoundingClientRect()
      const x = (e.clientX - rect.left) / Math.max(1, rect.width)
      const y = (e.clientY - rect.top) / Math.max(1, rect.height)

      // map to gentle tilt
      state.targetTiltY = (x - 0.5) * 0.8
      state.targetTiltX = (y - 0.5) * 0.45
    }

    const onPointerLeave = () => {
      state.targetTiltX = 0
      state.targetTiltY = 0
    }
    const onVisibility = () => {
      const next = document.visibilityState === 'visible'
      if (next && !state.running) {
        state.running = true
        state.lastTime = performance.now()
        state.animationFrame = window.requestAnimationFrame(draw)
      } else if (!next && state.running) {
        state.running = false
        window.cancelAnimationFrame(state.animationFrame)
      }
    }

    window.addEventListener('resize', onResize, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    canvas.addEventListener('pointermove', onPointerMove, { passive: true })
    canvas.addEventListener('pointerleave', onPointerLeave, { passive: true })

    return () => {
      state.running = false
      window.cancelAnimationFrame(state.animationFrame)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVisibility)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [])

  return <canvas ref={canvasRef} className="heroCanvas" aria-hidden="true" />
}
