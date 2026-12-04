import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Snow } from './components/Snow'
import { activeLineIndex, useLyrics, type Line } from './lyrics'
import { useKaraoke } from './useKaraoke'

const formatTime = (value: number) => {
  if (!Number.isFinite(value) || value < 0) return '0:00'
  const minutes = Math.floor(value / 60)
  const seconds = Math.floor(value % 60)
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="icon">
      <path d="M8 5.5v13l11-6.5-11-6.5Z" fill="currentColor" />
    </svg>
  )
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="icon">
      <path d="M7.5 5h3v14h-3zM13.5 5h3v14h-3z" fill="currentColor" />
    </svg>
  )
}

function RewindIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="icon">
      <path
        d="M12 5a7 7 0 1 1-6.6 4.7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="M5.2 3.4v5.6h5.6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <text x="12" y="15.6" textAnchor="middle" fontSize="6.4" fill="currentColor" fontFamily="inherit">
        15
      </text>
    </svg>
  )
}

function RestartIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="icon">
      <path d="M7 5.5h2v13H7z" fill="currentColor" />
      <path d="M19 5.5v13L9.5 12 19 5.5Z" fill="currentColor" />
    </svg>
  )
}

function YouTubeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="source-link__icon">
      <path
        d="M21.6 7.2a2.6 2.6 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.6 2.6 0 0 0 2.4 7.2 27 27 0 0 0 2 12a27 27 0 0 0 .4 4.8 2.6 2.6 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.6 2.6 0 0 0 1.8-1.8A27 27 0 0 0 22 12a27 27 0 0 0-.4-4.8Z"
        fill="currentColor"
      />
      <path d="M10 15V9l5.2 3-5.2 3Z" fill="#0b1f16" />
    </svg>
  )
}

type LyricsPaneProps = {
  lines: Line[]
  active: number
  time: number
  empty: boolean
}

function LyricsPane({ lines, active, time, empty }: LyricsPaneProps) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const activeRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    const scroller = scrollerRef.current
    const element = activeRef.current
    if (!scroller || !element) return
    const target = element.offsetTop - scroller.clientHeight / 2 + element.clientHeight / 2
    scroller.scrollTo({ top: Math.max(0, target), behavior: 'smooth' })
  }, [active])

  if (empty) {
    return (
      <div className="lyrics lyrics--empty">
        <p className="line line--active">Songtext lädt …</p>
      </div>
    )
  }

  return (
    <div className="lyrics" ref={scrollerRef}>
      <div className="lyrics__inner">
        {lines.map((line, index) => {
          const isActive = index === active
          const className = ['line', isActive && 'line--active', index < active && 'line--past']
            .filter(Boolean)
            .join(' ')

          return (
            <p
              key={`${index}-${line.start}`}
              ref={isActive ? activeRef : undefined}
              className={className}
            >
              {isActive && line.words.length > 0
                ? line.words.map((word, wordIndex) => (
                    <span
                      key={wordIndex}
                      className={word.start <= time ? 'word word--sung' : 'word'}
                    >
                      {word.text}{' '}
                    </span>
                  ))
                : line.text}
            </p>
          )
        })}
      </div>
    </div>
  )
}

export default function App() {
  const karaoke = useKaraoke()
  const { lyrics, error: lyricsError } = useLyrics()
  const [scrub, setScrub] = useState<number | null>(null)
  const scrubRef = useRef<number | null>(null)

  const ready = karaoke.status === 'ready'
  const lines = lyrics?.lines ?? []
  const shownTime = scrub ?? karaoke.position
  const detected = activeLineIndex(lines, shownTime)
  // During the intro, focus the first line so the screen isn't a wall of grey.
  const active = detected === -1 && lines.length > 0 && shownTime < lines[0].start ? 0 : detected
  const fill = karaoke.duration > 0 ? `${(shownTime / karaoke.duration) * 100}%` : '0%'

  const commitScrub = useCallback(() => {
    const value = scrubRef.current
    scrubRef.current = null
    setScrub(null)
    if (value != null) karaoke.seek(value)
  }, [karaoke])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const typing =
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLButtonElement
      if (event.code === 'Space' && !typing) {
        event.preventDefault()
        karaoke.toggle()
      }
      if (event.code === 'ArrowLeft' && !typing) karaoke.skip(-15)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [karaoke])

  return (
    <div className="app">
      <Snow />
      <div className="glow glow--red" aria-hidden="true" />
      <div className="glow glow--gold" aria-hidden="true" />

      <header className="masthead">
        <p className="eyebrow">Weihnachtskaraoke</p>
        <h1>Weihnachten im Büro</h1>
        <p className="byline">Plankton</p>
        <div className="ornament" aria-hidden="true">
          <span />
          <b>❄</b>
          <span />
        </div>
      </header>

      <LyricsPane
        lines={lines}
        active={active}
        time={shownTime}
        empty={lines.length === 0 && !lyricsError}
      />

      {lyricsError && <p className="hint">{lyricsError}</p>}
      {karaoke.status === 'error' && <p className="hint">{karaoke.error}</p>}

      <footer className="deck">
        <div className="scrub">
          <input
            className="range range--scrub"
            type="range"
            min={0}
            max={Math.max(karaoke.duration, 0.1)}
            step={0.01}
            value={Math.min(shownTime, karaoke.duration)}
            style={{ '--fill': fill } as CSSProperties}
            onChange={(event) => {
              const value = Number(event.target.value)
              scrubRef.current = value
              setScrub(value)
            }}
            onPointerUp={commitScrub}
            onPointerCancel={commitScrub}
            onKeyUp={commitScrub}
            disabled={!ready}
            aria-label="Wiedergabeposition"
          />
          <div className="times">
            <span>{formatTime(shownTime)}</span>
            <span>−{formatTime(Math.max(0, karaoke.duration - shownTime))}</span>
          </div>
        </div>

        <div className="transport">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => karaoke.seek(0)}
            disabled={!ready}
            aria-label="Von vorne beginnen"
          >
            <RestartIcon />
          </button>

          <button
            type="button"
            className="btn btn--play"
            onClick={karaoke.toggle}
            disabled={!ready}
            aria-label={karaoke.playing ? 'Pause' : 'Abspielen'}
          >
            {karaoke.playing ? <PauseIcon /> : <PlayIcon />}
          </button>

          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => karaoke.skip(-15)}
            disabled={!ready}
            aria-label="15 Sekunden zurück"
          >
            <RewindIcon />
          </button>
        </div>

        <div className="crossfade">
          <div className="crossfade__labels" aria-hidden="true">
            <span>Instrumental</span>
            <span className="crossfade__centre">Mix</span>
            <span>Gesang</span>
          </div>
          <div className="crossfade__slider">
            <input
              className="range range--mix"
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={karaoke.mix}
              style={{ '--fill': `${karaoke.mix * 100}%` } as CSSProperties}
              onChange={(event) => {
                const raw = Number(event.target.value)
                // Soft detent: land exactly on the 50/50 mix without fighting the drag.
                const snapped = Math.abs(raw - 0.5) < 0.04 ? 0.5 : raw
                karaoke.setMix(snapped)
              }}
              disabled={!ready}
              aria-label="Crossfader: Instrumental, Mix oder Gesang"
            />
            <span className="crossfade__tick" aria-hidden="true" />
          </div>
        </div>
      </footer>

      {karaoke.status === 'loading' && (
        <div className="loading" role="status">
          <div className="loading__inner">
            <span className="spinner" aria-hidden="true" />
            <p>Karaoke wird geladen …</p>
          </div>
        </div>
      )}

      <a
        className="source-link"
        href="https://www.youtube.com/watch?v=zbnXcsfcEgI"
        target="_blank"
        rel="noopener noreferrer"
      >
        <YouTubeIcon />
        Original auf YouTube
      </a>
    </div>
  )
}
