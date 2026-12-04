import { useCallback, useEffect, useRef, useState } from 'react'

type Stem = 'vocals' | 'instrumental'

const BASE = import.meta.env.BASE_URL

const TRACKS: Record<Stem, string> = {
  vocals: `${BASE}audio/vocals.mp3`,
  instrumental: `${BASE}audio/instrumental.mp3`,
}

/** Small lead-in so both stems start on the same audio clock tick. */
const START_LEAD = 0.06
const MASTER_LEVEL = 0.9
const MIX_STORAGE_KEY = 'karaoke:crossfader'

function readStoredMix(): number {
  if (typeof window === 'undefined') return 0
  try {
    const raw = window.localStorage.getItem(MIX_STORAGE_KEY)
    if (raw == null) return 0
    const value = Number(raw)
    if (!Number.isFinite(value)) return 0
    return Math.min(Math.max(value, 0), 1)
  } catch {
    return 0
  }
}

export type KaraokeStatus = 'idle' | 'loading' | 'ready' | 'error'

type Gains = Record<Stem, GainNode>

export function useKaraoke() {
  const ctxRef = useRef<AudioContext | null>(null)
  const buffersRef = useRef<Record<Stem, AudioBuffer> | null>(null)
  const gainsRef = useRef<Gains | null>(null)
  const fadeRef = useRef<GainNode | null>(null)
  const sourcesRef = useRef<AudioBufferSourceNode[]>([])
  const anchorRef = useRef(0)
  const offsetRef = useRef(0)
  const durationRef = useRef(0)
  const playingRef = useRef(false)
  const frameRef = useRef(0)
  const mixRef = useRef(0)

  const [status, setStatus] = useState<KaraokeStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState(0)
  const [mix, setMix] = useState(readStoredMix)

  const applyMix = useCallback((value: number) => {
    const ctx = ctxRef.current
    const gains = gainsRef.current
    if (!ctx || !gains) return
    // Equal-power crossfade keeps perceived loudness steady in the middle.
    const angle = (value * Math.PI) / 2
    const now = ctx.currentTime
    gains.vocals.gain.setTargetAtTime(Math.sin(angle), now, 0.02)
    gains.instrumental.gain.setTargetAtTime(Math.cos(angle), now, 0.02)
  }, [])

  useEffect(() => {
    mixRef.current = mix
    applyMix(mix)
    try {
      window.localStorage.setItem(MIX_STORAGE_KEY, String(mix))
    } catch {
      /* private mode / storage disabled — the fader still works */
    }
  }, [mix, applyMix])

  useEffect(() => {
    let cancelled = false

    async function load() {
      setStatus('loading')
      try {
        const ctx = new AudioContext()
        const master = ctx.createGain()
        master.gain.value = MASTER_LEVEL
        master.connect(ctx.destination)

        const fade = ctx.createGain()
        fade.gain.value = 1
        fade.connect(master)

        const gains: Gains = {
          vocals: ctx.createGain(),
          instrumental: ctx.createGain(),
        }
        // Start where the crossfader currently sits instead of both stems at full.
        const startAngle = (mixRef.current * Math.PI) / 2
        gains.vocals.gain.value = Math.sin(startAngle)
        gains.instrumental.gain.value = Math.cos(startAngle)
        gains.vocals.connect(fade)
        gains.instrumental.connect(fade)

        const decode = async (url: string) => {
          const res = await fetch(url)
          if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`)
          return ctx.decodeAudioData(await res.arrayBuffer())
        }

        const [vocals, instrumental] = await Promise.all([
          decode(TRACKS.vocals),
          decode(TRACKS.instrumental),
        ])

        if (cancelled) {
          await ctx.close()
          return
        }

        ctxRef.current = ctx
        fadeRef.current = fade
        gainsRef.current = gains
        buffersRef.current = { vocals, instrumental }
        durationRef.current = instrumental.duration
        setDuration(instrumental.duration)
        setStatus('ready')
      } catch (err) {
        console.error(err)
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Audio konnte nicht geladen werden')
          setStatus('error')
        }
      }
    }

    void load()
    return () => {
      cancelled = true
      cancelAnimationFrame(frameRef.current)
      void ctxRef.current?.close()
      ctxRef.current = null
    }
  }, [])

  const currentPosition = useCallback(() => {
    const ctx = ctxRef.current
    if (!ctx || !playingRef.current) return offsetRef.current
    const pos = ctx.currentTime - anchorRef.current
    return Math.min(Math.max(pos, 0), durationRef.current)
  }, [])

  const stopSources = useCallback((fade: boolean) => {
    const ctx = ctxRef.current
    const fadeNode = fadeRef.current
    const nodes = sourcesRef.current
    sourcesRef.current = []
    if (!ctx || nodes.length === 0) return

    const kill = () => {
      for (const node of nodes) {
        try {
          node.stop()
        } catch {
          /* already stopped */
        }
        node.disconnect()
      }
    }

    if (!fade || !fadeNode) {
      kill()
      return
    }

    const now = ctx.currentTime
    fadeNode.gain.cancelScheduledValues(now)
    fadeNode.gain.setValueAtTime(fadeNode.gain.value, now)
    fadeNode.gain.linearRampToValueAtTime(0, now + 0.025)
    window.setTimeout(() => {
      kill()
      const current = ctxRef.current
      if (current) fadeNode.gain.setValueAtTime(1, current.currentTime)
    }, 45)
  }, [])

  const startSources = useCallback((from: number) => {
    const ctx = ctxRef.current
    const buffers = buffersRef.current
    const gains = gainsRef.current
    const fadeNode = fadeRef.current
    if (!ctx || !buffers || !gains || !fadeNode) return

    const now = ctx.currentTime
    fadeNode.gain.cancelScheduledValues(now)
    fadeNode.gain.setValueAtTime(1, now)

    const startAt = now + START_LEAD
    for (const stem of ['instrumental', 'vocals'] as const) {
      const node = ctx.createBufferSource()
      node.buffer = buffers[stem]
      node.connect(gains[stem])
      node.start(startAt, from)
      sourcesRef.current.push(node)
    }
    anchorRef.current = startAt - from
  }, [])

  const tick = useCallback(() => {
    if (!playingRef.current) return
    const pos = currentPosition()
    setPosition(pos)
    if (pos >= durationRef.current - 0.02) {
      playingRef.current = false
      offsetRef.current = durationRef.current
      setPosition(durationRef.current)
      setPlaying(false)
      stopSources(true)
      return
    }
    frameRef.current = requestAnimationFrame(tick)
  }, [currentPosition, stopSources])

  const play = useCallback(async () => {
    const ctx = ctxRef.current
    if (!ctx || !buffersRef.current) return
    if (ctx.state === 'suspended') await ctx.resume()

    const from = offsetRef.current >= durationRef.current - 0.1 ? 0 : offsetRef.current
    offsetRef.current = from
    stopSources(false)
    startSources(from)
    playingRef.current = true
    setPlaying(true)
    setPosition(from)
    cancelAnimationFrame(frameRef.current)
    frameRef.current = requestAnimationFrame(tick)
  }, [startSources, stopSources, tick])

  const pause = useCallback(() => {
    const pos = currentPosition()
    playingRef.current = false
    cancelAnimationFrame(frameRef.current)
    offsetRef.current = pos
    setPosition(pos)
    setPlaying(false)
    stopSources(true)
  }, [currentPosition, stopSources])

  const toggle = useCallback(() => {
    if (playingRef.current) pause()
    else void play()
  }, [pause, play])

  const seek = useCallback(
    (time: number) => {
      const clamped = Math.min(Math.max(time, 0), durationRef.current)
      offsetRef.current = clamped
      setPosition(clamped)
      if (playingRef.current) {
        cancelAnimationFrame(frameRef.current)
        stopSources(false)
        startSources(clamped)
        frameRef.current = requestAnimationFrame(tick)
      }
    },
    [startSources, stopSources, tick],
  )

  const skip = useCallback(
    (delta: number) => {
      seek(currentPosition() + delta)
    },
    [currentPosition, seek],
  )

  return {
    status,
    error,
    playing,
    position,
    duration,
    mix,
    setMix,
    play,
    pause,
    toggle,
    seek,
    skip,
  }
}
