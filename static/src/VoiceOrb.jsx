import { useEffect, useRef } from 'react'

function drawWave(canvas) {
  const ctx = canvas.getContext('2d')
  const size = canvas.width
  ctx.clearRect(0, 0, size, size)
  ctx.save()
  ctx.scale(size / 600, size / 600)
  // Each row follows the same swell at a slightly different depth.
  for (let row = 0; row < 68; row++) {
    const depth = row / 67
    const color = ctx.createLinearGradient(105, 0, 520, 0)
    color.addColorStop(0, 'rgba(180, 230, 165, 0)')
    color.addColorStop(.42, 'rgba(184, 226, 148, .6)')
    color.addColorStop(.84, '#e1ff91')
    color.addColorStop(1, 'rgba(224, 255, 154, 0)')
    ctx.fillStyle = color
    ctx.globalAlpha = .16 + .76 * Math.sin(depth * Math.PI)
    for (let column = 0; column < 112; column++) {
      const u = column / 111
      const x = 95 + 420 * u + 26 * Math.sin(depth * 5 + u * 6)
      const wave = Math.sin(10 * u - 2.5 * depth) + .44 * Math.sin(18 * u + 3 * depth)
      const y = 215 + depth * 94 + wave * 49 * Math.sin(Math.PI * u) + 22 * Math.cos(u * 5)
      ctx.beginPath()
      ctx.arc(x, y, 1.05 + .6 * u, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()
}

export function VoiceOrb() {
  const canvas = useRef(null)
  useEffect(() => drawWave(canvas.current), [])
  return <div className="voice-orb" aria-hidden="true">
    <canvas ref={canvas} width="1200" height="1200" />
  </div>
}
