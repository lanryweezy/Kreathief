/**
 * Core string similarity, Damerau-Levenshtein distance, lightweight stemming,
 * and phonetic normalization for typo-tolerant search across Kreathief.
 */

export function getLevenshteinDistance(a: string, b: string): number {
  if (!a.length) {
    return b.length;
  }
  if (!b.length) {
    return a.length;
  }
  const m = Array.from({ length: b.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= a.length; j++) {
    m[0][j] = j;
  }
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      m[i][j] =
        b[i - 1] === a[j - 1] ? m[i - 1][j - 1] : Math.min(m[i - 1][j - 1] + 1, m[i][j - 1] + 1, m[i - 1][j] + 1);
    }
  }
  return m[b.length][a.length];
}

/**
 * Optimal String Alignment (restricted Damerau-Levenshtein) distance:
 * treats adjacent character transpositions (e.g. "chari" -> "chair", "tigr" -> "tiger") as cost 1.
 */
export function getDamerauLevenshteinDistance(a: string, b: string): number {
  const alen = a.length;
  const blen = b.length;
  if (!alen) {
    return blen;
  }
  if (!blen) {
    return alen;
  }

  const d: number[][] = Array.from({ length: alen + 1 }, () => new Array(blen + 1).fill(0));
  for (let i = 0; i <= alen; i++) {
    d[i][0] = i;
  }
  for (let j = 0; j <= blen; j++) {
    d[0][j] = j;
  }

  for (let i = 1; i <= alen; i++) {
    for (let j = 1; j <= blen; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, d[i - 2][j - 2] + 1);
      }
      d[i][j] = val;
    }
  }
  return d[alen][blen];
}

const IRREGULAR_STEMS: Record<string, string> = {
  wolves: 'wolf',
  leaves: 'leaf',
  knives: 'knife',
  shelves: 'shelf',
  scarves: 'scarf',
  baddies: 'baddie',
  baddis: 'baddie',
  babies: 'baby',
  ladies: 'lady',
  berries: 'berry',
  cherries: 'cherry',
  butterflies: 'butterfly',
  men: 'man',
  women: 'woman',
  children: 'child',
  teeth: 'tooth',
  feet: 'foot',
  fishes: 'fish',
  dishes: 'dish',
  watches: 'watch',
  couches: 'couch',
  boxes: 'box',
  foxes: 'fox',
  glasses: 'glass',
  dresses: 'dress',
  classes: 'class',
  shoes: 'shoe',
  heroes: 'hero',
};

/**
 * Lightweight English morphology stemmer for creative asset queries.
 */
export function stemWord(raw: string): string {
  const w = raw.toLowerCase().trim();
  if (w.length <= 2) {
    return w;
  }
  if (IRREGULAR_STEMS[w]) {
    return IRREGULAR_STEMS[w];
  }
  if (w.length > 4 && w.endsWith('ies')) {
    return `${w.slice(0, -3)}y`;
  }
  if (w.length > 4 && (w.endsWith('ches') || w.endsWith('shes') || w.endsWith('xes') || w.endsWith('zes'))) {
    return w.slice(0, -2);
  }
  if (w.length > 5 && w.endsWith('ing')) {
    const base = w.slice(0, -3);
    if (base.length >= 3 && base[base.length - 1] === base[base.length - 2]) {
      return base.slice(0, -1);
    }
    return base;
  }
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is')) {
    return w.slice(0, -1);
  }
  return w;
}

/**
 * Phonetic normalization key to catch common spelling errors like:
 * "elefant" <-> "elephant", "holografic" <-> "holographic", "koffee" <-> "coffee",
 * "girafe" <-> "giraffe", "sniker" <-> "sneaker", "burgir" <-> "burger", "chrom" <-> "chrome".
 */
export function phoneticKey(raw: string): string {
  let s = stemWord(raw).replace(/[^a-z0-9]/g, '');
  if (s.length <= 2) {
    return s;
  }
  s = s
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/qu/g, 'kw')
    .replace(/x/g, 'ks')
    .replace(/c([eiy])/g, 's$1')
    .replace(/c/g, 'k')
    .replace(/gh/g, '')
    .replace(/(ee|ea|ie|ei)/g, 'i')
    .replace(/(oo|ou)/g, 'u')
    .replace(/(ai|ay)/g, 'a')
    .replace(/(.)\1+/g, '$1');
  // Drop trailing silent 'e' on longer words ("chrome" -> "krom", "perfume" -> "perfum")
  if (s.length > 3 && s.endsWith('e')) {
    s = s.slice(0, -1);
  }
  return s;
}

export function maxAllowedTypoDistance(wordLen: number): number {
  if (wordLen <= 2) {
    return 0;
  }
  if (wordLen <= 5) {
    return 1;
  }
  if (wordLen <= 9) {
    return 2;
  }
  return 3;
}

export function isTypoMatch(queryWord: string, targetWord: string): boolean {
  const qw = stemWord(queryWord);
  const tw = stemWord(targetWord);
  if (!qw || !tw) {
    return false;
  }
  if (tw === qw || tw.startsWith(qw)) {
    return true;
  }

  // Prefix-tolerant check for partial words ("holo" -> "holographic", "eleph" -> "elephant")
  if (qw.length >= 3 && tw.includes(qw)) {
    return true;
  }

  const maxDist = maxAllowedTypoDistance(Math.min(qw.length, tw.length));
  if (Math.abs(tw.length - qw.length) <= maxDist && getDamerauLevenshteinDistance(qw, tw) <= maxDist) {
    return true;
  }

  // Phonetic match ("elefant" === "elephant", "koffee" === "coffee", "holografic" === "holographic")
  if (qw.length >= 4 && tw.length >= 4) {
    const pq = phoneticKey(qw);
    const pt = phoneticKey(tw);
    if (pq.length >= 3 && pt.length >= 3) {
      if (pq === pt || pt.startsWith(pq)) {
        return true;
      }
      const pDist = pq.length <= 5 ? 1 : 2;
      if (Math.abs(pq.length - pt.length) <= pDist && getDamerauLevenshteinDistance(pq, pt) <= pDist) {
        return true;
      }
    }
  }

  return false;
}

export function fuzzyMatch(query: string, target: string): boolean {
  const q = query.toLowerCase().trim();
  const t = target.toLowerCase();
  if (!q) {
    return true;
  }
  if (t.includes(q)) {
    return true;
  }

  const queryWords = q.split(/[\s\-_/]+/).filter(Boolean);
  const targetWords = t.split(/[\s\W_]+/).filter(Boolean);

  return queryWords.every((qw) => targetWords.some((tw) => isTypoMatch(qw, tw)));
}
