/**
 * Radio del juego: la canción elegida por David, con el reproductor oficial de
 * YouTube (IFrame API). Las reglas de YouTube piden que el reproductor se vea
 * mientras suena, así que vive en un panel visible ("radio") y nunca se oculta
 * reproduciendo: al cerrarlo, se pausa.
 */

export const RADIO_VIDEO = 'PziMQniUVk0'
export const RADIO_URL = `https://www.youtube.com/watch?v=${RADIO_VIDEO}`

interface YTPlayer {
  playVideo: () => void
  pauseVideo: () => void
  setVolume: (v: number) => void
  destroy: () => void
}

interface YTNamespace {
  Player: new (
    el: HTMLElement,
    opts: {
      host?: string
      videoId: string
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

export type RadioState = 'idle' | 'loading' | 'playing' | 'paused' | 'error'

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

let player: YTPlayer | null = null
let ready = false
let wantPlay = false
let state: RadioState = 'idle'
const listeners = new Set<(s: RadioState) => void>()
const set = (s: RadioState) => {
  state = s
  listeners.forEach((l) => l(s))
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
  /** Crea el reproductor dentro del panel (una sola vez). */
  mount: (el: HTMLElement) => {
    if (player) return
    set('loading')
    loadApi()
      .then((YT) => {
        player = new YT.Player(el, {
          host: 'https://www.youtube-nocookie.com',
          videoId: RADIO_VIDEO,
          width: '100%',
          height: '100%',
          playerVars: { playsinline: 1, rel: 0, loop: 1, playlist: RADIO_VIDEO, modestbranding: 1 },
          events: {
            onReady: () => {
              ready = true
              player?.setVolume(70)
              if (wantPlay) player?.playVideo()
              else set('paused')
            },
            onStateChange: (e) => {
              if (e.data === 1) set('playing')
              else if (e.data === 2 || e.data === 0) set('paused')
            },
            onError: () => set('error'),
          },
        })
      })
      .catch(() => set('error'))
  },
  play: () => {
    wantPlay = true
    if (ready) player?.playVideo()
  },
  pause: () => {
    wantPlay = false
    if (ready) player?.pauseVideo()
  },
}
