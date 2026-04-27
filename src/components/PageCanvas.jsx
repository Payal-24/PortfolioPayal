import { useEffect, useRef } from 'react'

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function lerp(a, b, t) {
  return a + (b - a) * t
}

function lerp3(a, b, t) {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
  }
}

function normalizeColor(value, fallback) {
  const v = String(value || '').trim()
  return v || fallback
}

function parseCssColorToRgb(input) {
  const v = String(input || '').trim()
  if (!v) return null

  // #rgb / #rrggbb
  if (v[0] === '#') {
    const hex = v.slice(1)
    if (hex.length === 3) {
      const r = parseInt(hex[0] + hex[0], 16)
      const g = parseInt(hex[1] + hex[1], 16)
      const b = parseInt(hex[2] + hex[2], 16)
      if ([r, g, b].some((n) => Number.isNaN(n))) return null
      return { r, g, b }
    }
    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16)
      const g = parseInt(hex.slice(2, 4), 16)
      const b = parseInt(hex.slice(4, 6), 16)
      if ([r, g, b].some((n) => Number.isNaN(n))) return null
      return { r, g, b }
    }
    return null
  }

  // rgb()/rgba()
  const m = v.match(/rgba?\(([^)]+)\)/i)
  if (m) {
    const parts = m[1]
      .split(',')
      .map((s) => s.trim())
      .slice(0, 3)
    if (parts.length !== 3) return null
    const nums = parts.map((p) => Number(p.replace('%', '')))
    if (nums.some((n) => Number.isNaN(n))) return null
    return { r: nums[0], g: nums[1], b: nums[2] }
  }

  return null
}

function rgbToHsl({ r, g, b }) {
  const rr = clamp(r / 255, 0, 1)
  const gg = clamp(g / 255, 0, 1)
  const bb = clamp(b / 255, 0, 1)
  const max = Math.max(rr, gg, bb)
  const min = Math.min(rr, gg, bb)
  const d = max - min

  let h = 0
  let s = 0
  const l = (max + min) / 2

  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1))
    switch (max) {
      case rr:
        h = ((gg - bb) / d) % 6
        break
      case gg:
        h = (bb - rr) / d + 2
        break
      default:
        h = (rr - gg) / d + 4
        break
    }
    h *= 60
    if (h < 0) h += 360
  }

  return { h, s, l }
}

function hslToRgb({ h, s, l }) {
  const c = (1 - Math.abs(2 * l - 1)) * s
  const hh = ((h % 360) + 360) % 360
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1))
  const m = l - c / 2

  let rr = 0
  let gg = 0
  let bb = 0
  if (hh < 60) {
    rr = c
    gg = x
  } else if (hh < 120) {
    rr = x
    gg = c
  } else if (hh < 180) {
    gg = c
    bb = x
  } else if (hh < 240) {
    gg = x
    bb = c
  } else if (hh < 300) {
    rr = x
    bb = c
  } else {
    rr = c
    bb = x
  }

  return {
    r: Math.round((rr + m) * 255),
    g: Math.round((gg + m) * 255),
    b: Math.round((bb + m) * 255),
  }
}

function rgba({ r, g, b }, a) {
  const rr = Math.round(clamp(r, 0, 255))
  const gg = Math.round(clamp(g, 0, 255))
  const bb = Math.round(clamp(b, 0, 255))
  const aa = clamp(a, 0, 1)
  return `rgba(${rr}, ${gg}, ${bb}, ${aa})`
}

function makePaletteFromAccent(accent) {
  const rgb = parseCssColorToRgb(accent)
  if (!rgb) {
    return [
      'rgba(170, 59, 255, 0.18)',
      'rgba(170, 59, 255, 0.16)',
      'rgba(170, 59, 255, 0.14)',
      'rgba(170, 59, 255, 0.12)',
      'rgba(170, 59, 255, 0.10)',
      'rgba(170, 59, 255, 0.08)',
    ]
  }

  const hsl = rgbToHsl(rgb)
  const baseS = clamp(hsl.s * 0.95 + 0.05, 0.25, 0.85)
  const baseL = clamp(hsl.l, 0.35, 0.7)
  const hues = [0, 22, -18, 48, -52, 85, -92]

  return hues.map((dh, idx) => {
    const c = hslToRgb({
      h: hsl.h + dh,
      s: baseS,
      l: clamp(baseL + (idx % 2 === 0 ? 0.06 : 0.02), 0.3, 0.78),
    })
    return rgba(c, 0.18)
  })
}

function mulberry32(seed) {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let x = t
    x = Math.imul(x ^ (x >>> 15), x | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

function project3d(p, cameraDistance, cx, cy) {
  const scale = cameraDistance / (cameraDistance - p.z)
  return { x: p.x * scale + cx, y: p.y * scale + cy, scale, z: p.z }
}

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r || 0, Math.min(w, h) / 2))
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radius)
    return
  }

  const rr = radius
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

function rotate3d(p, sinX, cosX, sinY, cosY, sinZ, cosZ) {
  let { x, y, z } = p

  // Z
  const xz = x * cosZ - y * sinZ
  const yz = x * sinZ + y * cosZ
  x = xz
  y = yz

  // Y
  const x1 = x * cosY + z * sinY
  const z1 = -x * sinY + z * cosY
  x = x1
  z = z1

  // X
  const y2 = y * cosX - z * sinX
  const z2 = y * sinX + z * cosX
  y = y2
  z = z2

  return { x, y, z }
}

function makeNodes(count, rng, radius) {
  const nodes = []
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2
    const r = Math.pow(rng(), 0.7) * radius
    nodes.push({
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      z: (rng() - 0.5) * radius * 0.8,
      vx: (rng() - 0.5) * 12,
      vy: (rng() - 0.5) * 12,
      vz: (rng() - 0.5) * 6,
    })
  }
  return nodes
}

function makeBooks(rng, count, radius) {
  const books = []
  for (let i = 0; i < count; i++) {
    // Smaller, more book-like proportions so they don't read as UI "cards".
    const w = 90 + rng() * 140
    const h = 42 + rng() * 78
    const t = 16 + rng() * 20
    books.push({
      x: (rng() - 0.5) * radius * 1.55,
      y: (rng() - 0.5) * radius * 0.95,
      z: (rng() - 0.5) * radius * 0.85,
      w,
      h,
      t,
      spin: (rng() - 0.5) * 0.6,
      bob: rng() * Math.PI * 2,
      hue: Math.floor(rng() * 7),
      fx: 0.45 + rng() * 0.55,
      fy: 0.35 + rng() * 0.6,
      fz: 0.25 + rng() * 0.45,
      px: rng() * Math.PI * 2,
      py: rng() * Math.PI * 2,
      pz: rng() * Math.PI * 2,
    })
  }
  return books
}

function readAudioVarsFromDeck(state, canvas, nowMs) {
  if (!canvas) return

  if (!state._deckEl) state._deckEl = canvas.closest?.('.deck') || null
  const deck = state._deckEl
  if (!deck) return

  // Throttle computed-style reads.
  if (state._lastAudioReadAt && nowMs - state._lastAudioReadAt < 80) return
  state._lastAudioReadAt = nowMs

  try {
    const cs = getComputedStyle(deck)
    const a = parseFloat(cs.getPropertyValue('--audio'))
    const b = parseFloat(cs.getPropertyValue('--beat'))
    state.audio = clamp(Number.isFinite(a) ? a : 0, 0, 1)
    state.beat = clamp(Number.isFinite(b) ? b : 0, 0, 1)
  } catch {
    // ignore
  }
}

function makeBubbles(rng, count, width, height, dpr) {
  const bubbles = []
  for (let i = 0; i < count; i++) {
    const r = (3 + rng() * 14) * dpr
    bubbles.push({
      x: rng() * width,
      y: rng() * height,
      r,
      vy: (18 + rng() * 52) * dpr,
      drift: 0.6 + rng() * 1.6,
      phase: rng() * Math.PI * 2,
      pulse: 0,
      alpha: 0.04 + rng() * 0.06,
    })
  }
  return bubbles
}

function respawnBubble(b, rng, width, height, dpr, fromBeat = false) {
  const r = (fromBeat ? 6 + rng() * 16 : 3 + rng() * 14) * dpr
  b.x = rng() * width
  b.y = height + r * (0.6 + rng() * 2.2)
  b.r = r
  b.vy = (18 + rng() * 52) * dpr
  b.drift = 0.6 + rng() * 1.6
  b.phase = rng() * Math.PI * 2
  b.pulse = fromBeat ? 1 : 0
  b.alpha = 0.04 + rng() * 0.06
}

function stepAndDrawBubbles(ctx, state, nowMs, dt, rng) {
  if (!state.bubbles?.length) return

  const audio = clamp(state.audio || 0, 0, 1)
  const beat = clamp(state.beat || 0, 0, 1)

  // Burst a few bubbles on stronger beat hits.
  if (beat > 0.6 && nowMs - (state._lastBubbleBurstAt || 0) > 180) {
    state._lastBubbleBurstAt = nowMs
    const count = Math.min(3, state.bubbles.length)
    for (let i = 0; i < count; i++) {
      const idx = (state._bubbleSpawnIdx || 0) % state.bubbles.length
      state._bubbleSpawnIdx = idx + 1
      respawnBubble(state.bubbles[idx], rng, state.width, state.height, state.dpr, true)
    }
  }

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineWidth = 1 * state.dpr

  const t = nowMs / 1000
  const speedBoost = 1 + audio * 1.6 + beat * 1.2

  for (const b of state.bubbles) {
    b.y -= b.vy * dt * speedBoost
    b.x += Math.sin(t * b.drift + b.phase) * dt * (16 * state.dpr) * (0.35 + audio * 0.85)

    if (b.y < -b.r * 3) {
      respawnBubble(b, rng, state.width, state.height, state.dpr, false)
    }

    b.pulse *= 0.9
    const pulse = Math.max(0, Math.min(1, b.pulse + beat * 0.55))
    const rr = b.r * (1 + pulse * 0.55)

    const a = Math.max(0, Math.min(1, b.alpha * (0.75 + audio * 0.9 + beat * 0.9)))
    ctx.globalAlpha = a

    // Bubble: faint fill + rim.
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'
    ctx.fillStyle = 'rgba(255,255,255,0.10)'

    ctx.beginPath()
    ctx.arc(b.x, b.y, rr, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = a * 0.85
    ctx.stroke()

    // Specular highlight.
    ctx.globalAlpha = a * 0.65
    ctx.beginPath()
    ctx.arc(b.x - rr * 0.28, b.y - rr * 0.3, Math.max(1, rr * 0.22), 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.restore()
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

function drawFlower(ctx, state, now) {
  const { width, height, cx, cy, accent } = state
  ctx.clearRect(0, 0, width, height)

  const petals = 18
  const baseR = state.radius * 0.72
  const wobble = Math.sin(now / 900) * 0.25

  ctx.save()
  ctx.translate(cx, cy)
  ctx.globalCompositeOperation = 'lighter'

  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2 + now / 5000
    const len = baseR * (0.72 + 0.18 * Math.sin(i * 1.8 + now / 700))
    const w = len * 0.25

    const depth = 0.4 + 0.6 * Math.sin(a + wobble) * 0.5 + 0.3
    ctx.globalAlpha = 0.08 + depth * 0.18

    ctx.save()
    ctx.rotate(a)

    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(w, -len * 0.25, w * 0.6, -len * 0.9, 0, -len)
    ctx.bezierCurveTo(-w * 0.6, -len * 0.9, -w, -len * 0.25, 0, 0)
    ctx.closePath()
    ctx.fill()

    ctx.restore()
  }

  // center glow
  ctx.globalAlpha = 0.25
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, baseR * 0.55)
  g.addColorStop(0, accent)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, baseR * 0.55, 0, Math.PI * 2)
  ctx.fill()

  ctx.restore()
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

function drawConstellation(ctx, state) {
  const { width, height, cx, cy, accent, border, nodes } = state
  ctx.clearRect(0, 0, width, height)

  const cam = state.radius * 2.8
  const sinX = Math.sin(state.rotX)
  const cosX = Math.cos(state.rotX)
  const sinY = Math.sin(state.rotY)
  const cosY = Math.cos(state.rotY)
  const sinZ = Math.sin(state.rotZ)
  const cosZ = Math.cos(state.rotZ)

  const pts = nodes
    .map((n) => rotate3d(n, sinX, cosX, sinY, cosY, sinZ, cosZ))
    .map((n) => project3d(n, cam, cx, cy))
    .sort((a, b) => a.z - b.z)

  const linkDist = 160 * state.dpr + state.radius * 0.12

  // lines
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]
    for (let j = i + 1; j < pts.length; j++) {
      const b = pts[j]
      const dx = a.x - b.x
      const dy = a.y - b.y
      const d = Math.sqrt(dx * dx + dy * dy)
      if (d > linkDist) continue
      const t = 1 - d / linkDist
      ctx.globalAlpha = 0.06 * t
      ctx.strokeStyle = border
      ctx.lineWidth = 1 * state.dpr
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.stroke()
    }
  }

  // points
  for (const p of pts) {
    const depth = (p.z + state.radius) / (2 * state.radius)
    ctx.globalAlpha = 0.12 + depth * 0.35
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.arc(p.x, p.y, (1.6 + depth * 2.2) * state.dpr, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.globalAlpha = 1
}

function drawWaves(ctx, state, now) {
  const { width, height, accent } = state
  ctx.clearRect(0, 0, width, height)

  const lines = 4
  for (let i = 0; i < lines; i++) {
    const y0 = (height * (0.28 + i * 0.12)) | 0
    const tiltBoost = 1 + Math.abs(state.tiltX) * 0.7 + Math.abs(state.tiltY) * 0.35
    const amp = (26 * state.dpr + i * 7) * tiltBoost
    const freq = 0.007 + i * 0.0014

    ctx.globalAlpha = 0.08 + i * 0.03
    ctx.strokeStyle = accent
    ctx.lineWidth = 1.2 * state.dpr
    ctx.beginPath()

    for (let x = 0; x <= width; x += 10 * state.dpr) {
      const y = y0 + Math.sin(x * freq + now / 900 + i) * amp
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }

    ctx.stroke()
  }

  ctx.globalAlpha = 1
}

function drawBooks(ctx, state, now) {
  const { width, height, cx, cy, accent, border, books } = state
  ctx.clearRect(0, 0, width, height)

  const cam = state.radius * 3.2
  const sinX = Math.sin(state.rotX)
  const cosX = Math.cos(state.rotX)
  const sinY = Math.sin(state.rotY)
  const cosY = Math.cos(state.rotY)
  const sinZ = Math.sin(state.rotZ)
  const cosZ = Math.cos(state.rotZ)

  const tNow = now / 1000
  const driftX = state.radius * 0.24
  const driftY = state.radius * 0.18
  const driftZ = state.radius * 0.16

  const shapes = books
    .map((b) => {
      const bob = Math.sin(now / 820 + b.bob) * 14
      const dx = Math.sin(tNow * b.fx + b.px) * driftX
      const dy = Math.cos(tNow * b.fy + b.py) * driftY
      const dz = Math.sin(tNow * b.fz + b.pz) * driftZ
      // slight individual spin so they feel like they're flying
      const spin = Math.sin(tNow * (0.7 + b.fx * 0.85) + b.px) * 0.32
      const sinSz = Math.sin(state.rotZ + b.spin + spin)
      const cosSz = Math.cos(state.rotZ + b.spin + spin)

      const p = rotate3d(
        { x: b.x + dx, y: b.y + bob + dy, z: b.z + dz },
        sinX,
        cosX,
        sinY,
        cosY,
        sinZ,
        cosZ,
      )
      // extra local Z-rotation after global rotation
      const p2 = rotate3d(p, 0, 1, 0, 1, sinSz, cosSz)
      const pr = project3d(p2, cam, cx, cy)
      return { ...b, ...pr }
    })
    .sort((a, b) => a.z - b.z)

  for (const b of shapes) {
    const w = b.w * b.scale
    const h = b.h * b.scale
    const t = b.t * b.scale

    const palette = state.palette?.length ? state.palette : null
    const coverColor = palette ? palette[b.hue % palette.length] : accent

    // 3D-ish book: cover (front), pages side, spine side.
    const ang = state.rotZ + b.spin + Math.sin(tNow * (0.7 + b.fx * 0.85) + b.px) * 0.32
    const sinA = Math.sin(ang)
    const cosA = Math.cos(ang)

    const rotate2 = (x, y) => ({ x: x * cosA - y * sinA, y: x * sinA + y * cosA })
    const hw = w * 0.5
    const hh = h * 0.5

    const f0 = rotate2(-hw, -hh)
    const f1 = rotate2(hw, -hh)
    const f2 = rotate2(hw, hh)
    const f3 = rotate2(-hw, hh)

    // extrusion along cover normal
    const nx = -sinA
    const ny = cosA
    const off = t * 0.6
    const ox = nx * off
    const oy = ny * off

    const p0 = { x: b.x + f0.x, y: b.y + f0.y }
    const p1 = { x: b.x + f1.x, y: b.y + f1.y }
    const p2 = { x: b.x + f2.x, y: b.y + f2.y }
    const p3 = { x: b.x + f3.x, y: b.y + f3.y }

    const q0 = { x: p0.x + ox, y: p0.y + oy }
    const q1 = { x: p1.x + ox, y: p1.y + oy }
    const q2 = { x: p2.x + ox, y: p2.y + oy }
    const q3 = { x: p3.x + ox, y: p3.y + oy }

    const poly = (pts) => {
      ctx.beginPath()
      ctx.moveTo(pts[0].x, pts[0].y)
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
      ctx.closePath()
    }

    // side faces first
    ctx.strokeStyle = border
    ctx.lineWidth = 1 * state.dpr

    // pages side (right edge)
    ctx.globalAlpha = 0.12 + 0.26 * b.scale
    ctx.fillStyle = 'rgba(255,255,255,0.16)'
    poly([p1, p2, q2, q1])
    ctx.fill()

    // spine side (left edge)
    ctx.globalAlpha = 0.08 + 0.18 * b.scale
    ctx.fillStyle = 'rgba(0,0,0,0.12)'
    poly([p0, p3, q3, q0])
    ctx.fill()

    // cover (front)
    ctx.globalAlpha = 0.22 + 0.46 * b.scale
    ctx.fillStyle = coverColor
    poly([p0, p1, p2, p3])
    ctx.fill()
    ctx.globalAlpha = 0.12 + 0.18 * b.scale
    ctx.stroke()

    // cover detail: title lines + small badge
    ctx.globalAlpha = 0.10 + 0.16 * b.scale
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'
    ctx.lineWidth = 1 * state.dpr
    const t1 = {
      x: (p0.x + p1.x) * 0.5,
      y: (p0.y + p1.y) * 0.5,
    }
    ctx.beginPath()
    ctx.moveTo(t1.x - cosA * hw * 0.4, t1.y - sinA * hw * 0.4)
    ctx.lineTo(t1.x + cosA * hw * 0.2, t1.y + sinA * hw * 0.2)
    ctx.stroke()

    ctx.globalAlpha = 0.08 + 0.14 * b.scale
    ctx.beginPath()
    ctx.moveTo(p3.x * 0.7 + p2.x * 0.3, p3.y * 0.7 + p2.y * 0.3)
    ctx.lineTo(p3.x * 0.55 + p2.x * 0.45, p3.y * 0.55 + p2.y * 0.45)
    ctx.stroke()

    // pages edge lines
    ctx.globalAlpha = 0.06 + 0.12 * b.scale
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'
    for (let k = 0; k < 4; k++) {
      const tt = (k + 1) / 6
      const a = { x: p1.x + (p2.x - p1.x) * tt, y: p1.y + (p2.y - p1.y) * tt }
      const bb = { x: q1.x + (q2.x - q1.x) * tt, y: q1.y + (q2.y - q1.y) * tt }
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(bb.x, bb.y)
      ctx.stroke()
    }
  }

  ctx.globalAlpha = 1
}

function drawOrbit(ctx, state, now) {
  const { width, height, cx, cy, accent } = state
  ctx.clearRect(0, 0, width, height)

  const r = state.radius * 0.72
  const rings = 3

  ctx.save()
  ctx.translate(cx, cy)

  for (let i = 0; i < rings; i++) {
    const tilt = 0.5 + i * 0.35
    const phase = now / (1200 + i * 500)
    ctx.globalAlpha = 0.06 + i * 0.03
    ctx.strokeStyle = accent
    ctx.lineWidth = 1.2 * state.dpr

    ctx.beginPath()
    for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.12) {
      const x = Math.cos(a) * r
      const y = Math.sin(a + phase) * r * tilt
      if (a === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()

    // orbiting dot
    const dotA = phase * 1.7 + i
    const dx = Math.cos(dotA) * r
    const dy = Math.sin(dotA + phase) * r * tilt
    ctx.globalAlpha = 0.18
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.arc(dx, dy, 2.2 * state.dpr, 0, Math.PI * 2)
    ctx.fill()
  }

  // center pulse
  ctx.globalAlpha = 0.12
  const pulse = 18 + 8 * Math.sin(now / 700)
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.arc(0, 0, pulse * state.dpr, 0, Math.PI * 2)
  ctx.fill()

  ctx.restore()
  ctx.globalAlpha = 1
}

function drawStairs(ctx, state, now) {
  const { width, height, cx, cy, accent, border } = state
  ctx.clearRect(0, 0, width, height)

  const cam = state.radius * 3.6
  const sinX = Math.sin(state.rotX * 0.95)
  const cosX = Math.cos(state.rotX * 0.95)
  const sinY = Math.sin(state.rotY * 1.05)
  const cosY = Math.cos(state.rotY * 1.05)
  const sinZ = Math.sin(state.rotZ * 0.6)
  const cosZ = Math.cos(state.rotZ * 0.6)

  const stepsCount = 12
  const stairW = state.radius * 0.95
  const stairD = state.radius * 0.52
  const thick = state.radius * 0.12

  const stepCenter = (i) => {
    const t = i / (stepsCount - 1)
    return {
      x: (t - 0.5) * stairW * 0.95,
      y: (0.28 - t) * state.radius * 0.62,
      z: (t - 0.5) * state.radius * 0.95,
    }
  }

  const makeBox = (c, w, h, d) => {
    const x0 = c.x - w / 2
    const x1 = c.x + w / 2
    const y0 = c.y
    const y1 = c.y + h
    const z0 = c.z - d / 2
    const z1 = c.z + d / 2
    return {
      p000: { x: x0, y: y0, z: z0 },
      p100: { x: x1, y: y0, z: z0 },
      p101: { x: x1, y: y0, z: z1 },
      p001: { x: x0, y: y0, z: z1 },
      p010: { x: x0, y: y1, z: z0 },
      p110: { x: x1, y: y1, z: z0 },
      p111: { x: x1, y: y1, z: z1 },
      p011: { x: x0, y: y1, z: z1 },
    }
  }

  const poly = (points) => {
    ctx.beginPath()
    ctx.moveTo(points[0].x, points[0].y)
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y)
    ctx.closePath()
  }

  const boxes = []
  for (let i = 0; i < stepsCount; i++) {
    const center = stepCenter(i)
    const w = stairW * (0.72 + i * 0.01)
    const d = stairD * (0.92 - i * 0.01)
    const box = makeBox(center, w, thick, d)

    const rotated = {}
    let zSum = 0
    for (const [k, v] of Object.entries(box)) {
      const r = rotate3d(v, sinX, cosX, sinY, cosY, sinZ, cosZ)
      zSum += r.z
      rotated[k] = project3d(r, cam, cx, cy)
    }

    boxes.push({ i, z: zSum / 8, p: rotated })
  }

  boxes.sort((a, b) => a.z - b.z)

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'

  for (const b of boxes) {
    const { p, i } = b
    const depth = clamp((b.z + state.radius) / (2 * state.radius), 0, 1)
    const shimmer = 0.5 + 0.5 * Math.sin(now / 900 + i * 0.6)

    // top face
    ctx.globalAlpha = 0.04 + depth * 0.07
    ctx.fillStyle = accent
    ctx.strokeStyle = border
    ctx.lineWidth = 1 * state.dpr
    poly([p.p000, p.p100, p.p101, p.p001])
    ctx.fill()
    ctx.stroke()

    // front face
    ctx.globalAlpha = 0.03 + depth * 0.06
    ctx.fillStyle = border
    poly([p.p001, p.p101, p.p111, p.p011])
    ctx.fill()

    // right face hint
    ctx.globalAlpha = 0.02 + depth * 0.05
    ctx.fillStyle = border
    poly([p.p100, p.p101, p.p111, p.p110])
    ctx.fill()

    // highlight edge
    ctx.globalAlpha = 0.04 + shimmer * 0.08
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'
    ctx.lineWidth = 1.1 * state.dpr
    ctx.beginPath()
    ctx.moveTo(p.p001.x, p.p001.y)
    ctx.lineTo(p.p101.x, p.p101.y)
    ctx.stroke()
  }

  // character climbing
  const speed = 0.42
  const travel = stepsCount - 1
  const posT = ((now / 1000) * speed) % travel
  const idx = Math.floor(posT)
  const frac = posT - idx

  const a = stepCenter(idx)
  const b = stepCenter(Math.min(stepsCount - 1, idx + 1))
  const pos = lerp3(a, b, frac)
  pos.y -= thick * 0.75
  pos.y += Math.sin(now / 140) * (1.2 * state.dpr)

  const anchorR = rotate3d(pos, sinX, cosX, sinY, cosY, sinZ, cosZ)
  const anchor = project3d(anchorR, cam, cx, cy)
  const figureScale = clamp(anchor.scale, 0.35, 1.2)
  const base = 44 * state.dpr * figureScale

  const phase = (now / 1000) * 6.2
  const swing = Math.sin(phase)
  const swing2 = Math.sin(phase + Math.PI)

  const line = (x1, y1, x2, y2) => {
    ctx.beginPath()
    ctx.moveTo(anchor.x + x1, anchor.y + y1)
    ctx.lineTo(anchor.x + x2, anchor.y + y2)
    ctx.stroke()
  }

  ctx.globalAlpha = 0.22 + 0.22 * figureScale
  ctx.strokeStyle = accent
  ctx.lineWidth = 2.4 * state.dpr * figureScale
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const headR = base * 0.18
  const torso = base * 0.48
  const hipY = base * 0.24
  const shoulderY = -torso * 0.5
  const headY = shoulderY - headR * 1.35

  // torso
  line(0, shoulderY, 0, hipY)

  // head
  ctx.globalAlpha = 0.18 + 0.24 * figureScale
  ctx.beginPath()
  ctx.arc(anchor.x, anchor.y + headY, headR, 0, Math.PI * 2)
  ctx.stroke()

  // ponytail (simple curve)
  ctx.globalAlpha = 0.16 + 0.2 * figureScale
  ctx.beginPath()
  ctx.moveTo(anchor.x + headR * 0.2, anchor.y + headY + headR * 0.2)
  ctx.quadraticCurveTo(
    anchor.x + headR * 1.25,
    anchor.y + headY + headR * 0.95,
    anchor.x + headR * 0.55,
    anchor.y + headY + headR * 1.55,
  )
  ctx.stroke()

  // arms
  ctx.globalAlpha = 0.16 + 0.22 * figureScale
  line(0, shoulderY + headR * 0.7, -base * 0.28, shoulderY + base * 0.12 + swing * base * 0.06)
  line(0, shoulderY + headR * 0.7, base * 0.28, shoulderY + base * 0.12 + swing2 * base * 0.06)

  // legs
  const legTopY = hipY
  line(0, legTopY, -base * 0.22, base * 0.72 + swing * base * 0.08)
  line(0, legTopY, base * 0.22, base * 0.72 + swing2 * base * 0.08)

  // small glow step indicator under feet
  ctx.globalAlpha = 0.06 + 0.08 * figureScale
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.ellipse(anchor.x, anchor.y + base * 0.78, base * 0.22, base * 0.1, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.restore()
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

const VARIANT_MAP = {
  summary: 'flower',
  skills: 'stairs',
  projects: 'constellation',
  education: 'books',
  contact: 'waves',
}

export default function PageCanvas({ variant }) {
  const canvasRef = useRef(null)
  const typeForAttr = VARIANT_MAP[variant] || variant || 'constellation'

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return

    const type = VARIANT_MAP[variant] || variant || 'constellation'
    const rng = mulberry32(
      (String(type)
        .split('')
        .reduce((a, c) => a + c.charCodeAt(0), 0) +
        1337) |
        0,
    )

    const state = {
      animationFrame: 0,
      dpr: 1,
      width: 1,
      height: 1,
      cx: 0,
      cy: 0,
      radius: 220,
      lastTime: performance.now(),
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      tiltX: 0,
      tiltY: 0,
      targetTiltX: 0,
      targetTiltY: 0,
      running: true,
      disableAnimation: false,
      accent: '#aa3bff',
      border: 'rgba(170, 59, 255, 0.22)',
      palette: [],
      nodes: [],
      books: [],
      bubbles: [],
      audio: 0,
      beat: 0,
      _deckEl: null,
      _lastAudioReadAt: 0,
      _lastBubbleBurstAt: 0,
      _bubbleSpawnIdx: 0,
    }

    const renderStatic = () => {
      try {
        const now = performance.now()
        if (type === 'flower') drawFlower(ctx, state, now)
        else if (type === 'books') drawBooks(ctx, state, now)
        else if (type === 'waves') drawWaves(ctx, state, now)
        else if (type === 'orbit') drawOrbit(ctx, state, now)
        else if (type === 'stairs') drawStairs(ctx, state, now)
        else drawConstellation(ctx, state)
      } catch {
        // ignore
      }
    }

    const updateColors = () => {
      const root = getComputedStyle(document.documentElement)
      state.accent = normalizeColor(root.getPropertyValue('--accent'), '#aa3bff')
      state.border = normalizeColor(root.getPropertyValue('--accent-border'), 'rgba(170,59,255,0.4)')
      state.palette = makePaletteFromAccent(state.accent)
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

      // Size in CSS pixels, then convert to canvas pixels (DPR-aware).
      // The previous fixed cap made the animation look tiny on big / high-DPR screens.
      const minSideCss = Math.min(rect.width, rect.height)
      const radiusCss = clamp(minSideCss * 0.52, 260, 820)
      state.radius = radiusCss * state.dpr

      if (type === 'constellation') {
        state.nodes = makeNodes(110, rng, state.radius)
      }
      if (type === 'books') {
        const count = clamp(Math.round(minSideCss / 110), 8, 15)
        state.books = makeBooks(rng, count, state.radius)
      }

      // Subtle bubbles/particles layer (audio-reactive) for Option B.
      const bubbleCount = clamp(Math.round(minSideCss / 70), 18, 46)
      state.bubbles = makeBubbles(rng, bubbleCount, state.width, state.height, state.dpr)

      if (state.disableAnimation) {
        renderStatic()
      }
    }

    const draw = (now) => {
      if (!state.running) return

      const dt = clamp((now - state.lastTime) / 1000, 0, 0.05)
      state.lastTime = now

      state.tiltX += (state.targetTiltX - state.tiltX) * 0.08
      state.tiltY += (state.targetTiltY - state.tiltY) * 0.08

      state.rotY += dt * 0.22
      state.rotX += dt * 0.12
      state.rotZ += dt * 0.06

      // apply tilt
      state.rotX += state.tiltX * dt * 0.9
      state.rotY += state.tiltY * dt * 0.9

      readAudioVarsFromDeck(state, canvas, now)

      try {
        if (type === 'flower') drawFlower(ctx, state, now)
        else if (type === 'books') drawBooks(ctx, state, now)
        else if (type === 'waves') drawWaves(ctx, state, now)
        else if (type === 'orbit') drawOrbit(ctx, state, now)
        else if (type === 'stairs') drawStairs(ctx, state, now)
        else drawConstellation(ctx, state)

        stepAndDrawBubbles(ctx, state, now, dt, rng)
      } catch {
        state.running = false
        window.cancelAnimationFrame(state.animationFrame)
        return
      }

      state.animationFrame = window.requestAnimationFrame(draw)
    }

    const onResize = () => resize()

    const onVisibility = () => {
      if (state.disableAnimation) return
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

    const onPointerMove = (e) => {
      const rect = canvas.getBoundingClientRect()
      const x = (e.clientX - rect.left) / Math.max(1, rect.width)
      const y = (e.clientY - rect.top) / Math.max(1, rect.height)
      state.targetTiltY = (x - 0.5) * 1.2
      state.targetTiltX = (y - 0.5) * 0.75
    }

    const onPointerLeave = () => {
      state.targetTiltX = 0
      state.targetTiltY = 0
    }

    updateColors()
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    state.disableAnimation = Boolean(prefersReduced)
    if (state.disableAnimation) state.running = false

    resize()

    if (!state.disableAnimation) {
      state.animationFrame = window.requestAnimationFrame(draw)
    }

    window.addEventListener('resize', onResize, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)

    // The canvas is intentionally `pointer-events: none` so it never blocks UI.
    // Attach pointer tracking to the parent scene (events bubble from children).
    const scene = canvas.parentElement
    scene?.addEventListener('pointermove', onPointerMove, { passive: true })
    scene?.addEventListener('pointerleave', onPointerLeave, { passive: true })

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => resize())
        : null
    resizeObserver?.observe(scene || canvas)

    return () => {
      state.running = false
      window.cancelAnimationFrame(state.animationFrame)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVisibility)
      scene?.removeEventListener('pointermove', onPointerMove)
      scene?.removeEventListener('pointerleave', onPointerLeave)
      resizeObserver?.disconnect()
    }
  }, [variant])

  return (
    <canvas
      ref={canvasRef}
      className="pageCanvas"
      data-variant={typeForAttr}
      aria-hidden="true"
    />
  )
}
