/**
 * Estado compartido entre la portada (React) y la escena 3D, leído en cada cuadro
 * sin pasar por el estado de React.
 * - progress: avance del scroll dentro del vuelo (0 a 1).
 * - bass: energía del bajo de la música (0 a 1), 0 si el sonido está apagado.
 */
export const story = { progress: 0, bass: 0 }
