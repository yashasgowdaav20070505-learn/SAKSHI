import type {
  Employer,
  FuzzyEmployerMatch,
  FuzzyWorksiteMatch,
  Worksite,
} from '../types/ledger';

const EMPLOYER_STOP_WORDS = new Set([
  'contractor',
  'sir',
  'madam',
  'maam',
  'mam',
  'anna',
  'akka',
  'ji',
  'bhai',
  'sahab',
  'saab',
  'site',
  'construction',
  'apartment',
  'cleaning',
  'mistri',
  'maistry',
  'boss',
  'owner',
  'avaru',
  'hattira',
  'hatra',
  'garu',
  'sheth',
  'builder',
  'builders',
]);

const WORKSITE_STOP_WORDS = new Set([
  'site',
  'worksite',
  'construction',
  'apartment',
  'apartments',
  'building',
  'block',
  'phase',
  'tower',
  'road',
  'main',
  'cross',
  'layout',
  'nagar',
  'near',
  'project',
]);

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    // Preserve Latin, Devanagari (Hindi/Marathi), Tamil, Telugu, Kannada
    .replace(/[^a-z0-9\u0900-\u097f\u0b80-\u0bff\u0c00-\u0c7f\u0c80-\u0cff\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function significantTokens(input: string, stopWords: Set<string>): string[] {
  const tokens = normalizeText(input).split(' ').filter(Boolean);
  const filtered = tokens.filter((tok) => !stopWords.has(tok) && tok.length > 1);
  return filtered.length > 0 ? filtered : tokens;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function stringSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(a, b) / maxLen;
}

/**
 * Compares an extracted employer name against existing employers in local storage.
 * Returns the closest match when similarity >= 0.58 (e.g., "Ravi" vs "Ravi Contractor"
 * or "Ravi Contractor" vs "Ravi - Construction Site A").
 */
export function findFuzzyEmployerMatch(
  extractedName: string | null | undefined,
  employers: Employer[]
): FuzzyEmployerMatch | null {
  const raw = (extractedName || '').trim();
  if (!raw || employers.length === 0) return null;

  const normQuery = normalizeText(raw);
  const queryTokens = significantTokens(raw, EMPLOYER_STOP_WORDS);
  if (!normQuery) return null;

  let best: FuzzyEmployerMatch | null = null;

  for (const emp of employers) {
    const normEmp = normalizeText(emp.name);
    const empPrimaryName = normalizeText(emp.name.split(/[-—–(]/)[0] || emp.name);
    const empTokens = significantTokens(emp.name, EMPLOYER_STOP_WORDS);

    if (normQuery === normEmp) {
      return { employer: emp, score: 1, isExact: true };
    }

    let score = 0;

    // Direct primary name match in either direction (e.g. "Ravi" vs "Ravi - Construction Site A" or "Ravi Contractor" vs "Ravi")
    if (
      normQuery === empPrimaryName ||
      queryTokens.includes(empPrimaryName) ||
      empTokens.includes(normQuery)
    ) {
      score = Math.max(score, 0.94);
    }

    // Substring containment on meaningful strings
    if (
      normQuery.length >= 3 &&
      empPrimaryName.length >= 3 &&
      (normEmp.includes(normQuery) ||
        normQuery.includes(normEmp) ||
        normQuery.includes(empPrimaryName) ||
        empPrimaryName.includes(normQuery))
    ) {
      score = Math.max(score, 0.88);
    }

    // Token-level similarity (handles "Ravi Contractor" vs "Ravi" or typos like "Ravii")
    for (const qt of queryTokens) {
      for (const et of empTokens) {
        const sim = stringSimilarity(qt, et);
        if (sim >= 0.72) {
          score = Math.max(score, sim * 0.92);
        }
      }
    }

    // Full normalized string similarity fallback
    score = Math.max(score, stringSimilarity(normQuery, empPrimaryName) * 0.9);

    if (score >= 0.58 && (!best || score > best.score)) {
      best = {
        employer: emp,
        score: Number(score.toFixed(2)),
        isExact: false,
      };
    }
  }

  return best;
}

/**
 * Compares an extracted worksite name against existing worksites in local storage.
 * Prefers worksites belonging to the matched employer when available.
 */
export function findFuzzyWorksiteMatch(
  extractedWorksite: string | null | undefined,
  worksites: Worksite[],
  preferredEmployerId?: string | null
): FuzzyWorksiteMatch | null {
  const raw = (extractedWorksite || '').trim();
  if (!raw || worksites.length === 0) return null;

  const normQuery = normalizeText(raw);
  const queryTokens = significantTokens(raw, WORKSITE_STOP_WORDS);
  if (!normQuery) return null;

  let best: FuzzyWorksiteMatch | null = null;

  for (const site of worksites) {
    const normName = normalizeText(site.name);
    const normLocation = normalizeText(site.location || '');
    const combinedTokens = significantTokens(`${site.name} ${site.location || ''}`, WORKSITE_STOP_WORDS);

    if (normQuery === normName) {
      return { worksite: site, score: 1, isExact: true };
    }

    let score = 0;

    if (
      normQuery.length >= 3 &&
      (normName.includes(normQuery) ||
        normQuery.includes(normName) ||
        (normLocation.length >= 3 && (normLocation.includes(normQuery) || normQuery.includes(normLocation))))
    ) {
      score = Math.max(score, 0.89);
    }

    for (const qt of queryTokens) {
      for (const st of combinedTokens) {
        const sim = stringSimilarity(qt, st);
        if (sim >= 0.74) {
          score = Math.max(score, sim * 0.91);
        }
      }
    }

    score = Math.max(score, stringSimilarity(normQuery, normName) * 0.88);

    // Slight preference boost if worksite already belongs to the matched employer
    if (score >= 0.55 && preferredEmployerId && site.employer_id === preferredEmployerId) {
      score = Math.min(0.98, score + 0.04);
    }

    if (score >= 0.6 && (!best || score > best.score)) {
      best = {
        worksite: site,
        score: Number(score.toFixed(2)),
        isExact: false,
      };
    }
  }

  return best;
}
