import type {
  LyricLine,
  LyricsFormat,
  LyricsTimingMode,
  LyricWord,
} from '../../types/lyrics';

export interface ParsedLyricsResult {
  format: LyricsFormat;
  timingMode: LyricsTimingMode;
  lines: LyricLine[];
  plainText: string;
  language?: string;
  hasTranslation: boolean;
  hasRomanization: boolean;
}

const TIMESTAMP_TAG_REGEX = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
const WORD_TAG_REGEX = /<(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?>/g;
const LRC_META_REGEX = /^\[(ti|ar|al|by|au|length|offset|re|ve):(.*)\]$/i;

export function parseTimeTagToMs(mins: string, secs: string, frac?: string): number {
  const m = Number(mins);
  const s = Number(secs);
  let ms = 0;
  if (frac) {
    if (frac.length === 1) ms = Number(frac) * 100;
    else if (frac.length === 2) ms = Number(frac) * 10;
    else ms = Number(frac.slice(0, 3));
  }
  if (!Number.isFinite(m) || !Number.isFinite(s) || !Number.isFinite(ms)) return 0;
  return Math.max(0, Math.round(m * 60_000 + s * 1000 + ms));
}

export function parseTtmlTimeToMs(raw?: string | null): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Handle "12.345s" or "1234ms"
  if (trimmed.endsWith('ms')) {
    const val = Number.parseFloat(trimmed.slice(0, -2));
    return Number.isFinite(val) ? Math.max(0, Math.round(val)) : null;
  }
  if (trimmed.endsWith('s')) {
    const val = Number.parseFloat(trimmed.slice(0, -1));
    return Number.isFinite(val) ? Math.max(0, Math.round(val * 1000)) : null;
  }

  // Handle hh:mm:ss.mmm, mm:ss.mmm, or ss.mmm
  const parts = trimmed.split(':');
  if (parts.length === 1) {
    const sec = Number.parseFloat(parts[0]);
    return Number.isFinite(sec) ? Math.max(0, Math.round(sec * 1000)) : null;
  }
  if (parts.length === 2) {
    const mins = Number(parts[0]);
    const secs = Number.parseFloat(parts[1]);
    if (!Number.isFinite(mins) || !Number.isFinite(secs)) return null;
    return Math.max(0, Math.round(mins * 60_000 + secs * 1000));
  }
  if (parts.length === 3) {
    const hrs = Number(parts[0]);
    const mins = Number(parts[1]);
    const secs = Number.parseFloat(parts[2]);
    if (!Number.isFinite(hrs) || !Number.isFinite(mins) || !Number.isFinite(secs)) return null;
    return Math.max(0, Math.round(hrs * 3_600_000 + mins * 60_000 + secs * 1000));
  }
  return null;
}

function finalizeLineEndTimes(lines: LyricLine[]): LyricLine[] {
  const sorted = [...lines].sort((a, b) => (a.startMs ?? 0) - (b.startMs ?? 0));
  for (let i = 0; i < sorted.length; i += 1) {
    const line = sorted[i];
    if (line.startMs !== null && (line.endMs === null || line.endMs <= line.startMs)) {
      const next = sorted[i + 1];
      if (next && next.startMs !== null && next.startMs > line.startMs) {
        line.endMs = next.startMs;
      } else {
        line.endMs = line.startMs + 4500;
      }
    }
    if (line.words && line.words.length > 0) {
      for (let w = 0; w < line.words.length; w += 1) {
        const word = line.words[w];
        if (word.endMs <= word.startMs) {
          const nextW = line.words[w + 1];
          word.endMs = nextW
            ? Math.max(word.startMs + 80, nextW.startMs)
            : Math.max(word.startMs + 250, line.endMs ?? word.startMs + 400);
        }
      }
    }
  }
  return sorted;
}

/**
 * Parses standard LRC and Enhanced LRC (<mm:ss.xx> word tags).
 */
export function parseLrcOrEnhancedLrc(raw: string): ParsedLyricsResult {
  if (!raw || typeof raw !== 'string') {
    return {
      format: 'plain',
      timingMode: 'plain',
      lines: [],
      plainText: '',
      hasTranslation: false,
      hasRomanization: false,
    };
  }

  let globalOffsetMs = 0;
  const timedLines: LyricLine[] = [];
  const rawLines = raw.replace(/\r\n?/g, '\n').split('\n');
  let hasEnhancedWords = false;

  for (let idx = 0; idx < rawLines.length; idx += 1) {
    const rawLine = rawLines[idx].trim();
    if (!rawLine) continue;

    const metaMatch = rawLine.match(LRC_META_REGEX);
    if (metaMatch) {
      if (metaMatch[1].toLowerCase() === 'offset') {
        const parsedOffset = Number.parseInt(metaMatch[2].trim(), 10);
        if (Number.isFinite(parsedOffset)) globalOffsetMs = parsedOffset;
      }
      continue;
    }

    TIMESTAMP_TAG_REGEX.lastIndex = 0;
    const lineTimes: number[] = [];
    let lastTagEnd = 0;
    let m: RegExpExecArray | null;
    while ((m = TIMESTAMP_TAG_REGEX.exec(rawLine)) !== null) {
      // Only treat leading timestamps as line timestamps
      if (m.index > lastTagEnd + 2 && lineTimes.length > 0) break;
      lineTimes.push(Math.max(0, parseTimeTagToMs(m[1], m[2], m[3]) + globalOffsetMs));
      lastTagEnd = m.index + m[0].length;
    }

    if (lineTimes.length === 0) continue;
    const contentPart = rawLine.slice(lastTagEnd).trim();

    // Check for Enhanced LRC <mm:ss.xx> inline word timings
    WORD_TAG_REGEX.lastIndex = 0;
    const wordMatches = [...contentPart.matchAll(WORD_TAG_REGEX)];
    let parsedWords: LyricWord[] | undefined;
    let cleanText = contentPart;

    if (wordMatches.length > 0) {
      hasEnhancedWords = true;
      parsedWords = [];
      for (let w = 0; w < wordMatches.length; w += 1) {
        const wm = wordMatches[w];
        const nextWm = wordMatches[w + 1];
        const startMs = Math.max(0, parseTimeTagToMs(wm[1], wm[2], wm[3]) + globalOffsetMs);
        const tokenStart = (wm.index ?? 0) + wm[0].length;
        const tokenEnd = nextWm ? nextWm.index ?? contentPart.length : contentPart.length;
        const rawToken = contentPart.slice(tokenStart, tokenEnd);
        const text = rawToken.trim();
        if (!text) continue;
        const endMs = nextWm
          ? Math.max(startMs + 60, parseTimeTagToMs(nextWm[1], nextWm[2], nextWm[3]) + globalOffsetMs)
          : startMs + 400;
        parsedWords.push({
          text,
          startMs,
          endMs,
          spaceAfter: /\s$/.test(rawToken) || w < wordMatches.length - 1,
        });
      }
      cleanText = parsedWords
        .map((w, i) => (w.spaceAfter && i < parsedWords!.length - 1 ? `${w.text} ` : w.text))
        .join('')
        .trim();
    }

    for (const startMs of lineTimes) {
      timedLines.push({
        id: `lrc-${startMs}-${timedLines.length}`,
        text: cleanText || '···',
        startMs,
        endMs: null,
        words: parsedWords ? parsedWords.map((w) => ({ ...w })) : undefined,
      });
    }
  }

  if (timedLines.length === 0) {
    return parsePlainLyrics(raw);
  }

  const finalized = finalizeLineEndTimes(timedLines);
  const plainText = finalized.map((l) => l.text).join('\n');

  return {
    format: hasEnhancedWords ? 'enhanced-lrc' : 'lrc',
    timingMode: hasEnhancedWords ? 'word' : 'line',
    lines: finalized,
    plainText,
    hasTranslation: false,
    hasRomanization: false,
  };
}

/**
 * Parses LRCLIB's YAML-like RichSync `lyricsfile` payload with native word start_ms/end_ms.
 */
export function parseLrclibRichSync(yamlText: string): ParsedLyricsResult | null {
  if (!yamlText || typeof yamlText !== 'string' || !yamlText.includes('lines:')) {
    return null;
  }

  const rawLines = yamlText.replace(/\r\n?/g, '\n').split('\n');
  const parsedLines: LyricLine[] = [];
  let inLines = false;
  let currentLine: {
    text: string;
    startMs: number | null;
    endMs: number | null;
    words: LyricWord[];
  } | null = null;
  let currentWord: Partial<LyricWord> & { rawText?: string } | null = null;
  let inWords = false;

  const unquote = (val: string): string => {
    const t = val.trim();
    if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
      return t
        .slice(1, -1)
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, '\\');
    }
    return t;
  };

  const flushWord = () => {
    if (
      currentLine &&
      currentWord &&
      typeof currentWord.rawText === 'string' &&
      typeof currentWord.startMs === 'number'
    ) {
      const trimmed = currentWord.rawText.trim();
      if (trimmed) {
        currentLine.words.push({
          text: trimmed,
          startMs: currentWord.startMs,
          endMs: currentWord.endMs ?? currentWord.startMs + 250,
          spaceAfter: /\s$/.test(currentWord.rawText),
        });
      }
    }
    currentWord = null;
  };

  const flushLine = () => {
    flushWord();
    if (currentLine && currentLine.startMs !== null) {
      const text =
        currentLine.text.trim() ||
        currentLine.words
          .map((w, idx) => (w.spaceAfter && idx < currentLine!.words.length - 1 ? `${w.text} ` : w.text))
          .join('')
          .trim();
      if (text) {
        parsedLines.push({
          id: `rs-${currentLine.startMs}-${parsedLines.length}`,
          text,
          startMs: currentLine.startMs,
          endMs: currentLine.endMs,
          words: currentLine.words.length > 0 ? currentLine.words : undefined,
        });
      }
    }
    currentLine = null;
    inWords = false;
  };

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (!inLines) {
      if (trimmed === 'lines:') inLines = true;
      continue;
    }

    if (line.startsWith('- text:')) {
      flushLine();
      currentLine = {
        text: unquote(line.slice('- text:'.length)),
        startMs: null,
        endMs: null,
        words: [],
      };
      continue;
    }

    if (!currentLine) continue;

    if (/^\s{2}start_ms:/.test(line)) {
      const n = Number(trimmed.replace('start_ms:', '').trim());
      if (Number.isFinite(n)) currentLine.startMs = n;
    } else if (/^\s{2}end_ms:/.test(line)) {
      const n = Number(trimmed.replace('end_ms:', '').trim());
      if (Number.isFinite(n)) currentLine.endMs = n;
    } else if (/^\s{2}words:/.test(line)) {
      inWords = true;
    } else if (inWords && /^\s{2}-\s*text:/.test(line)) {
      flushWord();
      currentWord = {
        rawText: unquote(trimmed.replace(/^-\s*text:/, '')),
      };
    } else if (inWords && currentWord && /^\s{4}start_ms:/.test(line)) {
      const n = Number(trimmed.replace('start_ms:', '').trim());
      if (Number.isFinite(n)) currentWord.startMs = n;
    } else if (inWords && currentWord && /^\s{4}end_ms:/.test(line)) {
      const n = Number(trimmed.replace('end_ms:', '').trim());
      if (Number.isFinite(n)) currentWord.endMs = n;
    }
  }
  flushLine();

  if (parsedLines.length === 0) return null;

  const finalized = finalizeLineEndTimes(parsedLines);
  const hasAnyWords = finalized.some((l) => l.words && l.words.length > 0);
  return {
    format: hasAnyWords ? 'word-richsync' : 'lrc',
    timingMode: hasAnyWords ? 'word' : 'line',
    lines: finalized,
    plainText: finalized.map((l) => l.text).join('\n'),
    hasTranslation: false,
    hasRomanization: false,
  };
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) ? String.fromCodePoint(n) : _;
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const n = Number.parseInt(hex, 16);
      return Number.isFinite(n) ? String.fromCodePoint(n) : _;
    });
}

function readAttr(attrs: string, name: string): string | undefined {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = attrs.match(new RegExp(`(?:^|\\s)${escaped}=(["'])([\\s\\S]*?)\\1`));
  return m ? decodeXmlEntities(m[2]) : undefined;
}

/**
 * Parses TTML XML lyrics (including Apple/BetterLyrics word timing, speakers, song parts, translations).
 */
export function parseTtml(xml: string): ParsedLyricsResult | null {
  if (!xml || typeof xml !== 'string' || !xml.includes('<tt')) {
    return null;
  }

  const ttTagMatch = xml.match(/<tt\b([^>]*)>/i);
  const ttAttrs = ttTagMatch?.[1] ?? '';
  const language = readAttr(ttAttrs, 'xml:lang') || readAttr(ttAttrs, 'lang');
  const timingAttr = readAttr(ttAttrs, 'itunes:timing')?.toLowerCase();

  // Extract speaker / agent metadata
  const agents = new Map<string, string>();
  const agentRegex = /<ttm:agent\b([^>]*)>([\s\S]*?)<\/ttm:agent>/gi;
  let am: RegExpExecArray | null;
  while ((am = agentRegex.exec(xml)) !== null) {
    const id = readAttr(am[1], 'xml:id');
    const nameMatch = am[2].match(/<ttm:name\b[^>]*>([\s\S]*?)<\/ttm:name>/i);
    if (id) {
      agents.set(id, nameMatch ? decodeXmlEntities(nameMatch[1].trim()) : id);
    }
  }

  // Extract iTunesMetadata translations keyed by itunes:key / for attribute
  const translationsMap = new Map<string, string>();
  const transBlockMatch = xml.match(/<translations>([\s\S]*?)<\/translations>/i);
  if (transBlockMatch) {
    const transTextRegex = /<text\b([^>]*)>([\s\S]*?)<\/text>/gi;
    let tm: RegExpExecArray | null;
    while ((tm = transTextRegex.exec(transBlockMatch[1])) !== null) {
      const key = readAttr(tm[1], 'for') || readAttr(tm[1], 'itunes:key');
      const val = decodeXmlEntities(tm[2].replace(/<[^>]+>/g, '').trim());
      if (key && val) translationsMap.set(key, val);
    }
  }

  const lines: LyricLine[] = [];
  let hasWordSpans = timingAttr === 'word';
  let hasTranslation = false;

  // Iterate over <div> sections to capture itunes:songPart, or fallback directly to <p> tags
  const bodyMatch = xml.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  const bodyContent = bodyMatch?.[1] ?? xml;

  const divRegex = /<div\b([^>]*)>([\s\S]*?)<\/div>/gi;
  const divBlocks: { songPart?: string; content: string }[] = [];
  let dm: RegExpExecArray | null;
  while ((dm = divRegex.exec(bodyContent)) !== null) {
    divBlocks.push({
      songPart: readAttr(dm[1], 'itunes:songPart'),
      content: dm[2],
    });
  }
  if (divBlocks.length === 0) {
    divBlocks.push({ content: bodyContent });
  }

  for (const block of divBlocks) {
    const pRegex = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
    let pm: RegExpExecArray | null;
    while ((pm = pRegex.exec(block.content)) !== null) {
      const pAttrs = pm[1];
      const pInner = pm[2];
      const beginMs = parseTtmlTimeToMs(readAttr(pAttrs, 'begin'));
      const endMs = parseTtmlTimeToMs(readAttr(pAttrs, 'end'));
      const agentId = readAttr(pAttrs, 'ttm:agent');
      const agent = agentId ? agents.get(agentId) ?? agentId : undefined;
      const lineKey = readAttr(pAttrs, 'itunes:key') || readAttr(pAttrs, 'xml:id');
      const translation = lineKey ? translationsMap.get(lineKey) : undefined;
      if (translation) hasTranslation = true;

      // Parse <span begin="..." end="..."> tokens inside <p>, preserving inter-span spaces!
      const spanRegex = /<span\b([^>]*)>([\s\S]*?)<\/span>/gi;
      const words: LyricWord[] = [];
      const rawSpans: {
        start: number;
        end: number;
        attrs: string;
        inner: string;
        beginMs: number | null;
        endMs: number | null;
      }[] = [];

      let sm: RegExpExecArray | null;
      while ((sm = spanRegex.exec(pInner)) !== null) {
        const sRole = readAttr(sm[1], 'ttm:role');
        if (sRole === 'x-translation' || sRole === 'x-roman') continue;
        // Skip nested wrapper spans that contain other <span> tags
        if (/<span\b/i.test(sm[2])) continue;

        rawSpans.push({
          start: sm.index,
          end: sm.index + sm[0].length,
          attrs: sm[1],
          inner: sm[2],
          beginMs: parseTtmlTimeToMs(readAttr(sm[1], 'begin')),
          endMs: parseTtmlTimeToMs(readAttr(sm[1], 'end')),
        });
      }

      if (rawSpans.length > 0 && rawSpans.some((s) => s.beginMs !== null)) {
        hasWordSpans = true;
        let builtText = '';
        for (let i = 0; i < rawSpans.length; i += 1) {
          const sp = rawSpans[i];
          const nextSp = rawSpans[i + 1];
          const tokenText = decodeXmlEntities(sp.inner.replace(/<[^>]+>/g, '')).trim();
          if (!tokenText) continue;

          const between = nextSp ? pInner.slice(sp.end, nextSp.start) : '';
          const spaceAfter = nextSp ? /\s/.test(between) : false;

          const wStart = sp.beginMs ?? beginMs ?? 0;
          const wEnd = sp.endMs ?? (nextSp?.beginMs ?? endMs ?? wStart + 250);
          words.push({
            text: tokenText,
            startMs: wStart,
            endMs: Math.max(wStart + 50, wEnd),
            spaceAfter,
          });
          builtText += spaceAfter ? `${tokenText} ` : tokenText;
        }

        const trimmedText = builtText.trim();
        if (trimmedText) {
          lines.push({
            id: `ttml-${beginMs ?? lines.length}-${lines.length}`,
            text: trimmedText,
            startMs: beginMs ?? words[0]?.startMs ?? null,
            endMs: endMs ?? words[words.length - 1]?.endMs ?? null,
            agent,
            songPart: block.songPart,
            isBackground: readAttr(pAttrs, 'ttm:role') === 'x-bg',
            words: words.length > 0 ? words : undefined,
            translation,
          });
        }
      } else {
        const plainLine = decodeXmlEntities(pInner.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
        if (plainLine) {
          lines.push({
            id: `ttml-${beginMs ?? lines.length}-${lines.length}`,
            text: plainLine,
            startMs: beginMs,
            endMs,
            agent,
            songPart: block.songPart,
            isBackground: readAttr(pAttrs, 'ttm:role') === 'x-bg',
            translation,
          });
        }
      }
    }
  }

  if (lines.length === 0) return null;

  const hasAnyTiming = lines.some((l) => l.startMs !== null);
  const finalized = hasAnyTiming ? finalizeLineEndTimes(lines) : lines;
  const format: LyricsFormat = hasWordSpans ? 'word-ttml' : hasAnyTiming ? 'lrc' : 'plain';
  const timingMode: LyricsTimingMode = hasWordSpans ? 'word' : hasAnyTiming ? 'line' : 'plain';

  return {
    format,
    timingMode,
    lines: finalized,
    plainText: finalized.map((l) => l.text).join('\n'),
    language,
    hasTranslation,
    hasRomanization: false,
  };
}

export function parsePlainLyrics(raw: string): ParsedLyricsResult {
  const clean = (raw || '').replace(/\r\n?/g, '\n').trim();
  if (!clean) {
    return {
      format: 'plain',
      timingMode: 'plain',
      lines: [],
      plainText: '',
      hasTranslation: false,
      hasRomanization: false,
    };
  }

  const lines: LyricLine[] = clean
    .split('\n')
    .map((line, i) => ({
      id: `plain-${i}`,
      text: line.trim(),
      startMs: null,
      endMs: null,
    }))
    .filter((l) => l.text.length > 0);

  return {
    format: 'plain',
    timingMode: 'plain',
    lines,
    plainText: lines.map((l) => l.text).join('\n'),
    hasTranslation: false,
    hasRomanization: false,
  };
}
