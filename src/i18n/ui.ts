import type { Localized } from './types'

/** Textos de la interfaz. El contenido (proyectos, experiencia) vive en `constants`. */
export const UI = {
  // SEO
  seoHomeTitle: { es: 'David Garzón — Desarrollador Fullstack', en: 'David Garzón — Fullstack Developer' },
  seoHomeDescription: {
    es: 'Desarrollador Fullstack de Colombia. Construyo software completo, de la idea al producto.',
    en: 'Fullstack developer from Colombia. I build complete software, from idea to product.',
  },
  seoAboutTitle: { es: 'Sobre mí — David Garzón', en: 'About — David Garzón' },
  seoAboutDescription: {
    es: 'Mi experiencia, educación y stack tecnológico como Desarrollador Fullstack.',
    en: 'My experience, education and tech stack as a Fullstack Developer.',
  },
  seoProjectsTitle: { es: 'Proyectos — David Garzón', en: 'Projects — David Garzón' },
  seoProjectsDescription: {
    es: 'Proyectos reales en producción: Conectate OSS, el sitio web de Conéctate, Gessat y el menú web de Pizzatelo.',
    en: 'Real projects in production: Conectate OSS, the Conéctate website, Gessat and the Pizzatelo web menu.',
  },

  // Encabezado y pie
  navLabel: { es: 'Navegación principal', en: 'Main navigation' },
  mobileNavLabel: { es: 'Menú de navegación móvil', en: 'Mobile navigation menu' },
  homeLabel: { es: 'David Garzón — Inicio', en: 'David Garzón — Home' },
  openMenu: { es: 'Abrir menú', en: 'Open menu' },
  closeMenu: { es: 'Cerrar menú', en: 'Close menu' },
  switchLanguage: { es: 'Cambiar idioma a inglés', en: 'Switch language to Spanish' },
  socialLinks: { es: 'Enlaces sociales', en: 'Social links' },
  opensNewTab: { es: '(se abre en nueva pestaña)', en: '(opens in a new tab)' },
  sendEmailTo: { es: 'Enviar correo a', en: 'Send an email to' },

  // Portada
  available: { es: 'Disponible para proyectos', en: 'Available for projects' },
  motto: { es: 'Se rompe. Se reconstruye. No se rinde.', en: 'It breaks. It rebuilds. It never quits.' },
  scrollHint: { es: 'Baja', en: 'Scroll' },
  chapterBreakLabel: { es: 'Se rompe', en: 'It breaks' },
  chapterBreakTitle: { es: 'La presión no me detiene.', en: 'Pressure does not stop me.' },
  chapterBreakBody: {
    es: 'Plataformas que operan todos los días, con errores reales y plazos reales. Cada fallo deja una prueba para que no se repita.',
    en: 'Platforms that run every day, with real bugs and real deadlines. Every failure leaves a test so it never happens again.',
  },
  statModules: { es: 'Módulos', en: 'Modules' },
  statTests: { es: 'Archivos de pruebas', en: 'Test files' },
  statPrs: { es: 'Pull requests', en: 'Pull requests' },
  chapterRebuildLabel: { es: 'Se reconstruye', en: 'It rebuilds' },
  chapterRebuildTitle: { es: 'Construyo lo que otros dejan a medias.', en: 'I build what others leave half-done.' },
  chapterRebuildBody: {
    es: 'De la idea al producto en producción. Si tienes un proyecto o un equipo que necesita a alguien que no se rinde, hablemos.',
    en: "From idea to product in production. If you have a project or a team that needs someone who doesn't quit, let's talk.",
  },
  writeMe: { es: 'Escríbeme', en: 'Write to me' },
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
