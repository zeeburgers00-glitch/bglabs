export interface GitHubRepoItem {
  fullName: string;
  name: string;
  owner: string;
  description: string;
  url: string;
  stars: number;
  forks: number;
  openIssues: number;
  language: string;
  license: string;
  topics: string[];
  updatedAt: string;
  defaultBranch: string;
}

export interface GitHubSearchResponse {
  ok: boolean;
  query: string;
  repos: GitHubRepoItem[];
  totalCount: number;
  error?: string;
}

export interface GitHubTreeEntry {
  path: string;
  type: 'file' | 'dir';
  size?: number;
}

export interface GitHubDigestResponse {
  ok: boolean;
  repo?: GitHubRepoItem;
  languages: Array<{ name: string; share: number }>;
  tree: GitHubTreeEntry[];
  readme: string;
  digestMarkdown: string;
  fetchedAt: number;
  error?: string;
}

const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_TIMEOUT_MS = 9000;

function githubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'BG-AI-Workspace/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export function parseGitHubRepoRef(raw: string): { owner: string; repo: string } | null {
  const trimmed = raw.trim().replace(/\.git$/i, '').replace(/\/+$/, '');
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/i);
  if (urlMatch) {
    return { owner: urlMatch[1], repo: urlMatch[2] };
  }

  const slugMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (slugMatch) {
    return { owner: slugMatch[1], repo: slugMatch[2] };
  }

  return null;
}

function mapRepo(raw: Record<string, unknown>): GitHubRepoItem {
  const ownerObj = (raw.owner ?? {}) as Record<string, unknown>;
  const licenseObj = (raw.license ?? {}) as Record<string, unknown>;
  return {
    fullName: String(raw.full_name ?? ''),
    name: String(raw.name ?? ''),
    owner: String(ownerObj.login ?? ''),
    description: String(raw.description ?? '').slice(0, 320),
    url: String(raw.html_url ?? ''),
    stars: Number(raw.stargazers_count ?? 0) || 0,
    forks: Number(raw.forks_count ?? 0) || 0,
    openIssues: Number(raw.open_issues_count ?? 0) || 0,
    language: String(raw.language ?? 'Mixed'),
    license: String(licenseObj.spdx_id ?? licenseObj.name ?? 'Unspecified'),
    topics: Array.isArray(raw.topics)
      ? raw.topics.filter((t): t is string => typeof t === 'string').slice(0, 8)
      : [],
    updatedAt: String(raw.updated_at ?? ''),
    defaultBranch: String(raw.default_branch ?? 'main'),
  };
}

async function fetchJsonSafe(url: string): Promise<{ ok: boolean; status: number; data: unknown; error?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GITHUB_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: githubHeaders(),
      signal: controller.signal,
    });
    if (!res.ok) {
      if (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0') {
        return {
          ok: false,
          status: res.status,
          data: null,
          error: 'GitHub public API rate limit reached. Try again in a few minutes.',
        };
      }
      if (res.status === 404) {
        return { ok: false, status: res.status, data: null, error: 'Repository not found or is private.' };
      }
      return { ok: false, status: res.status, data: null, error: `GitHub API returned HTTP ${res.status}.` };
    }
    const data = await res.json();
    return { ok: true, status: res.status, data };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: null,
      error:
        err instanceof Error && err.name === 'AbortError'
          ? 'GitHub request timed out.'
          : err instanceof Error
            ? err.message
            : 'Unable to reach GitHub API.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function searchGitHubRepos(rawQuery: string, rawLimit = 10): Promise<GitHubSearchResponse> {
  const query = rawQuery.trim().slice(0, 180);
  if (!query) {
    return { ok: false, query: '', repos: [], totalCount: 0, error: 'Enter a search term for GitHub repositories.' };
  }
  const perPage = Math.max(1, Math.min(20, Math.floor(rawLimit)));
  const url = `${GITHUB_API_BASE}/search/repositories?q=${encodeURIComponent(query)}&sort=stars&order=desc&per_page=${perPage}`;
  const res = await fetchJsonSafe(url);
  if (!res.ok || !res.data || typeof res.data !== 'object') {
    return { ok: false, query, repos: [], totalCount: 0, error: res.error || 'GitHub search failed.' };
  }
  const body = res.data as { total_count?: number; items?: Array<Record<string, unknown>> };
  const repos = Array.isArray(body.items) ? body.items.map(mapRepo) : [];
  return {
    ok: true,
    query,
    repos,
    totalCount: Number(body.total_count ?? repos.length) || repos.length,
  };
}

export async function digestGitHubRepo(rawRef: string): Promise<GitHubDigestResponse> {
  const fetchedAt = Date.now();
  const parsed = parseGitHubRepoRef(rawRef);
  if (!parsed) {
    return {
      ok: false,
      languages: [],
      tree: [],
      readme: '',
      digestMarkdown: '',
      fetchedAt,
      error: 'Enter a valid repository like owner/repo or https://github.com/owner/repo.',
    };
  }

  const base = `${GITHUB_API_BASE}/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`;
  const [repoRes, langRes, contentsRes, readmeRes] = await Promise.all([
    fetchJsonSafe(base),
    fetchJsonSafe(`${base}/languages`),
    fetchJsonSafe(`${base}/contents`),
    fetchJsonSafe(`${base}/readme`),
  ]);

  if (!repoRes.ok || !repoRes.data || typeof repoRes.data !== 'object') {
    return {
      ok: false,
      languages: [],
      tree: [],
      readme: '',
      digestMarkdown: '',
      fetchedAt,
      error: repoRes.error || 'Could not load repository metadata.',
    };
  }

  const repo = mapRepo(repoRes.data as Record<string, unknown>);

  // Language share breakdown
  const languages: Array<{ name: string; share: number }> = [];
  if (langRes.ok && langRes.data && typeof langRes.data === 'object') {
    const entries = Object.entries(langRes.data as Record<string, unknown>)
      .map(([name, bytes]) => ({ name, bytes: Number(bytes) || 0 }))
      .filter((x) => x.bytes > 0)
      .sort((a, b) => b.bytes - a.bytes);
    const total = entries.reduce((sum, x) => sum + x.bytes, 0);
    if (total > 0) {
      for (const e of entries.slice(0, 6)) {
        languages.push({ name: e.name, share: Math.round((e.bytes / total) * 1000) / 10 });
      }
    }
  }

  // Root file tree
  const tree: GitHubTreeEntry[] = [];
  if (contentsRes.ok && Array.isArray(contentsRes.data)) {
    for (const item of contentsRes.data.slice(0, 60)) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const name = String(obj.path ?? obj.name ?? '');
      if (!name) continue;
      tree.push({
        path: name,
        type: obj.type === 'dir' ? 'dir' : 'file',
        size: typeof obj.size === 'number' ? obj.size : undefined,
      });
    }
    tree.sort((a, b) => (a.type === b.type ? a.path.localeCompare(b.path) : a.type === 'dir' ? -1 : 1));
  }

  // README decoded safely
  let readme = '';
  if (readmeRes.ok && readmeRes.data && typeof readmeRes.data === 'object') {
    const r = readmeRes.data as { content?: string; encoding?: string };
    if (typeof r.content === 'string' && r.encoding === 'base64') {
      try {
        readme = Buffer.from(r.content.replace(/\s+/g, ''), 'base64')
          .toString('utf8')
          .slice(0, 6500);
      } catch {
        readme = '';
      }
    }
  }

  const treeLines = tree.map((entry) => `${entry.type === 'dir' ? '📁' : '📄'} ${entry.path}`);
  const langLine = languages.length
    ? languages.map((l) => `${l.name} (${l.share}%)`).join(' · ')
    : repo.language;

  const digestMarkdown = [
    `# ${repo.fullName}`,
    repo.description ? `> ${repo.description}` : '',
    '',
    `- **URL**: ${repo.url}`,
    `- **Stars**: ${repo.stars.toLocaleString()} · **Forks**: ${repo.forks.toLocaleString()} · **Open Issues**: ${repo.openIssues.toLocaleString()}`,
    `- **Languages**: ${langLine}`,
    `- **License**: ${repo.license} · **Default Branch**: ${repo.defaultBranch}`,
    repo.topics.length ? `- **Topics**: ${repo.topics.join(', ')}` : '',
    '',
    treeLines.length ? `## Repository Structure (${tree.length} top-level entries)\n\`\`\`text\n${treeLines.join('\n')}\n\`\`\`` : '',
    readme ? `## README Preview\n${readme}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    ok: true,
    repo,
    languages,
    tree,
    readme,
    digestMarkdown,
    fetchedAt,
  };
}

/**
 * MarkItDown-inspired HTML / rich text -> clean LLM-ready Markdown converter.
 */
export function convertHtmlToMarkdown(raw: string): string {
  const input = raw.slice(0, 120_000);
  if (!input.trim()) return '';

  const looksHtml = /<[a-z][\s\S]*>/i.test(input);
  if (!looksHtml) {
    return input.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  const md = input
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/gi, (_m, code: string) => `\n\`\`\`\n${decodeEntities(code)}\n\`\`\`\n`)
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, (_m, code: string) => `\`${decodeEntities(code.trim())}\``)
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, (_m, t: string) => `\n# ${stripInline(t)}\n`)
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, (_m, t: string) => `\n## ${stripInline(t)}\n`)
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, (_m, t: string) => `\n### ${stripInline(t)}\n`)
    .replace(/<h[4-6][^>]*>([\s\S]*?)<\/h[4-6]>/gi, (_m, t: string) => `\n#### ${stripInline(t)}\n`)
    .replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, (_m, _tag, t: string) => `**${stripInline(t)}**`)
    .replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, (_m, _tag, t: string) => `*${stripInline(t)}*`)
    .replace(/<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_m, href: string, t: string) => {
      const label = stripInline(t);
      if (!label || /^(javascript|data):/i.test(href)) return label;
      return `[${label}](${href})`;
    })
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_m, t: string) => `- ${stripInline(t)}\n`)
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_m, t: string) => `\n> ${stripInline(t)}\n`)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|section|article|header|footer|tr)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');

  return decodeEntities(md)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function stripInline(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
}

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}
