import type { Localized } from './types'

/** Textos de la interfaz. El contenido (proyectos, experiencia) vive en `constants`. */
export const UI = {
  // SEO
  seoHomeTitle: { es: 'David Garzon — Desarrollador Fullstack', en: 'David Garzon — Fullstack Developer' },
  seoHomeDescription: {
    es: 'Desarrollador Fullstack de Colombia. Construyo software completo, de la idea al producto.',
    en: 'Fullstack developer from Colombia. I build complete software, from idea to product.',
  },
  seoAboutTitle: { es: 'Sobre mí — David Garzon', en: 'About — David Garzon' },
  seoAboutDescription: {
    es: 'Mi experiencia, educación y stack tecnológico como Desarrollador Fullstack.',
    en: 'My experience, education and tech stack as a Fullstack Developer.',
  },
  seoProjectsTitle: { es: 'Proyectos — David Garzon', en: 'Projects — David Garzon' },
  seoProjectsDescription: {
    es: 'Proyectos reales en producción: Conectate OSS, el sitio web de Conéctate, Gessat y el menú web de Pizzatelo.',
    en: 'Real projects in production: Conectate OSS, the Conéctate website, Gessat and the Pizzatelo web menu.',
  },

  // Encabezado y pie
  navLabel: { es: 'Navegación principal', en: 'Main navigation' },
  mobileNavLabel: { es: 'Menú de navegación móvil', en: 'Mobile navigation menu' },
  homeLabel: { es: 'David Garzon — Inicio', en: 'David Garzon — Home' },
  openMenu: { es: 'Abrir menú', en: 'Open menu' },
  closeMenu: { es: 'Cerrar menú', en: 'Close menu' },
  switchLanguage: { es: 'Cambiar idioma a inglés', en: 'Switch language to Spanish' },
  socialLinks: { es: 'Enlaces sociales', en: 'Social links' },
  opensNewTab: { es: '(se abre en nueva pestaña)', en: '(opens in a new tab)' },
  sendEmailTo: { es: 'Enviar correo a', en: 'Send an email to' },

  // Portada
  available: { es: 'Disponible para proyectos', en: 'Available for projects' },
  enterSound: { es: 'Entrar con sonido', en: 'Enter with sound' },
  enterSilent: { es: 'Entrar sin sonido', en: 'Enter without sound' },
  headphones: { es: 'Se recomiendan audífonos', en: 'Headphones recommended' },
  booting: { es: 'Cargando portafolio', en: 'Loading portfolio' },
  radio: { es: 'Radio', en: 'Radio' },
  nowPlaying: { es: 'Sonando', en: 'Now playing' },
  radioPaused: { es: 'En pausa', en: 'Paused' },
  radioError: { es: 'No se puede reproducir aquí', en: "Can't play here" },
  openOnYoutube: { es: 'Abrir en YouTube', en: 'Open on YouTube' },
  play: { es: 'Reproducir', en: 'Play' },
  pause: { es: 'Pausar', en: 'Pause' },
  hide: { es: 'Ocultar', en: 'Hide' },
  mission: { es: 'Misión', en: 'Mission' },
  channels: { es: 'Canales', en: 'Channels' },
  statClient: { es: 'Cliente', en: 'Client' },
  statStatus: { es: 'Estado', en: 'Status' },
  statSite: { es: 'Sitio', en: 'Site' },
  statOrg: { es: 'Organización', en: 'Organization' },
  statPeriod: { es: 'Periodo', en: 'Period' },
  statLocation: { es: 'Ubicación', en: 'Location' },
  statType: { es: 'Tipo', en: 'Type' },
  statClass: { es: 'Clase', en: 'Class' },
  pressStart: { es: 'Pulsa Enter', en: 'Press Enter' },
  tapStart: { es: 'Toca para empezar', en: 'Tap to start' },
  scrollOrEnter: { es: 'Enter, clic o rueda para empezar', en: 'Enter, click or scroll to start' },
  mainMenu: { es: 'Menú', en: 'Menu' },
  menuProjects: { es: 'Proyectos', en: 'Projects' },
  menuExperience: { es: 'Experiencia', en: 'Experience' },
  menuProfile: { es: 'Perfil', en: 'Profile' },
  roleShort: { es: 'Full stack developer', en: 'Full stack developer' },
  selectProject: { es: 'Elige un proyecto', en: 'Choose a project' },
  careerLog: { es: 'Trayectoria', en: 'Career' },
  playerCard: { es: 'Ficha del jugador', en: 'Player card' },
  loadout: { es: 'Equipamiento', en: 'Loadout' },
  previewProjects: { es: '04 proyectos reales · en producción', en: '04 real projects · in production' },
  contactIntro: {
    es: 'Si tienes un proyecto o una idea, hablemos: elige cómo escribirme.',
    en: "If you have a project or an idea, let's talk: choose how to reach me.",
  },
  hintNavigate: { es: 'Navegar', en: 'Navigate' },
  hintSelect: { es: 'Elegir', en: 'Select' },
  back: { es: 'Atrás', en: 'Back' },
  music: { es: 'Música', en: 'Music' },
  unbreakable: { es: 'Inquebrantable', en: 'Unbreakable' },
  inkHeadline: { es: 'No me rindo.', en: "I don't give up." },
  menuHome: { es: 'Inicio', en: 'Home' },
  menuContact: { es: 'Contacto', en: 'Contact' },
  contactEyebrow: { es: 'Contacto', en: 'Contact' },
  flightEndTitle: { es: 'Construyamos lo tuyo.', en: "Let's build yours." },
  writeMe: { es: 'Escríbeme', en: 'Write to me' },
  aboutMe: { es: 'Sobre mí', en: 'About me' },
  tagline: {
    es: 'Construyo software completo, de la idea al producto.',
    en: 'I build complete software, from idea to product.',
  },
  viewProjects: { es: 'Ver proyectos', en: 'View projects' },
  techListLabel: { es: 'Tecnologías que utilizo', en: 'Technologies I use' },

  // Sobre mí
  hello: { es: 'Hola, soy', en: "Hi, I'm" },
  photoOf: { es: 'Foto de', en: 'Photo of' },
  flagLabel: { es: 'Bandera de Colombia', en: 'Flag of Colombia' },
  downloadCv: { es: 'Descargar CV', en: 'Download CV' },
  experienceEyebrow: { es: 'Recorrido', en: 'Journey' },
  experienceTitle: { es: 'Experiencia', en: 'Experience' },
  educationEyebrow: { es: 'Formación', en: 'Background' },
  educationTitle: { es: 'Educación', en: 'Education' },
  current: { es: 'Actual', en: 'Current' },
  internship: { es: 'Práctica → Contratado', en: 'Internship → Hired' },
  logoOf: { es: 'Logo de', en: 'Logo of' },
  technologiesUsed: { es: 'Tecnologías usadas', en: 'Technologies used' },

  // Proyectos
  projectsEyebrow: { es: 'Trabajo', en: 'Work' },
  projectsTitle: { es: 'Proyectos', en: 'Projects' },
  projectsIntro: {
    es: 'Cosas que construí y que están funcionando en producción para clientes reales.',
    en: 'Things I built that are running in production for real clients.',
  },
  projectScreenshot: { es: 'Imagen del proyecto', en: 'Project image' },
  technologiesOf: { es: 'Tecnologías de', en: 'Technologies of' },
  viewSite: { es: 'Ver sitio', en: 'View site' },
  viewSiteOf: { es: 'Ver sitio de', en: 'View site of' },
  viewCodeOf: { es: 'Ver código en GitHub de', en: 'View GitHub code of' },
  featured: { es: 'Destacado', en: 'Featured' },
  privateProject: { es: 'Plataforma privada', en: 'Private platform' },

  // General
  loading: { es: 'Cargando', en: 'Loading' },
  notFound: { es: 'Página no encontrada.', en: 'Page not found.' },

  // Muñequito
} as const satisfies Record<string, Localized>

export type UIKey = keyof typeof UI
