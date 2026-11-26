import { create } from 'zustand'

/** Subtitle tracks are empty in Phase 2; the shape is ready for later phases. */
export interface SubtitleTrack {
  src: string
  label: string
  srclang: string
  default?: boolean
}

/** One HLS quality level exposed by hls.js. */
export interface QualityLevel {
  index: number
  label: string
  height: number
}

interface PlayerState {
  isPlaying: boolean
  currentTime: number
  duration: number
  volume: number
  muted: boolean
  /** 'auto' or the numeric HLS level index as a string. */
  quality: string
  qualities: QualityLevel[]
  subtitles: SubtitleTrack[]
  activeSubtitle: string
  buffering: boolean
  error: string | null

  setPlaying: (isPlaying: boolean) => void
  setCurrentTime: (currentTime: number) => void
  setDuration: (duration: number) => void
  setVolume: (volume: number) => void
  setMuted: (muted: boolean) => void
  setQuality: (quality: string) => void
  setQualities: (qualities: QualityLevel[]) => void
  setSubtitles: (subtitles: SubtitleTrack[]) => void
  setActiveSubtitle: (activeSubtitle: string) => void
  setBuffering: (buffering: boolean) => void
  setError: (error: string | null) => void
  reset: () => void
}

const initialState = {
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  volume: 1,
  muted: false,
  quality: 'auto',
  qualities: [] as QualityLevel[],
  subtitles: [] as SubtitleTrack[],
  activeSubtitle: 'off',
  buffering: true,
  error: null as string | null,
}

export const usePlayerStore = create<PlayerState>((set) => ({
  ...initialState,
  setPlaying: (isPlaying) => set({ isPlaying }),
  setCurrentTime: (currentTime) => set({ currentTime }),
  setDuration: (duration) => set({ duration }),
  setVolume: (volume) => set({ volume }),
  setMuted: (muted) => set({ muted }),
  setQuality: (quality) => set({ quality }),
  setQualities: (qualities) => set({ qualities }),
  setSubtitles: (subtitles) => set({ subtitles }),
  setActiveSubtitle: (activeSubtitle) => set({ activeSubtitle }),
  setBuffering: (buffering) => set({ buffering }),
  setError: (error) => set({ error }),
  reset: () => set(initialState),
}))
