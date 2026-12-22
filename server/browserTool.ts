import dns from 'node:dns/promises';
import net from 'node:net';

export interface BrowserFetchResult {
  ok: boolean;
  url: string;
  finalUrl?: string;
  status?: number;
  title?: string;
  description?: string;
  text?: string;
  links?: Array<{ text: string; url: string }>;
  fetchedAt: number;
  error?: string;
}

const MAX_RESPONSE_BYTES = 1_000_000;
const FETCH_TIMEOUT_MS = 8000;

function isPrivateOrReservedIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (version === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::' || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80:')) {
      return true;
    }
    if (lower.startsWith('::ffff:')) {
      return isPrivateOrReservedIp(lower.slice(7));
    }
    return false;
  }
  return true;
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  const trimmed = rawUrl.trim();
  if (!trimmed) throw new Error('Enter a valid https:// URL.');

  let parsed: URL;
  try {
    parsed = new URL(trimmed.startsWith('http://') || trimmed.startsWith('https://') ? trimmed : `https://${trimmed}`);
  } catch {
    throw new Error('Invalid URL format.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http:// and https:// URLs are allowed.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    throw new Error('Private or loopback addresses cannot be fetched.');
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error('Private or reserved IP addresses cannot be fetched.');
    }
    return parsed;
  }

  const records = await dns.lookup(host, { all: true });
  if (!records || records.length === 0) {
    throw new Error('Could not resolve domain.');
  }
  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error('Domain resolves to a private/reserved IP address.');
    }
  }
  return parsed;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function stripHtmlToText(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<\/?(p|div|br|li|h[1-6]|tr|section|article|header|footer)[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim(),
  );
}

function extractLinks(html: string, baseUrl: URL): Array<{ text: string; url: string }> {
  const results: Array<{ text: string; url: string }> = [];
  const seen = new Set<string>();
  const re = /<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null && results.length < 25) {
    const rawHref = m[1].trim();
    if (!rawHref || rawHref.startsWith('#') || /^(javascript|mailto|tel|data):/i.test(rawHref)) {
      continue;
    }
    try {
      const resolved = new URL(rawHref, baseUrl);
      if (resolved.protocol !== 'https:' && resolved.protocol !== 'http:') continue;
      const href = resolved.toString();
      if (seen.has(href)) continue;
      seen.add(href);
      const label = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
      if (label.length >= 2) {
        results.push({ text: label.slice(0, 90), url: href });
      }
    } catch {
      // skip invalid href
    }
  }
  return results;
}

export async function fetchWebPage(rawUrl: string): Promise<BrowserFetchResult> {
  const fetchedAt = Date.now();
  let target: URL;
  try {
    target = await assertSafePublicUrl(rawUrl);
  } catch (err) {
    return {
      ok: false,
      url: rawUrl,
      fetchedAt,
      error: err instanceof Error ? err.message : 'Blocked or invalid URL.',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(target.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': 'PrismWorkspaceReader/1.0',
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9',
      },
      signal: controller.signal,
    });

    // Follow at most 1 safe redirect manually to prevent open-redirect SSRF bypass
    let activeRes = res;
    let finalUrl = target;
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (location) {
        const nextUrl = new URL(location, target);
        await assertSafePublicUrl(nextUrl.toString());
        finalUrl = nextUrl;
        activeRes = await fetch(nextUrl.toString(), {
          method: 'GET',
          redirect: 'error',
          headers: {
            'User-Agent': 'PrismWorkspaceReader/1.0',
            Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9',
          },
          signal: controller.signal,
        });
      }
    }

    const contentType = (activeRes.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('text/') && !contentType.includes('application/xhtml') && !contentType.includes('application/json')) {
      return {
        ok: false,
        url: target.toString(),
        finalUrl: finalUrl.toString(),
        status: activeRes.status,
        fetchedAt,
        error: `Unsupported content type: ${contentType || 'unknown'}.`,
      };
    }

    const reader = activeRes.body?.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > MAX_RESPONSE_BYTES) {
          chunks.push(value.subarray(0, Math.max(0, value.byteLength - (totalBytes - MAX_RESPONSE_BYTES))));
          await reader.cancel();
          break;
        }
        chunks.push(value);
      }
    }

    const buffer = Buffer.concat(chunks.map((c) => Buffer.from(c)));
    const rawText = buffer.toString('utf8');

    const titleMatch = rawText.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const descMatch =
      rawText.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) ||
      rawText.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);

    const isHtml = contentType.includes('html') || rawText.trimStart().startsWith('<');
    const title = titleMatch ? decodeHtmlEntities(titleMatch[1].replace(/\s+/g, ' ').trim()).slice(0, 180) : finalUrl.hostname;
    const description = descMatch ? decodeHtmlEntities(descMatch[1].trim()).slice(0, 320) : '';
    const text = (isHtml ? stripHtmlToText(rawText) : rawText).slice(0, 8000);
    const links = isHtml ? extractLinks(rawText, finalUrl) : [];

    return {
      ok: activeRes.ok,
      url: target.toString(),
      finalUrl: finalUrl.toString(),
      status: activeRes.status,
      title,
      description,
      text,
      links,
      fetchedAt,
      error: activeRes.ok ? undefined : `Page returned HTTP ${activeRes.status}.`,
    };
  } catch (err) {
    return {
      ok: false,
      url: target.toString(),
      fetchedAt,
      error:
        err instanceof Error && err.name === 'AbortError'
          ? 'Request timed out after 8 seconds.'
          : err instanceof Error
            ? err.message
            : 'Could not fetch page.',
    };
  } finally {
    clearTimeout(timeout);
  }
}

export interface WebSearchResultItem {
  title: string;
  url: string;
  snippet: string;
  source: 'duckduckgo' | 'wikipedia';
}

export interface WebSearchResponse {
  ok: boolean;
  query: string;
  results: WebSearchResultItem[];
  searchedAt: number;
  error?: string;
}

export interface BackgroundResearchResult {
  ok: boolean;
  query: string;
  steps: Array<{ action: string; detail: string; ok: boolean }>;
  searchResults: WebSearchResultItem[];
  pages: BrowserFetchResult[];
  searchedAt: number;
  error?: string;
}

function unwrapDuckDuckGoUrl(rawHref: string): string {
  const cleaned = decodeHtmlEntities(rawHref.trim());
  try {
    const parsed = new URL(cleaned.startsWith('//') ? `https:${cleaned}` : cleaned);
    const uddg = parsed.searchParams.get('uddg');
    if (uddg) {
      const target = decodeURIComponent(uddg);
      if (target.startsWith('https://') || target.startsWith('http://')) return target;
    }
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // ignore malformed redirect href
  }
  return '';
}

async function searchDuckDuckGoHtml(query: string, maxResults: number): Promise<WebSearchResultItem[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; PrismBackgroundBrowser/1.0; +https://example.com)',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const html = await res.text();
    const out: WebSearchResultItem[] = [];
    const seen = new Set<string>();

    const blockRe =
      /<a[^>]+class=["'][^"']*result__a[^"']*["'][^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<a[^>]+class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\/a>|<div[^>]+class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\/div>)?/gi;

    let m: RegExpExecArray | null;
    while ((m = blockRe.exec(html)) !== null && out.length < maxResults) {
      const resolvedUrl = unwrapDuckDuckGoUrl(m[1]);
      if (!resolvedUrl || seen.has(resolvedUrl)) continue;
      seen.add(resolvedUrl);
      const title = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 180);
      const rawSnippet = m[3] || m[4] || '';
      const snippet = decodeHtmlEntities(rawSnippet.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 320);
      if (title && resolvedUrl) {
        out.push({ title, url: resolvedUrl, snippet, source: 'duckduckgo' });
      }
    }
    return out;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function searchWikipediaOpenSearch(query: string, maxResults: number): Promise<WebSearchResultItem[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=${maxResults}&format=json`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent': 'PrismBackgroundBrowser/1.0',
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      query?: { search?: Array<{ title?: string; snippet?: string }> };
    };
    const items = data.query?.search ?? [];
    return items.slice(0, maxResults).map((it) => {
      const title = String(it.title ?? '').trim();
      const snippet = decodeHtmlEntities(String(it.snippet ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 300);
      return {
        title,
        url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, '_'))}`,
        snippet,
        source: 'wikipedia' as const,
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Live background web search using DuckDuckGo HTML with Wikipedia fallback.
 */
export async function searchWebBackground(rawQuery: string, rawMax = 6): Promise<WebSearchResponse> {
  const query = rawQuery.trim().slice(0, 260);
  const searchedAt = Date.now();
  if (!query) {
    return { ok: false, query: '', results: [], searchedAt, error: 'Search query is required.' };
  }
  const maxResults = Math.max(1, Math.min(10, Math.floor(rawMax)));

  let results = await searchDuckDuckGoHtml(query, maxResults);
  if (results.length === 0) {
    results = await searchWikipediaOpenSearch(query, maxResults);
  }

  return {
    ok: results.length > 0,
    query,
    results,
    searchedAt,
    error: results.length > 0 ? undefined : 'No live search results found. Try a broader query.',
  };
}

/**
 * Autonomous background browser research: searches the web, picks top public URLs,
 * reads them safely in parallel with SSRF checks, and returns structured trace steps.
 */
export async function researchWebBackground(
  rawQuery: string,
  rawMaxPages = 3,
): Promise<BackgroundResearchResult> {
  const searchedAt = Date.now();
  const query = rawQuery.trim().slice(0, 260);
  const maxPages = Math.max(1, Math.min(4, Math.floor(rawMaxPages)));
  const steps: Array<{ action: string; detail: string; ok: boolean }> = [];

  if (!query) {
    return {
      ok: false,
      query: '',
      steps,
      searchResults: [],
      pages: [],
      searchedAt,
      error: 'Search query is required.',
    };
  }

  const searchRes = await searchWebBackground(query, Math.max(6, maxPages + 2));
  steps.push({
    action: 'Search Web',
    detail: searchRes.ok
      ? `Found ${searchRes.results.length} results for "${query}"`
      : searchRes.error || 'Search returned no results',
    ok: searchRes.ok,
  });

  if (!searchRes.ok || searchRes.results.length === 0) {
    return {
      ok: false,
      query,
      steps,
      searchResults: [],
      pages: [],
      searchedAt,
      error: searchRes.error || 'No web results available.',
    };
  }

  const targets = searchRes.results.slice(0, maxPages);
  const pages = await Promise.all(targets.map((t) => fetchWebPage(t.url)));

  pages.forEach((p, idx) => {
    const label = p.title || targets[idx]?.title || targets[idx]?.url || 'Page';
    steps.push({
      action: `Read Page ${idx + 1}`,
      detail: p.ok ? `${label} (${(p.text || '').length} chars)` : p.error || 'Skipped',
      ok: p.ok,
    });
  });

  return {
    ok: pages.some((p) => p.ok) || searchRes.results.length > 0,
    query,
    steps,
    searchResults: searchRes.results,
    pages,
    searchedAt,
  };
}

