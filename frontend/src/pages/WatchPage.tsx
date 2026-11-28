import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Hls from 'hls.js'
import { AlertTriangle, ArrowLeft, Loader2, RefreshCw } from 'lucide-react'
import { toast } from '@/components/ui'
import { PlayerControls } from '@/components/media/PlayerControls'
import { useAuthStore } from '@/store/authStore'
import { usePlayerStore } from '@/store/playerStore'
import { useMovie, useStream, useTrackMovieView } from '@/hooks/useMovies'
import { saveWatchProgress } from '@/api/movies'
import { withWatermark } from '@/lib/cloudinary'

/**
 * Watermarked streaming page.
 * - HLS.js for Cloudinary derivatives, native <video> for MP4 fallbacks.
 * - Resume from the server-provided position on loadedmetadata.
 * - Progress PATCH every 10s + on pause/ended.
 * - Keyboard: space, ←/→ (±5s), ↑/↓ volume, f, m, j/l (±10s).
 * - The Cloudinary transform is baked into the HLS URL; a visible overlay
 *   watermark is layered on top as defense-in-depth (survives fullscreen).
 */
export default function WatchPage() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const { isAuthenticated } = useAuthStore()

  const { data: movie, isLoading } = useMovie(slug)
  const stream = useStream(slug, isAuthenticated)
  const trackView = useTrackMovieView()

  const videoRef = useRef<HTMLVideoElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const hlsRef = useRef<Hls | null>(null)
  const resumeApplied = useRef(false)
  const viewTracked = useRef(false)

  const [isFullscreen, setIsFullscreen] = useState(false)
  const [retryKey, setRetryKey] = useState(0)

  const setPlaying = usePlayerStore((s) => s.setPlaying)
  const setCurrentTime = usePlayerStore((s) => s.setCurrentTime)
  const setDuration = usePlayerStore((s) => s.setDuration)
  const setVolume = usePlayerStore((s) => s.setVolume)
  const setMuted = usePlayerStore((s) => s.setMuted)
  const setQuality = usePlayerStore((s) => s.setQuality)
  const setQualities = usePlayerStore((s) => s.setQualities)
  const setSubtitles = usePlayerStore((s) => s.setSubtitles)
  const setBuffering = usePlayerStore((s) => s.setBuffering)
  const setError = usePlayerStore((s) => s.setError)
  const reset = usePlayerStore((s) => s.reset)
  const error = usePlayerStore((s) => s.error)
  const buffering = usePlayerStore((s) => s.buffering)

  const streamPending = isAuthenticated && stream.isLoading
  // Playback metadata comes only from the authenticated /stream/ endpoint;
  // movie detail payloads intentionally omit raw media URLs.
  const hlsSource = stream.data?.hls_url ?? null
  const watermarkedHls = hlsSource ? withWatermark(hlsSource) : null
  const fallbackSource = stream.data?.video_url ?? null
  const source = streamPending ? null : (watermarkedHls ?? fallbackSource)
  const isHls = Boolean(source && /\.m3u8(\?|$)/i.test(source))
  const resumePercent = stream.data?.progress_percent ?? 0
  const resumePosition = stream.data?.resume_position ?? 0
  const subtitleTracks = stream.data?.subtitles ?? []

  // Fresh player state on every visit.
  useEffect(() => {
    reset()
    return () => reset()
  }, [reset])

  useEffect(() => {
    setSubtitles(stream.data?.subtitles ?? [])
  }, [stream.data?.subtitles, setSubtitles])

  // Fullscreen state (container, not just the <video>, so controls survive).
  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  // Attach the media source (HLS or progressive MP4).
  useEffect(() => {
    const video = videoRef.current
    if (!video || !source) return

    let disposed = false
    resumeApplied.current = false
    setError(null)
    setBuffering(true)

    if (isHls) {
      if (video.canPlayType('application/vnd.apple.mpegurl')) {
        // Safari/iOS native HLS.
        video.src = source
      } else if (Hls.isSupported()) {
        const hls = new Hls({ enableWorker: true })
        hlsRef.current = hls
        hls.loadSource(source)
        hls.attachMedia(video)

        hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
          if (disposed) return
          const levels = data.levels.map((level, index) => ({
            index,
            height: level.height,
            label: level.height ? `${level.height}p` : `Level ${index + 1}`,
          }))
          setQualities(levels)
          setBuffering(false)
        })

        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (disposed || !data.fatal) return
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            hls.startLoad()
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls.recoverMediaError()
          } else {
            setError('Playback failed. Please retry.')
            setBuffering(false)
            hls.destroy()
          }
        })
      } else {
        setError('HLS playback is not supported in this browser.')
        setBuffering(false)
      }
    } else {
      video.src = source
    }

    return () => {
      disposed = true
      hlsRef.current?.destroy()
      hlsRef.current = null
      video.removeAttribute('src')
      video.load()
    }
  }, [source, isHls, retryKey, setBuffering, setError, setQualities])

  // Resume once metadata is available.
  const applyResume = useCallback(() => {
    const video = videoRef.current
    if (!video || resumeApplied.current) return
    resumeApplied.current = true
    const target = resumePosition > 0
      ? resumePosition
      : resumePercent > 0 && Number.isFinite(video.duration) && video.duration > 0
        ? (resumePercent / 100) * video.duration
        : 0
    if (target > 1 && (!video.duration || target < video.duration - 3)) {
      video.currentTime = target
      toast.info('Resumed where you left off.')
    }
  }, [resumePercent, resumePosition])

  const togglePlay = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      // Autoplay policies can reject this; the user can simply press play.
      void video.play().catch(() => setBuffering(false))
    } else {
      video.pause()
    }
  }, [setBuffering])

  const skip = useCallback((delta: number) => {
    const video = videoRef.current
    if (!video) return
    const max = Number.isFinite(video.duration) ? video.duration : video.currentTime + Math.abs(delta)
    video.currentTime = Math.max(0, Math.min(max, video.currentTime + delta))
  }, [])

  const changeVolume = useCallback((value: number) => {
    const video = videoRef.current
    if (!video) return
    const next = Math.max(0, Math.min(1, value))
    video.volume = next
    video.muted = next === 0
  }, [])

  const toggleMute = useCallback(() => {
    const video = videoRef.current
    if (video) video.muted = !video.muted
  }, [])

  const toggleFullscreen = useCallback(async () => {
    const container = containerRef.current
    if (!container) return
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await container.requestFullscreen()
    } catch {
      /* Fullscreen can be blocked by the browser; controls still work. */
    }
  }, [])

  const changeQuality = useCallback((value: string) => {
    setQuality(value)
    const hls = hlsRef.current
    if (!hls) return
    if (value === 'auto') {
      hls.currentLevel = -1
      return
    }
    const index = Number(value)
    if (Number.isFinite(index)) hls.currentLevel = index
  }, [setQuality])

  const toggleSubtitles = useCallback(() => {
    const { subtitles: tracks, activeSubtitle, setActiveSubtitle: setActive } =
      usePlayerStore.getState()
    if (tracks.length === 0) return
    setActive(activeSubtitle === 'off' ? (tracks[0]?.srclang ?? 'on') : 'off')
  }, [])

  const persistProgress = useCallback(() => {
    const video = videoRef.current
    if (!isAuthenticated || !slug || !video || !video.duration) return
    const percent = (video.currentTime / video.duration) * 100
    void saveWatchProgress(slug, percent).catch(() => {
      /* progress saving is best-effort */
    })
  }, [isAuthenticated, slug])

  // Save every 10 seconds while playing.
  useEffect(() => {
    if (!isAuthenticated || !slug) return
    const interval = window.setInterval(() => {
      const video = videoRef.current
      if (!video || video.paused || !video.duration) return
      const percent = (video.currentTime / video.duration) * 100
      void saveWatchProgress(slug, percent).catch(() => {
        /* best-effort */
      })
    }, 10_000)
    return () => window.clearInterval(interval)
  }, [isAuthenticated, slug])

  const handlePlay = useCallback(() => {
    setPlaying(true)
    if (!viewTracked.current && slug) {
      viewTracked.current = true
      trackView.mutate(slug)
    }
  }, [setPlaying, slug, trackView])

  const handlePause = useCallback(() => {
    setPlaying(false)
    persistProgress()
  }, [setPlaying, persistProgress])

  const handleTimeUpdate = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    setCurrentTime(video.currentTime)
    setDuration(Number.isFinite(video.duration) ? video.duration : 0)
  }, [setCurrentTime, setDuration])

  const handleVolumeChange = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    setVolume(video.volume)
    setMuted(video.muted)
  }, [setVolume, setMuted])

  const handleEnded = useCallback(() => {
    setPlaying(false)
    if (isAuthenticated && slug) {
      void saveWatchProgress(slug, 100).catch(() => {
        /* best-effort */
      })
    }
    toast.success('Thanks for watching!')
  }, [isAuthenticated, setPlaying, slug])

  // Keyboard shortcuts.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return
      }
      const video = videoRef.current
      if (!video) return

      switch (event.key) {
        case ' ':
          event.preventDefault()
          togglePlay()
          break
        case 'ArrowLeft':
          event.preventDefault()
          skip(-5)
          break
        case 'ArrowRight':
          event.preventDefault()
          skip(5)
          break
        case 'ArrowUp':
          event.preventDefault()
          changeVolume(video.volume + 0.1)
          break
        case 'ArrowDown':
          event.preventDefault()
          changeVolume(video.volume - 0.1)
          break
        case 'f':
        case 'F':
          void toggleFullscreen()
          break
        case 'm':
        case 'M':
          toggleMute()
          break
        case 'j':
        case 'J':
          skip(-10)
          break
        case 'l':
        case 'L':
          skip(10)
          break
        default:
          break
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [togglePlay, skip, changeVolume, toggleFullscreen, toggleMute])

  const retry = useCallback(() => {
    setError(null)
    setRetryKey((key) => key + 1)
    if (isAuthenticated) void stream.refetch()
  }, [isAuthenticated, setError, stream])

  if (isLoading || streamPending) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black">
        <Loader2 className="h-10 w-10 animate-spin text-brand-red" aria-label="Loading" />
      </div>
    )
  }

  if (!movie) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black">
        <p className="text-muted-white">Movie not found.</p>
        <button onClick={() => navigate('/')} className="text-brand-red hover:underline">
          Back to Home
        </button>
      </div>
    )
  }

  if (!source) {
    const needsSignIn = !isAuthenticated
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black px-6 text-center">
        <p className="text-xl font-bold text-white">{movie.title}</p>
        <p className="max-w-md text-muted-white">
          {needsSignIn
            ? 'Sign in to watch this movie.'
            : 'No stream is attached to this movie yet. Add a Cloudinary video or an external video URL in the admin panel.'}
        </p>
        <div className="flex gap-3">
          <button onClick={() => navigate(-1)} className="text-brand-red hover:underline">
            Go back
          </button>
          {needsSignIn ? (
            <button onClick={() => navigate('/login')} className="text-brand-red hover:underline">
              Sign in
            </button>
          ) : (
            <button onClick={retry} className="text-brand-red hover:underline">
              Retry
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="fixed inset-0 z-50 bg-black">
      <video
        ref={videoRef}
        className="h-full w-full object-contain"
        onClick={togglePlay}
        onLoadedMetadata={applyResume}
        onPlay={handlePlay}
        onPause={handlePause}
        onTimeUpdate={handleTimeUpdate}
        onVolumeChange={handleVolumeChange}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => setBuffering(false)}
        onCanPlay={() => setBuffering(false)}
        onEnded={handleEnded}
        onError={() => {
          if (!isHls) {
            setError('This video could not be loaded.')
            setBuffering(false)
          }
        }}
        autoPlay
        playsInline
      >
        {subtitleTracks.map((track) => (
          <track
            key={track.src}
            kind="subtitles"
            src={track.src}
            srcLang={track.srclang}
            label={track.label}
            default={track.default}
          />
        ))}
      </video>

      {/* Buffering spinner */}
      {buffering && !error && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <Loader2 className="h-10 w-10 animate-spin text-brand-red" aria-label="Buffering" />
        </div>
      )}

      {/* Visible defense-in-depth watermark (baked transform is primary). */}
      <img
        src="/watermark.svg"
        alt=""
        aria-hidden
        className="pointer-events-none absolute bottom-24 right-4 z-10 w-24 select-none opacity-40 sm:w-32"
      />

      {/* Top chrome */}
      <div className="absolute inset-x-0 top-0 z-20 flex items-center gap-4 bg-gradient-to-b from-black/80 to-transparent p-4">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Back"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white transition hover:bg-brand-red focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-red"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </button>
        <p className="truncate font-semibold text-white">{movie.title}</p>
      </div>

      <PlayerControls
        onTogglePlay={togglePlay}
        onSeek={(time) => {
          const video = videoRef.current
          if (video) video.currentTime = time
        }}
        onSkip={skip}
        onToggleMute={toggleMute}
        onVolumeChange={changeVolume}
        onQualityChange={changeQuality}
        onToggleFullscreen={() => void toggleFullscreen()}
        onToggleSubtitles={toggleSubtitles}
        isFullscreen={isFullscreen}
      />

      {/* Error state with retry */}
      {error && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-black/85 px-6 text-center">
          <AlertTriangle className="h-10 w-10 text-brand-red" aria-hidden />
          <p className="max-w-md text-white">{error}</p>
          <button
            type="button"
            onClick={retry}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-red px-4 py-2 font-semibold text-white transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <RefreshCw className="h-4 w-4" aria-hidden /> Retry
          </button>
        </div>
      )}
    </div>
  )
}
