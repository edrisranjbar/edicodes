const youtubeHosts = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'www.youtube-nocookie.com', 'youtube-nocookie.com'])

function startSeconds(value) {
  if (/^\d{1,7}s?$/.test(value)) return Number(value.replace(/s$/, ''))
  const units = /^(?:(\d{1,3})h)?(?:(\d{1,3})m)?(?:(\d{1,3})s)?$/.exec(value)
  return units ? Number(units[1] || 0) * 3600 + Number(units[2] || 0) * 60 + Number(units[3] || 0) : 0
}

// Paste-friendly input; only the src is considered and no submitted HTML is rendered.
export function normalizeLessonVideo(input) {
  let source = String(input ?? '').trim()
  if (source.length > 2000) return null
  if (source.startsWith('<')) {
    const iframe = /^<iframe\b([^<>]*)>\s*<\/iframe\s*>$/i.exec(source)
    source = iframe?.[1].match(/(?:^|\s)src\s*=\s*(?:"([^"]+)"|'([^']+)')/i)
    source = (source?.[1] || source?.[2] || '').replaceAll('&amp;', '&')
  }
  if (!source.startsWith('https://')) return null
  let url
  try { url = new URL(source) } catch { return null }
  if (url.protocol !== 'https:' || url.port || url.username || url.password) return null

  let id
  if (url.hostname === 'youtu.be') {
    id = url.pathname.slice(1)
  } else if (youtubeHosts.has(url.hostname)) {
    id = url.pathname === '/watch'
      ? url.searchParams.get('v')
      : /^\/(?:embed|shorts|live)\/([^/]+)\/?$/.exec(url.pathname)?.[1]
  }
  if (/^[A-Za-z0-9_-]{11}$/.test(id || '')) {
    const start = startSeconds(url.searchParams.get('start') || url.searchParams.get('t') || '')
    return `https://www.youtube-nocookie.com/embed/${id}${start ? '?start=' + start : ''}`
  }
  if (['aparat.com', 'www.aparat.com'].includes(url.hostname)) {
    const match = /^(?:\/v\/|\/video\/video\/embed\/videohash\/)([A-Za-z0-9]{3,32})(?:\/vt\/frame)?\/?$/.exec(url.pathname)
    if (match && !/^(?:APARAT_HASH|PLACEHOLDER)$/i.test(match[1])) return `https://www.aparat.com/video/video/embed/videohash/${match[1]}/vt/frame`
  }
  return null
}
