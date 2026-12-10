// Turns a libphonenumber-style national-number regex into a regex that accepts every
// PREFIX of a matching string. JS has no "partial match" mode, so we build one:
//   P(ab) = P(a) | a P(b)      P(x|y) = P(x) | P(y)      P(r{n,m}) = r{0,m-1} P(r)
// Supports the subset these patterns use: literals, [classes], \d, (?:groups), |, ?, {n}, {n,m}.
// Anything else throws, and the caller falls back to "everything is allowed".

export function prefixSource(src) {
  let i = 0
  const peek = () => src[i]

  function alt() {
    const branches = [seq()]
    while (peek() === '|') { i++; branches.push(seq()) }
    return branches.length === 1 ? branches[0] : { k: 'alt', b: branches, src: branches.map((b) => b.src).join('|') }
  }
  function seq() {
    const items = []
    const start = i
    while (i < src.length && peek() !== '|' && peek() !== ')') items.push(quantified())
    return { k: 'seq', items, src: src.slice(start, i) }
  }
  function atom() {
    const start = i
    const ch = peek()
    if (ch === '(') {
      if (src.slice(i, i + 3) !== '(?:') throw new Error('unsupported group')
      i += 3
      const inner = alt()
      if (peek() !== ')') throw new Error('unbalanced')
      i++
      return { k: 'grp', inner, src: src.slice(start, i) }
    }
    if (ch === '[') {
      i++
      while (i < src.length && peek() !== ']') i += peek() === '\\' ? 2 : 1
      i++
      return { k: 'lit', src: src.slice(start, i) }
    }
    if (ch === '\\') { i += 2; return { k: 'lit', src: src.slice(start, i) } }
    if ('*+.^$?{}'.includes(ch)) throw new Error('unsupported token ' + ch)
    i++
    return { k: 'lit', src: ch }
  }
  function quantified() {
    const start = i
    const a = atom()
    let min = 1, max = 1
    if (peek() === '?') { i++; min = 0; max = 1 }
    else if (peek() === '{') {
      const m = /^\{(\d+)(?:,(\d+))?\}/.exec(src.slice(i))
      if (!m) throw new Error('unsupported quantifier')
      i += m[0].length
      min = +m[1]; max = m[2] === undefined ? min : +m[2]
    } else if (peek() === '*' || peek() === '+') throw new Error('unbounded quantifier')
    return max === 1 && min === 1 ? a : { k: 'q', a, min, max, src: src.slice(start, i) }
  }

  // P(node): regex source matching every prefix (including empty) of strings the node matches
  function P(n) {
    switch (n.k) {
      case 'lit': return `${n.src}?`
      case 'grp': return P(n.inner)
      case 'alt': return `(?:${n.b.map(P).join('|')})`
      case 'q': {
        if (n.a.k === 'lit') return `${n.a.src}{0,${n.max}}`
        return `(?:${n.a.src}){0,${n.max - 1}}${P(n.a)}`
      }
      case 'seq': {
        const [first, ...rest] = n.items
        if (!first) return ''
        const tail = P({ k: 'seq', items: rest })
        if (first.k === 'lit') return `(?:${first.src}${tail})?`
        return `(?:${P(first)}|${first.src}${tail})`
      }
    }
  }

  const tree = alt()
  if (i !== src.length) throw new Error('trailing input')
  return P(tree)
}
