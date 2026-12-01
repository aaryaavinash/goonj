export const APP_CONFIG = {
  appName: 'MelodyX',
  tagline: 'Your Music. Your Way.',
  subtitle: 'Unlimited music. No ads. No login.',
  freeBadgeTitle: '100% Free',
  freeBadgeLines: ['No Ads · No Login', 'Just Music'],
  heroArtwork: '/src/assets/images/hero_listening_studio_1796143520833.jpg',
  defaultVolume: 0.8,
  searchDebounceMs: 320,
} as const;

export interface ExploreGenreConfig {
  slug: string;
  name: string;
  audiusGenre?: string;
  searchTerm: string;
  accentFrom: string;
  accentTo: string;
  description: string;
}

export const EXPLORE_GENRES: ExploreGenreConfig[] = [
  {
    slug: 'electronic',
    name: 'Electronic',
    audiusGenre: 'Electronic',
    searchTerm: 'electronic',
    accentFrom: '#1D4ED8',
    accentTo: '#0F172A',
    description: 'Synthwave, melodic house, techno, and modular electronica.',
  },
  {
    slug: 'hip-hop',
    name: 'Hip-Hop',
    audiusGenre: 'Hip-Hop/Rap',
    searchTerm: 'hip hop',
    accentFrom: '#D97706',
    accentTo: '#1C1917',
    description: 'Boom-bap instrumentals, modern rap, and soulful beats.',
  },
  {
    slug: 'pop',
    name: 'Pop',
    audiusGenre: 'Pop',
    searchTerm: 'pop',
    accentFrom: '#DB2777',
    accentTo: '#1F1224',
    description: 'Modern hooks, indie pop, and synth-pop anthems.',
  },
  {
    slug: 'rock',
    name: 'Rock',
    audiusGenre: 'Rock',
    searchTerm: 'rock',
    accentFrom: '#DC2626',
    accentTo: '#18181B',
    description: 'Alternative rock, indie guitars, and post-punk energy.',
  },
  {
    slug: 'classical',
    name: 'Classical',
    audiusGenre: 'Classical',
    searchTerm: 'classical piano',
    accentFrom: '#4338CA',
    accentTo: '#0F172A',
    description: 'Orchestral works, solo piano, and neo-classical chamber.',
  },
  {
    slug: 'jazz',
    name: 'Jazz',
    audiusGenre: 'Jazz',
    searchTerm: 'jazz',
    accentFrom: '#B45309',
    accentTo: '#171717',
    description: 'Modal improvisation, nu-jazz, and warm brass sessions.',
  },
  {
    slug: 'indian',
    name: 'Indian Music',
    audiusGenre: 'World',
    searchTerm: 'bollywood hindi indian classical',
    accentFrom: '#EA580C',
    accentTo: '#1C1917',
    description: 'Hindustani, Carnatic, indie Indian, and film soundtracks.',
  },
  {
    slug: 'regional-indian',
    name: 'Regional Indian',
    audiusGenre: 'World',
    searchTerm: 'punjabi tamil telugu marathi',
    accentFrom: '#059669',
    accentTo: '#062019',
    description: 'Punjabi, Tamil, Telugu, Bengali, and folk traditions.',
  },
  {
    slug: 'instrumental',
    name: 'Instrumental',
    audiusGenre: 'Soundtrack',
    searchTerm: 'instrumental',
    accentFrom: '#0284C7',
    accentTo: '#0C1929',
    description: 'Pure instrumental scores, acoustic guitar, and cinematic themes.',
  },
  {
    slug: 'lo-fi',
    name: 'Lo-Fi',
    audiusGenre: 'Lo-Fi',
    searchTerm: 'lofi chill beats',
    accentFrom: '#7C3AED',
    accentTo: '#161126',
    description: 'Dusty tape beats, Rhodes chords, and study sessions.',
  },
  {
    slug: 'ambient',
    name: 'Ambient',
    audiusGenre: 'Ambient',
    searchTerm: 'ambient drone',
    accentFrom: '#0D9488',
    accentTo: '#091B1B',
    description: 'Atmospheric soundscapes, deep focus, and spatial textures.',
  },
];
