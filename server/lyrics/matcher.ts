export interface TrackLookupQuery {
  trackId?: string;
  title: string;
  artist: string;
  album?: string;
  durationSec?: number;
  isrc?: string;
  language?: string;
}

export interface CandidateMetadata {
  title: string;
  artist: string;
  album?: string;
  durationSec?: number;
  isrc?: string;
  language?: string;
}

export interface MatchScoreResult {
  confidence: number;
  accepted: boolean;
  reasons: string[];
}

const VERSION_FLAGS = [
  'live',
  'remix',
  'acoustic',
  'instrumental',
  'karaoke',
  'cover',
  'sped up',
  'slowed',
  'reverb',
  'radio edit',
  'demo',
  'tribute',
];

export function normalizeTextForMatch(input: string): string {
  return (input || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\((feat\.?|ft\.?|featuring)[^)]*\)/gi, ' ')
    .replace(/\[(feat\.?|ft\.?|featuring)[^\]]*\]/gi, ' ')
    .replace(/\b(feat\.?|ft\.?|featuring)\s+.+$/gi, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripParentheticalModifiers(input: string): string {
  return normalizeTextForMatch(
    (input || '').replace(/\([^)]*\)/g, ' ').replace(/\[[^\]]*\]/g, ' ')
  );
}

function tokenSet(input: string): Set<string> {
  return new Set(
    normalizeTextForMatch(input)
      .split(' ')
      .map((t) => t.trim())
      .filter(Boolean)
  );
}

export function tokenJaccardSimilarity(a: string, b: string): number {
  const na = normalizeTextForMatch(a);
  const nb = normalizeTextForMatch(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;

  const setA = tokenSet(na);
  const setB = tokenSet(nb);
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

function extractVersionFlags(text: string): Set<string> {
  const lower = (text || '').toLowerCase();
  const flags = new Set<string>();
  for (const flag of VERSION_FLAGS) {
    const escaped = flag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) {
      flags.add(flag);
    }
  }
  return flags;
}

/**
 * Scores a candidate lyric result against the target track.
 * Priority: ISRC -> exact title+artist -> album -> duration -> normalized similarity.
 * Applies heavy penalties for live/remix/cover mismatches and rejects < 55 confidence.
 */
export function scoreLyricsCandidate(
  query: TrackLookupQuery,
  candidate: CandidateMetadata
): MatchScoreResult {
  const reasons: string[] = [];
  let score = 0;

  // 1. ISRC exact match bonus
  if (
    query.isrc &&
    candidate.isrc &&
    query.isrc.trim().toUpperCase() === candidate.isrc.trim().toUpperCase()
  ) {
    score += 40;
    reasons.push('ISRC exact match');
  }

  // 2. Title matching (up to 45 pts)
  const normQTitle = normalizeTextForMatch(query.title);
  const normCTitle = normalizeTextForMatch(candidate.title);
  const baseQTitle = stripParentheticalModifiers(query.title);
  const baseCTitle = stripParentheticalModifiers(candidate.title);

  if (normQTitle && normQTitle === normCTitle) {
    score += 45;
    reasons.push('Exact title match');
  } else if (baseQTitle && baseQTitle === baseCTitle) {
    score += 38;
    reasons.push('Core title match');
  } else {
    const titleSim = Math.max(
      tokenJaccardSimilarity(query.title, candidate.title),
      tokenJaccardSimilarity(baseQTitle, baseCTitle)
    );
    score += Math.round(titleSim * 36);
    if (titleSim >= 0.7) reasons.push('High title similarity');
    else if (titleSim < 0.35) reasons.push('Weak title match');
  }

  // 3. Artist matching (up to 35 pts, heavy penalty if completely different)
  const normQArtist = normalizeTextForMatch(query.artist);
  const normCArtist = normalizeTextForMatch(candidate.artist);

  if (!query.artist.trim()) {
    score += 18;
  } else if (normQArtist === normCArtist) {
    score += 35;
    reasons.push('Exact artist match');
  } else if (
    normCArtist.includes(normQArtist) ||
    normQArtist.includes(normCArtist)
  ) {
    score += 29;
    reasons.push('Primary artist match');
  } else {
    const artistSim = tokenJaccardSimilarity(query.artist, candidate.artist);
    if (artistSim >= 0.5) {
      score += Math.round(artistSim * 30);
      reasons.push('Partial artist match');
    } else {
      score -= 32;
      reasons.push('Artist mismatch penalty');
    }
  }

  // 4. Duration comparison (up to +15 pts, penalty if off by >12s)
  if (
    typeof query.durationSec === 'number' &&
    query.durationSec > 0 &&
    typeof candidate.durationSec === 'number' &&
    candidate.durationSec > 0
  ) {
    const diff = Math.abs(query.durationSec - candidate.durationSec);
    if (diff <= 2) {
      score += 15;
      reasons.push('Exact duration match');
    } else if (diff <= 5) {
      score += 10;
      reasons.push('Close duration match');
    } else if (diff <= 10) {
      score += 4;
    } else if (diff > 20) {
      score -= 24;
      reasons.push(`Duration mismatch (${Math.round(diff)}s diff)`);
    } else {
      score -= 10;
    }
  }

  // 5. Album match (+7 pts)
  if (query.album && candidate.album) {
    const albumSim = tokenJaccardSimilarity(query.album, candidate.album);
    if (albumSim >= 0.8) {
      score += 7;
      reasons.push('Album match');
    }
  }

  // 6. Language preference (+5 if explicitly matching, -12 if explicitly different)
  if (query.language && candidate.language) {
    const qLang = query.language.toLowerCase().slice(0, 2);
    const cLang = candidate.language.toLowerCase().slice(0, 2);
    if (qLang === cLang) {
      score += 5;
      reasons.push(`Language match (${cLang})`);
    } else {
      score -= 12;
      reasons.push(`Language mismatch (${cLang} vs ${qLang})`);
    }
  }

  // 7. Remix / live / cover / acoustic / instrumental mismatch penalty
  const qFlags = extractVersionFlags(`${query.title} ${query.album ?? ''}`);
  const cFlags = extractVersionFlags(`${candidate.title} ${candidate.album ?? ''}`);
  for (const flag of cFlags) {
    if (!qFlags.has(flag)) {
      score -= 28;
      reasons.push(`Rejected version mismatch (${flag})`);
    }
  }
  for (const flag of qFlags) {
    if (!cFlags.has(flag)) {
      score -= 18;
      reasons.push(`Missing requested version flag (${flag})`);
    }
  }

  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  return {
    confidence: clamped,
    accepted: clamped >= 55,
    reasons,
  };
}

export function buildTrackCacheKey(query: TrackLookupQuery): string {
  const normTitle = normalizeTextForMatch(query.title);
  const normArtist = normalizeTextForMatch(query.artist);
  const lang = (query.language || 'any').toLowerCase().slice(0, 8);
  const durBucket =
    typeof query.durationSec === 'number' && query.durationSec > 0
      ? Math.round(query.durationSec / 2) * 2
      : 0;
  return `v2:${normArtist}::${normTitle}::d${durBucket}::l${lang}`;
}
