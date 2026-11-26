import {
  Maximize, Minimize, Pause, Play, RotateCcw, RotateCw, Subtitles, Volume2, VolumeX,
} from 'lucide-react'
import { usePlayerStore } from '@/store/playerStore'
import { cn } from '@/lib/utils'

interface PlayerControlsProps {
  onTogglePlay: () => void
  onSeek: (time: number) => void
  onSkip: (delta: number) => void
  onToggleMute: () => void
  onVolumeChange: (volume: number) => void
  onQualityChange: (quality: string) => void
  onToggleFullscreen: () => void
  onToggleSubtitles: () => void
  isFullscreen: boolean
  className?: string
}

function formatTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '0:00'
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = Math.floor(totalSeconds % 60)
  const paddedSeconds = String(seconds).padStart(2, '0')
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${paddedSeconds}`
  }
  return `${minutes}:${paddedSeconds}`
}

/** Custom control bar for the HLS player (accessible, keyboard-friendly). */
export function PlayerControls({
  onTogglePlay,
  onSeek,
  onSkip,
  onToggleMute,
  onVolumeChange,
  onQualityChange,
  onToggleFullscreen,
  onToggleSubtitles,
  isFullscreen,
  className,
}: PlayerControlsProps) {
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const currentTime = usePlayerStore((s) => s.currentTime)
  const duration = usePlayerStore((s) => s.duration)
  const volume = usePlayerStore((s) => s.volume)
  const muted = usePlayerStore((s) => s.muted)
  const quality = usePlayerStore((s) => s.quality)
  const qualities = usePlayerStore((s) => s.qualities)
  const subtitles = usePlayerStore((s) => s.subtitles)
  const activeSubtitle = usePlayerStore((s) => s.activeSubtitle)

  return (
    <div
      className={cn(
        'absolute inset-x-0 bottom-0 z-20 space-y-2 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-4 pb-4 pt-12',
        className,
      )}
    >
      {/* Seek bar */}
      <input
        type="range"
        min={0}
        max={duration || 0}
        step={0.1}
        value={Math.min(currentTime, duration || 0)}
        onChange={(event) => onSeek(Number(event.target.value))}
        aria-label="Seek"
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/25 accent-brand-red"
      />

      <div className="flex items-center gap-2 text-white sm:gap-3">
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 transition hover:bg-brand-red focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-red"
        >
          {isPlaying ? <Pause className="h-5 w-5" aria-hidden /> : <Play className="h-5 w-5 fill-white" aria-hidden />}
        </button>

        <button
          type="button"
          onClick={() => onSkip(-10)}
          aria-label="Rewind 10 seconds"
          className="rounded p-2 text-white/80 transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-red"
        >
          <RotateCcw className="h-5 w-5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => onSkip(10)}
          aria-label="Forward 10 seconds"
          className="rounded p-2 text-white/80 transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-red"
        >
          <RotateCw className="h-5 w-5" aria-hidden />
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute' : 'Mute'}
            className="rounded p-2 text-white/80 transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-red"
          >
            {muted ? <VolumeX className="h-5 w-5" aria-hidden /> : <Volume2 className="h-5 w-5" aria-hidden />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(event) => onVolumeChange(Number(event.target.value))}
            aria-label="Volume"
            className="hidden h-1.5 w-20 cursor-pointer appearance-none rounded-full bg-white/25 accent-brand-red sm:block"
          />
        </div>

        <span className="text-xs tabular-nums text-white/80">
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          {qualities.length > 0 && (
            <select
              value={quality}
              onChange={(event) => onQualityChange(event.target.value)}
              aria-label="Video quality"
              className="rounded border border-white/20 bg-black/70 px-2 py-1 text-xs text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-red"
            >
              <option value="auto">Auto</option>
              {qualities.map((level) => (
                <option key={level.index} value={String(level.index)}>
                  {level.label}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={onToggleSubtitles}
            disabled={subtitles.length === 0}
            aria-label="Toggle subtitles"
            aria-pressed={activeSubtitle !== 'off'}
            className="rounded p-2 text-white/80 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-red"
          >
            <Subtitles className="h-5 w-5" aria-hidden />
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="rounded p-2 text-white/80 transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-red"
          >
            {isFullscreen ? <Minimize className="h-5 w-5" aria-hidden /> : <Maximize className="h-5 w-5" aria-hidden />}
          </button>
        </div>
      </div>
    </div>
  )
}
