import React, { useEffect, useRef } from 'react'

const hats = [
  ['....g..g..g.....','....ggggggg.....','....gggwggg.....'],
  ['......ccc.......','.....ccccc......','...cccccccccc...'],
  ['.....hhhhh......','....hhhhhhh.....','...hhh.h.hhh....'],
  ['....ww...ww.....','...wwwwwwwww....','....wwccwww.....'],
  ['.....ggggg......','....ggggggg.....','...ccgggggcc....'],
  ['....c.....c.....','...ccchhhccc....','...hhhhhhhhh....'],
]
const body = [
  '....hssssh......','...hsssssssh....','...hsissish.....','....ssssss......',
  '.....swws.......','...cccccccc.....','..ccwcggcwcc....','..ssccggccss....',
  '....cccccc......','....ii..ii......','...iii..iii.....',
]
const colors = ['#ad664d','#528987','#7575ae','#ae6682','#689157','#6189a8']
export function avatarFor(role) {
  return role.avatar ?? Array.from(role.id).reduce((n, c) => n + c.charCodeAt(0), 0) % hats.length
}
export function Portrait({ index, size = 58 }) {
  const ref = useRef(null)
  useEffect(() => {
    const ctx = ref.current.getContext('2d')
    const palette = { c: colors[index], h: '#563e42', s: '#eac39b', i: '#303344', g: '#e6ad53', w: '#fcf1d8' }
    ctx.clearRect(0, 0, 16, 16)
    ;[...hats[index], ...body].forEach((row, y) => Array.from(row).forEach((p, x) => {
      if (palette[p]) { ctx.fillStyle = palette[p]; ctx.fillRect(x, y + 1, 1, 1) }
    }))
  }, [index])
  return <canvas ref={ref} width="16" height="16" aria-hidden="true" style={{ width: size, height: size, imageRendering: 'pixelated' }}/>
}
