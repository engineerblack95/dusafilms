import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Maximize, Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { Select, toast } from '@/components/ui'
import { api } from '@/api/client'
import { useAuthStore } from '@/store/authStore'
import { useMovie, useTrackMovieView } from '@/hooks/useMovies'

const SPEEDS = ['0.5', '1', '1.25', '1.5', '2']

/**
 * Full-screen minimal player. Uses the plain <video> element — the
 * streaming upgrade (HLS / object storage) is a documented future task.
 * Saves watch progress for signed-in users (throttled to 10s).
 */
export default function WatchPage() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const { data: movie, isLoading } = useMovie(slug)
  const { isAuthenticated } = useAuthStore()

  const videoRef = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [speed, setSpeed] = useState('1')
  const [progress, setProgress] = useState(0) // 0–100
  const lastSaved = useRef(0)
  const trackView = useTrackMovieView()
  const viewTracked = useRef(false)

  // Count a view once per player session (first actual playback).
  const onPlayStart = () => {
    setPlaying(true)
    if (!viewTracked.current && slug) {
      viewTracked.current = true
      trackView.mutate(slug)
    }
  }

  // Save progress (authenticated users only, every >=10% or 10s)
  const saveProgress = async (percent: number) => {
    if (!isAuthenticated || !slug) return
    const now = Date.now()
    if (now - lastSaved.current < 10_000) return
    lastSaved.current = now
    try {
      await api.post('/progress/', { movie_slug: slug, progress_percent: percent })
    } catch {
      /* progress saving is best-effort */
    }
  }

  const onTimeUpdate = () => {
    const v = videoRef.current
    if (!v || !v.duration) return
    const pct = (v.currentTime / v.duration) * 100
    setProgress(pct)
    void saveProgress(pct)
  }

  const togglePlay = () => {
    const v = videoRef.current
    if (!v) return
    if (v.paused) void v.play()
    else v.pause()
  }

  const toggleMute = () => {
    const v = videoRef.current
    if (!v) return
    v.muted = !v.muted
    setMuted(v.muted)
  }

  const changeSpeed = (s: string) => {
    const v = videoRef.current
    setSpeed(s)
    if (v) v.playbackRate = Number(s)
  }

  const fullscreen = () => {
    const v = videoRef.current
    if (v?.requestFullscreen) void v.requestFullscreen()
  }

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const v = videoRef.current
    if (!v || !v.duration) return
    const rect = e.currentTarget.getBoundingClientRect()
    v.currentTime = ((e.clientX - rect.left) / rect.width) * v.duration
  }

  if (isLoading) {
    return <div className="fixed inset-0 flex items-center justify-center bg-black text-muted-white">Loading…</div>
  }

  if (!movie) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-black">
        <p className="text-muted-white">Movie not found.</p>
        <button onClick={() => navigate('/')} className="text-brand-red hover:underline">
          Back to Home
        </button>
      </div>
    )
  }

  if (!movie.video_url) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-black px-6 text-center">
        <p className="text-xl font-bold">{movie.title}</p>
        <p className="max-w-md text-muted-white">
          No video source is attached to this movie yet. Add one in the admin panel.
        </p>
        <button onClick={() => navigate(-1)} className="text-brand-red hover:underline">
          Go back
        </button>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-50 bg-black">
      <video
        ref={videoRef}
        src={movie.video_url}
        className="h-full w-full object-contain"
        onClick={togglePlay}
        onPlay={onPlayStart}
        onPause={() => setPlaying(false)}
        onTimeUpdate={onTimeUpdate}
        onEnded={() => {
          void saveProgress(100)
          toast.success('Thanks for watching!')
        }}
        autoPlay
        playsInline
      />

      {/* Top chrome */}
      <div className="absolute inset-x-0 top-0 flex items-center gap-4 bg-gradient-to-b from-black/80 to-transparent p-4">
        <button
          onClick={() => navigate(-1)}
          aria-label="Back"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white transition hover:bg-brand-red"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </button>
        <p className="truncate font-semibold text-white">{movie.title}</p>
      </div>

      {/* Bottom controls */}
      <div className="absolute inset-x-0 bottom-0 space-y-2 bg-gradient-to-t from-black/90 to-transparent p-4 pt-10">
        {/* Seek bar */}
        <div
          onClick={seek}
          role="slider"
          aria-label="Seek"
          aria-valuenow={Math.round(progress)}
          aria-valuemin={0}
          aria-valuemax={100}
          tabIndex={0}
          className="group h-1.5 w-full cursor-pointer rounded-full bg-white/20"
        >
          <div
            className="h-full rounded-full bg-brand-red shadow-red-glow-sm transition-[width] duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="flex items-center gap-3 text-white">
          <button onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'} className="p-2 transition hover:text-brand-red">
            {playing ? <Pause className="h-6 w-6" aria-hidden /> : <Play className="h-6 w-6 fill-white" aria-hidden />}
          </button>
          <button onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'} className="p-2 transition hover:text-brand-red">
            {muted ? <VolumeX className="h-6 w-6" aria-hidden /> : <Volume2 className="h-6 w-6" aria-hidden />}
          </button>
          <span className="ml-auto text-xs text-muted-white tabular-nums">{Math.round(progress)}%</span>
          <Select
            value={speed}
            onChange={(e) => changeSpeed(e.target.value)}
            aria-label="Playback speed"
            className="w-24 border-white/20 bg-black/60 py-1.5 text-xs"
          >
            {SPEEDS.map((s) => (
              <option key={s} value={s}>{s}x</option>
            ))}
          </Select>
          <button onClick={fullscreen} aria-label="Fullscreen" className="p-2 transition hover:text-brand-red">
            <Maximize className="h-6 w-6" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  )
}
