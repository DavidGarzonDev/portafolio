/**
 * "Mi playlist": las canciones que eligió David, con el reproductor oficial de
 * YouTube (IFrame API). El reproductor se crea una sola vez dentro de la isla
 * dinámica y nunca se mueve en el DOM (moverlo recargaría el video).
 * Los títulos llegan del propio reproductor; mientras tanto se muestra "Pista 0X".
 */

export const PLAYLIST = [
  'lE1XS2aiQKY', // ELECTROSOULS: la que abre
  'PziMQniUVk0',
  'u1t22blUCnU',
  'Kv1-RgOE79E',
  'BOA35nEa8YA',
  '9yoqq2DFQlM',
  'NMRhx71bGo4',
  'unVVxdz2vL4',
] as const

/**
 * Tempo de cada canción (pulsos por minuto). YouTube no deja leer el audio, así que
 * las barras de la isla laten a este tempo, amarradas al tiempo del reproductor.
 * El phonk suele ir entre 125 y 140; si se conoce el tempo exacto de una canción,
 * va aquí por su posición en la lista.
 */
export const BPM: Partial<Record<number, number>> = {}
export const DEFAULT_BPM = 130

export const trackUrl = (i: number) => `https://www.youtube.com/watch?v=${PLAYLIST[i]}`
export const trackThumb = (i: number) => `https://i.ytimg.com/vi/${PLAYLIST[i]}/mqdefault.jpg`

interface YTPlayer {
  playVideo: () => void
  pauseVideo: () => void
  setVolume: (v: number) => void
  cuePlaylist: (ids: string[], index?: number) => void
  loadPlaylist: (ids: string[], index?: number) => void
  playVideoAt: (i: number) => void
  setLoop: (v: boolean) => void
  getPlaylistIndex: () => number
  getCurrentTime: () => number
  getDuration: () => number
  seekTo: (s: number, allowSeekAhead: boolean) => void
  getVideoData?: () => { title?: string; author?: string; video_id?: string }
}

interface YTNamespace {
  Player: new (
    el: HTMLElement,
    opts: {
      host?: string
      width?: string | number
      height?: string | number
      playerVars?: Record<string, string | number>
      events?: {
        onReady?: () => void
        onStateChange?: (e: { data: number }) => void
        onError?: (e: { data: number }) => void
      }
    }
  ) => YTPlayer
}

declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

export type RadioStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error'
export interface RadioState {
  status: RadioStatus
  index: number
  /** Títulos y artistas que ya informó el reproductor, por posición. */
  titles: Record<number, { title: string; artist: string }>
}

let api: Promise<YTNamespace> | null = null
const loadApi = () =>
  (api ??= new Promise<YTNamespace>((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT)
    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      prev?.()
      if (window.YT) resolve(window.YT)
    }
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.async = true
    s.onerror = () => reject(new Error('YouTube no disponible'))
    document.head.appendChild(s)
  }))

const IDS = [...PLAYLIST] as string[]
let player: YTPlayer | null = null
let ready = false
let wantPlay = false
let failed = 0
let state: RadioState = { status: 'idle', index: 0, titles: {} }
const listeners = new Set<(s: RadioState) => void>()
const set = (patch: Partial<RadioState>) => {
  state = { ...state, ...patch }
  listeners.forEach((l) => l(state))
}

/** Lee del reproductor la posición y el título de la pista actual. */
const sync = () => {
  if (!player) return
  const index = Math.max(0, player.getPlaylistIndex?.() ?? state.index)
  const data = player.getVideoData?.()
  const titles = data?.title && data.video_id === IDS[index] ? { ...state.titles, [index]: { title: data.title, artist: data.author ?? '' } } : state.titles
  if (index !== state.index || titles !== state.titles) set({ index, titles })
}

/** Pide los títulos a YouTube (oEmbed) para mostrar la lista completa antes de que suene. */
let titlesRequested = false
const loadTitles = () => {
  if (titlesRequested) return
  titlesRequested = true
  IDS.forEach((id, i) => {
    fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { title?: string; author_name?: string } | null) => {
        if (d?.title && !state.titles[i]) set({ titles: { ...state.titles, [i]: { title: d.title, artist: d.author_name ?? '' } } })
      })
      .catch(() => {
        /* sin título: se muestra "Pista 0X" hasta que suene */
      })
  })
}

export const radio = {
  get state() {
    return state
  },
  subscribe: (fn: (s: RadioState) => void) => {
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  },
  /** Crea el reproductor dentro de la isla (una sola vez) y deja la lista lista para sonar. */
  mount: (el: HTMLElement) => {
    if (player || state.status === 'loading') return
    set({ status: 'loading' })
    loadTitles()
    loadApi()
      .then((YT) => {
        player = new YT.Player(el, {
          host: 'https://www.youtube-nocookie.com',
          width: '100%',
          height: '100%',
          playerVars: { playsinline: 1, rel: 0, modestbranding: 1, iv_load_policy: 3 },
          events: {
            onReady: () => {
              ready = true
              player?.setVolume(70)
              if (wantPlay) player?.loadPlaylist(IDS, state.index)
              else {
                player?.cuePlaylist(IDS, state.index)
                set({ status: 'paused' })
              }
              player?.setLoop(true)
            },
            onStateChange: (e) => {
              sync()
              if (e.data === 1) {
                failed = 0
                set({ status: 'playing' })
              } else if (e.data === 2) set({ status: 'paused' })
            },
            // Si una canción no se deja reproducir fuera de YouTube, se salta a la siguiente
            onError: () => {
              failed += 1
              if (failed >= IDS.length) return set({ status: 'error' })
              const next = (state.index + 1) % IDS.length
              set({ index: next })
              window.setTimeout(() => player?.playVideoAt(next), 300)
            },
          },
        })
      })
      .catch(() => set({ status: 'error' }))
  },
  play: () => {
    wantPlay = true
    if (ready) player?.playVideo()
  },
  pause: () => {
    wantPlay = false
    if (ready) player?.pauseVideo()
  },
  toggle: () => (state.status === 'playing' ? radio.pause() : radio.play()),
  playAt: (i: number) => {
    wantPlay = true
    const index = (i + IDS.length) % IDS.length
    set({ index })
    if (ready) player?.playVideoAt(index)
  },
  next: () => radio.playAt(state.index + 1),
  prev: () => {
    // Como en cualquier reproductor: si ya avanzó la canción, vuelve al inicio
    if (ready && (player?.getCurrentTime() ?? 0) > 4) return player?.seekTo(0, true)
    radio.playAt(state.index - 1)
  },
  /** Tiempo actual de la canción, sin esperar a nada (0 si no hay reproductor). */
  now: () => (ready && player ? player.getCurrentTime() || 0 : 0),
  time: () => (ready && player ? { at: player.getCurrentTime() || 0, total: player.getDuration() || 0 } : { at: 0, total: 0 }),
  seek: (ratio: number) => {
    if (!ready || !player) return
    player.seekTo(Math.max(0, Math.min(1, ratio)) * (player.getDuration() || 0), true)
  },
}
