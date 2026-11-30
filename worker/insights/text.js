// Small text helpers shared by the scorer, the dashboard and the samples.

// FNV-1a: a quick, stable number from a string (for canned answers and chart colours, never security).
export function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A pattern matching any of the brand's names as whole words, ignoring case.
export function namePattern(names) {
  const list = (names || []).map((n) => String(n).trim()).filter(Boolean).sort((a, b) => b.length - a.length);
  if (!list.length) return null;
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${list.map(escRe).join('|')})(?![\\p{L}\\p{N}])`, 'giu');
}

export function mentions(text, names) {
  const re = namePattern(names);
  return re ? re.test(String(text || '')) : false;
}

export function domainOf(url) {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

// "anthonyis.uk" matches anthonyis.uk, www.anthonyis.uk and docs.anthonyis.uk.
export function isOwnDomain(host, domains) {
  const h = String(host || '').toLowerCase().replace(/^www\./, '');
  return (domains || []).some((d) => {
    const x = String(d).toLowerCase().trim().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
    return x && (h === x || h.endsWith(`.${x}`));
  });
}

// How a recommended name is counted across answers: "Kestrel & Finch Ltd." and "kestrel & finch"
// are the same business, and so are "Charle" and "Charle Agency": a last word that only says what
// kind of business it is doesn't make a second one.
export function nameKey(name) {
  const k = String(name || '')
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/\b(ltd|limited|llp|inc|plc)\b\.?/g, '')
    .replace(/[^\p{L}\p{N}&' ]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return k.replace(/(?: (?:agency|studio|studios|group|uk))+$/, '').replace(/ &$/, '').trim() || k;
}

// The spelling used most for a business, from a count of each spelling (the longer one on a tie).
export function commonName(spellings) {
  return [...spellings.entries()].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length || a[0].localeCompare(b[0]))[0]?.[0] || '';
}

export function list(text, max = 20) {
  return String(text || '')
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, max);
}

// Searches and sites a brand has asked to leave out of the advice (Settings, one per line). A line
// with a dot and no spaces is a site; anything else is a search, matched anywhere in the words.
export function leftOut(brand) {
  const lines = String(brand?.ignore_list || '').split('\n').map((l) => l.trim().toLowerCase()).filter(Boolean);
  const sites = lines.filter((l) => !/\s/.test(l) && l.includes('.'));
  const words = lines.filter((l) => !sites.includes(l));
  return {
    search: (q) => words.some((w) => String(q || '').toLowerCase().includes(w)),
    site: (d) => sites.some((x) => d === x || String(d || '').endsWith(`.${x}`)),
  };
}
