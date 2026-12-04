import { useEffect, useState } from 'react'

export type Word = {
  text: string
  start: number
  end: number
}

export type Line = {
  start: number
  end: number
  text: string
  words: Word[]
}

export type Lyrics = {
  title: string
  artist: string
  lines: Line[]
}

type LyricsState = {
  lyrics: Lyrics | null
  error: string | null
}

export function useLyrics(): LyricsState {
  const [state, setState] = useState<LyricsState>({ lyrics: null, error: null })

  useEffect(() => {
    let cancelled = false
    fetch(`${import.meta.env.BASE_URL}lyrics.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`lyrics.json → HTTP ${res.status}`)
        return res.json() as Promise<Lyrics>
      })
      .then((lyrics) => {
        if (!cancelled) setState({ lyrics, error: null })
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setState({
            lyrics: null,
            error: err instanceof Error ? err.message : 'Songtext nicht gefunden',
          })
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  return state
}

/** Index of the line being sung at `time`, or -1 between lines. */
export function activeLineIndex(lines: Line[], time: number): number {
  let lo = 0
  let hi = lines.length - 1
  let found = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (lines[mid].start <= time) {
      found = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
  if (found === -1) return -1
  // Keep the last line on screen while the next one is still coming.
  return time <= lines[found].end + 0.8 ? found : -1
}
