export interface AvatarMeta {
  key: DemoAvatarKey
  src: string
  author: string
  license: string
  sourceUrl: string
}

export type DemoAvatarKey = 'marta' | 'pepa' | 'gestion' | 'luis' | 'ana' | 'nuevo'

const BASE = `${import.meta.env.BASE_URL}avatars/`

export const DEMO_AVATARS: Record<DemoAvatarKey, AvatarMeta> = {
  marta: {
    key: 'marta',
    src: `${BASE}marta.jpg`,
    author: 'Brooke Cagle',
    license: 'CC0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Smiling_woman_by_a_window_(Unsplash_NoRsyXmHGpI).jpg',
  },
  pepa: {
    key: 'pepa',
    src: `${BASE}pepa.jpg`,
    author: 'Shixart1985',
    license: 'CC BY 2.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Middle-aged_woman_prepares_vegetables_in_kitchen_while_smiling_and_holding_a_knife.jpg',
  },
  gestion: {
    key: 'gestion',
    src: `${BASE}gestion.jpg`,
    author: 'Foto Sushi',
    license: 'CC0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Gray-haired_man_portrait_(Unsplash).jpg',
  },
  luis: {
    key: 'luis',
    src: `${BASE}luis.jpg`,
    author: 'Warren Wong',
    license: 'CC0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Man_with_crossed_arms_(Unsplash).jpg',
  },
  ana: {
    key: 'ana',
    src: `${BASE}ana.jpg`,
    author: 'Michael Dam',
    license: 'CC0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Happy_daughter_(Unsplash).jpg',
  },
  nuevo: {
    key: 'nuevo',
    src: `${BASE}nuevo.jpg`,
    author: 'Seth Doyle',
    license: 'CC0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Man_vanguard_glasses_outdoors_(Unsplash).jpg',
  },
}

/** Resuelve la foto local de una persona demo a partir del prefijo del email. */
export function avatarForEmail(email?: string | null): AvatarMeta | null {
  if (!email) return null
  const prefix = email.trim().toLowerCase().split('@')[0] as DemoAvatarKey
  return DEMO_AVATARS[prefix] ?? null
}
