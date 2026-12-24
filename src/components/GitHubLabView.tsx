import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  FileCode2,
  FileText,
  Folder,
  GitBranch,
  Loader2,
  Search,
  Send,
  Sparkles,
  Star,
} from 'lucide-react';

interface GitHubRepoItem {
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

interface GitHubDigestResponse {
  ok: boolean;
  repo?: GitHubRepoItem;
  languages: Array<{ name: string; share: number }>;
  tree: Array<{ path: string; type: 'file' | 'dir'; size?: number }>;
  readme: string;
  digestMarkdown: string;
  fetchedAt: number;
  error?: string;
}

interface GitHubLabViewProps {
  onSendToChat: (prompt: string) => void;
  onSaveSnippet: (code: string, language: string) => void;
}

const CURATED_REPOS: Array<{ slug: string; category: string; summary: string }> = [
  {
    slug: 'coderamp-labs/gitingest',
    category: 'Repo Context',
    summary: 'Converts any Git repository into a clean, prompt-friendly text digest for LLMs.',
  },
  {
    slug: 'yamadashy/repomix',
    category: 'Repo Context',
    summary: 'Packs an entire codebase into a token-efficient XML, Markdown, or JSON file.',
  },
  {
    slug: 'danielmiessler/fabric',
    category: 'Prompt Patterns',
    summary: 'Modular crowdsourced AI prompt patterns for wisdom extraction, security, and writing.',
  },
  {
    slug: 'microsoft/markitdown',
    category: 'Docs → Markdown',
    summary: 'Transforms PDFs, Office docs, HTML, and audio notes into clean LLM-ready Markdown.',
  },
  {
    slug: 'bytedance/deer-flow',
    category: 'Super Agent',
    summary: 'Long-horizon Super Agent harness with sub-agents, memory, and research pipelines.',
  },
  {
    slug: 'browser-use/browser-use',
    category: 'Browser Agent',
    summary: 'Enables AI agents to navigate, extract, and automate real web workflows.',
  },
  {
    slug: 'OpenHands/OpenHands',
    category: 'Coding Agent',
    summary: 'Autonomous open-source software engineering agent for code, tests, and terminal tasks.',
  },
  {
    slug: 'Shubhamsaboo/awesome-llm-apps',
    category: 'Templates',
    summary: '100+ production-ready AI agents, RAG pipelines, and multi-agent application blueprints.',
  },
  {
    slug: 'langchain-ai/langgraph',
    category: 'Orchestration',
    summary: 'Stateful graph execution engine for cyclic multi-agent think → act → verify loops.',
  },
  {
    slug: 'crewAIInc/crewAI',
    category: 'Multi-Agent',
    summary: 'Role-playing multi-agent crew framework for collaborative task execution.',
  },
];

const FABRIC_PATTERNS: Array<{
  id: string;
  name: string;
  tag: string;
  description: string;
  prompt: string;
}> = [
  {
    id: 'extract_wisdom',
    name: 'extract_wisdom',
    tag: 'Research',
    description: 'Distills articles, transcripts, or notes into summary, main ideas, insights, quotes, and actions.',
    prompt:
      'Apply the extract_wisdom pattern. Output clean sections: ONE-SENTENCE SUMMARY, MAIN IDEAS (bullets), KEY INSIGHTS, QUOTES (verbatim only), HABITS/TACTICS, and ACTIONABLE NEXT STEPS:\n\n',
  },
  {
    id: 'analyze_claims',
    name: 'analyze_claims',
    tag: 'Research',
    description: 'Audits factual claims, separates verified evidence from speculation, and spots bias.',
    prompt:
      'Apply the analyze_claims pattern. List each core claim, rate evidence strength (Strong / Moderate / Weak), note missing proof or counter-arguments, and flag any logical fallacies:\n\n',
  },
  {
    id: 'create_threat_model',
    name: 'create_threat_model',
    tag: 'Security',
    description: 'Generates a STRIDE threat model with trust boundaries, risks, and exact fixes.',
    prompt:
      'Apply the create_threat_model pattern. Map trust boundaries, assets, STRIDE threats (Spoofing, Tampering, Repudiation, Info Disclosure, DoS, Elevation), severity rankings, and concrete remediations for:\n\n',
  },
  {
    id: 'improve_prompt',
    name: 'improve_prompt',
    tag: 'Prompting',
    description: 'Upgrades any rough prompt with role, constraints, JSON schema, edge cases, and eval rubric.',
    prompt:
      'Apply the improve_prompt pattern. Rewrite the prompt below into a production-grade system + user prompt with clear objective, constraints, output format, edge-case guards, and 3 evaluation tests:\n\n',
  },
  {
    id: 'create_mermaid_diagram',
    name: 'create_mermaid_diagram',
    tag: 'Architecture',
    description: 'Turns any system description or workflow into clean Mermaid flowchart/sequence syntax.',
    prompt:
      'Apply the create_mermaid_diagram pattern. Produce a crisp, valid Mermaid diagram inside a ```mermaid block plus a brief explanation of each node and flow for:\n\n',
  },
  {
    id: 'review_code',
    name: 'review_code',
    tag: 'Coding',
    description: 'Reviews code for correctness, security, edge cases, performance, and minimal refactors.',
    prompt:
      'Apply the review_code pattern. Check bugs, security risks, race conditions, unnecessary complexity, and missing tests. Rank issues by severity and show minimal corrected snippets:\n\n',
  },
  {
    id: 'root_cause_debug',
    name: 'root_cause_debug',
    tag: 'Coding',
    description: 'Follows hypothesis → root cause → regression test → minimal patch workflow.',
    prompt:
      'Apply the root_cause_debug pattern. Identify the exact root cause, explain why it happens, write a minimal regression test, and provide the smallest clean fix for:\n\n',
  },
  {
    id: 'tdd_spec',
    name: 'tdd_spec',
    tag: 'Engineering',
    description: 'Breaks a feature into acceptance checks, failing test plan, and implementation steps.',
    prompt:
      'Apply the tdd_spec pattern. Define scope, edge cases, acceptance criteria, ordered failing-test checklist, and minimal implementation plan for:\n\n',
  },
  {
    id: 'write_prd',
    name: 'write_prd',
    tag: 'Product',
    description: 'Creates a crisp product requirements document with goals, non-goals, flows, and rollout.',
    prompt:
      'Apply the write_prd pattern. Write a lean PRD covering Problem, Users, Goals, Non-Goals, Core User Flows, Technical Architecture, Risks, and Launch Milestones for:\n\n',
  },
  {
    id: 'summarize_paper',
    name: 'summarize_paper',
    tag: 'Research',
    description: 'Condenses technical docs or research papers into problem, method, findings, and limits.',
    prompt:
      'Apply the summarize_paper pattern. Summarize Problem, Core Method, Key Results, Limitations, and Practical Takeaways concisely from:\n\n',
  },
  {
    id: 'repo_integration_plan',
    name: 'repo_integration_plan',
    tag: 'GitHub',
    description: 'Plans how to safely adapt an open-source GitHub repo into an existing codebase.',
    prompt:
      'Apply the repo_integration_plan pattern. Analyze licensing, dependencies, minimal modules to adopt, security checks, and step-by-step integration plan for:\n\n',
  },
  {
    id: 'api_design_review',
    name: 'api_design_review',
    tag: 'Architecture',
    description: 'Evaluates REST/SSE/WebSocket routes for schema clarity, auth, retries, and idempotency.',
    prompt:
      'Apply the api_design_review pattern. Review endpoints for naming, input validation, auth boundaries, error codes, rate limiting, and pagination:\n\n',
  },
];

export function GitHubLabView({ onSendToChat, onSaveSnippet }: GitHubLabViewProps) {
  const [tab, setTab] = useState<'explore' | 'digest' | 'patterns'>('explore');

  // Search tab state
  const [searchQuery, setSearchQuery] = useState('ai agent skills');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<GitHubRepoItem[]>([]);
  const [searchTotal, setSearchTotal] = useState<number | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Digest tab state
  const [repoInput, setRepoInput] = useState('coderamp-labs/gitingest');
  const [digestLoading, setDigestLoading] = useState(false);
  const [digest, setDigest] = useState<GitHubDigestResponse | null>(null);
  const [digestError, setDigestError] = useState<string | null>(null);
  const [copiedDigest, setCopiedDigest] = useState(false);

  // Patterns + MarkItDown tab state
  const [patternFilter, setPatternFilter] = useState('');
  const [patternInput, setPatternInput] = useState('');
  const [mdSource, setMdSource] = useState('');
  const [mdOutput, setMdOutput] = useState('');
  const [mdBusy, setMdBusy] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);

  const filteredPatterns = useMemo(() => {
    const q = patternFilter.trim().toLowerCase();
    if (!q) return FABRIC_PATTERNS;
    return FABRIC_PATTERNS.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.tag.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q),
    );
  }, [patternFilter]);

  const handleSearch = async (e?: FormEvent) => {
    e?.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    setSearchError(null);
    try {
      const res = await fetch('/api/github/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, limit: 12 }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        repos?: GitHubRepoItem[];
        totalCount?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setSearchError(data.error || 'GitHub search failed.');
        return;
      }
      setSearchResults(Array.isArray(data.repos) ? data.repos : []);
      setSearchTotal(typeof data.totalCount === 'number' ? data.totalCount : null);
    } catch {
      setSearchError('Could not reach the GitHub search endpoint.');
    } finally {
      setSearching(false);
    }
  };

  const runDigest = async (targetSlug: string) => {
    const clean = targetSlug.trim();
    if (!clean) return;
    setRepoInput(clean);
    setTab('digest');
    setDigestLoading(true);
    setDigestError(null);
    try {
      const res = await fetch('/api/github/digest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repo: clean }),
      });
      const data = (await res.json()) as GitHubDigestResponse;
      if (!res.ok || !data.ok) {
        setDigestError(data.error || 'Could not analyze repository.');
        setDigest(null);
        return;
      }
      setDigest(data);
    } catch {
      setDigestError('Could not reach the repo digest endpoint.');
      setDigest(null);
    } finally {
      setDigestLoading(false);
    }
  };

  const copyDigest = async () => {
    if (!digest?.digestMarkdown) return;
    try {
      await navigator.clipboard.writeText(digest.digestMarkdown);
      setCopiedDigest(true);
      setTimeout(() => setCopiedDigest(false), 1600);
    } catch {
      // ignore
    }
  };

  const runMarkItDown = async () => {
    if (!mdSource.trim()) return;
    setMdBusy(true);
    try {
      const res = await fetch('/api/tools/markitdown', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: mdSource }),
      });
      const data = (await res.json()) as { ok?: boolean; markdown?: string };
      if (res.ok && data.ok && typeof data.markdown === 'string') {
        setMdOutput(data.markdown);
      }
    } finally {
      setMdBusy(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto prism-scroll px-4 sm:px-8 py-5 sm:py-7 animate-view-fade">
      <div className="max-w-5xl mx-auto space-y-6 pb-8">
        {/* Header & Segmented Switcher */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-[clamp(1.5rem,2.7vw,2rem)] font-semibold tracking-[-0.025em] text-slate-900 dark:text-white">
              GitHub Lab &amp; Patterns
            </h1>
            <p className="mt-1 text-[13.5px] text-slate-600 dark:text-slate-400">
              Search live open-source repos, generate Gitingest-style digests, convert docs to Markdown, and run Fabric-inspired prompt patterns.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl glass-surface shrink-0 self-start md:self-auto overflow-x-auto max-w-full">
            {(
              [
                { id: 'explore', label: 'Repo Search', icon: Search },
                { id: 'digest', label: 'Repo Digest', icon: GitBranch },
                { id: 'patterns', label: 'Patterns & Docs', icon: Sparkles },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    tab === item.id
                      ? 'glass-active text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* TAB 1: LIVE GITHUB SEARCH + CURATED POWER REPOS */}
        {tab === 'explore' && (
          <div className="space-y-5">
            <form onSubmit={(e) => void handleSearch(e)} className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search GitHub repos (e.g. mcp servers, coding agents, rag, remotion)..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl text-[13.5px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={searching || !searchQuery.trim()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl glass-btn-primary text-[13px] font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                <span>{searching ? 'Searching...' : 'Search GitHub'}</span>
              </button>
            </form>

            {searchError && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-[13px] text-rose-600 dark:text-rose-400 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{searchError}</span>
              </div>
            )}

            {searchResults.length > 0 && (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between text-[12px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>Live GitHub Results</span>
                  <span>
                    {searchResults.length} shown{searchTotal ? ` · ${searchTotal.toLocaleString()} total` : ''}
                  </span>
                </div>

                <div className="glass-surface rounded-2xl divide-y divide-slate-900/8 dark:divide-white/8 overflow-hidden">
                  {searchResults.map((repo) => (
                    <div
                      key={repo.fullName}
                      className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-900/3 dark:hover:bg-white/4 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <a
                            href={repo.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-mono text-[13.5px] font-semibold text-sky-700 dark:text-sky-400 hover:underline truncate"
                          >
                            {repo.fullName}
                          </a>
                          <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                        </div>
                        <p className="text-[12.5px] text-slate-600 dark:text-slate-400 line-clamp-2">
                          {repo.description || 'No description provided.'}
                        </p>
                        <div className="flex items-center flex-wrap gap-x-2 text-[11.5px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Star className="w-3 h-3 text-amber-500" />
                            {repo.stars.toLocaleString()}
                          </span>
                          <span>·</span>
                          <span>{repo.language}</span>
                          <span>·</span>
                          <span>{repo.license}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void runDigest(repo.fullName)}
                          className="px-3 py-1.5 rounded-lg glass-surface glass-surface-interactive text-[12px] font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap cursor-pointer"
                        >
                          Digest
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onSendToChat(
                              `Use digest_github_repo on "${repo.fullName}" and explain its architecture, key features, and how to integrate or adapt its ideas cleanly into a TypeScript web app.`,
                            )
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg glass-btn-primary text-[12px] font-medium whitespace-nowrap cursor-pointer"
                        >
                          <Send className="w-3 h-3" />
                          <span>Analyze</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Curated Open-Source AI Agent Power Stack */}
            <section className="space-y-2.5">
              <div className="text-[12px] font-mono text-slate-500 dark:text-slate-400">
                Curated Open-Source Power Stack · {CURATED_REPOS.length} repositories
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {CURATED_REPOS.map((item) => (
                  <div
                    key={item.slug}
                    className="glass-surface rounded-2xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11.5px] font-mono text-slate-500 dark:text-slate-400">
                        <span className="text-sky-700 dark:text-sky-400 font-semibold truncate text-[13px]">
                          {item.slug}
                        </span>
                        <span className="shrink-0">{item.category}</span>
                      </div>
                      <p className="text-[12.5px] text-slate-600 dark:text-slate-400 leading-relaxed">
                        {item.summary}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void runDigest(item.slug)}
                        className="px-3 py-1.5 rounded-lg glass-surface glass-surface-interactive text-[12px] font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
                      >
                        Open Digest
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onSendToChat(
                            `Use digest_github_repo on "${item.slug}" and show me the best patterns, workflows, and code ideas to adopt into my projects.`,
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[12px] font-medium text-sky-700 dark:text-sky-400 hover:bg-sky-500/10 cursor-pointer"
                      >
                        <span>Ask BG AI →</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: GITINGEST / REPOMIX-STYLE REPO DIGEST */}
        {tab === 'digest' && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runDigest(repoInput);
              }}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              <div className="relative flex-1 min-w-0">
                <GitBranch className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={repoInput}
                  onChange={(e) => setRepoInput(e.target.value)}
                  placeholder="owner/repo or https://github.com/owner/repo"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl font-mono text-[13px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={digestLoading || !repoInput.trim()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl glass-btn-primary text-[13px] font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {digestLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{digestLoading ? 'Digesting...' : 'Build Digest'}</span>
              </button>
            </form>

            {digestError && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-[13px] text-rose-600 dark:text-rose-400 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{digestError}</span>
              </div>
            )}

            {!digest && !digestLoading && !digestError && (
              <div className="glass-surface rounded-2xl p-10 text-center space-y-2">
                <BookOpen className="w-6 h-6 mx-auto text-slate-400" />
                <div className="text-[14px] font-semibold text-slate-800 dark:text-slate-100">
                  Instant Repo Context Digest
                </div>
                <p className="text-[12.5px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Paste any public GitHub URL or <span className="font-mono">owner/repo</span> above to extract language shares, file structure, and README directly for BG AI.
                </p>
              </div>
            )}

            {digest?.ok && digest.repo && (
              <div className="space-y-4">
                <div className="glass-surface rounded-2xl p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <a
                        href={digest.repo.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-mono text-[17px] font-semibold text-slate-900 dark:text-white hover:underline break-all"
                      >
                        <span>{digest.repo.fullName}</span>
                        <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      </a>
                      <p className="text-[13px] text-slate-600 dark:text-slate-400">
                        {digest.repo.description || 'No description.'}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 text-[12px] font-mono text-slate-500 dark:text-slate-400 tabular-nums pt-0.5">
                        <span>★ {digest.repo.stars.toLocaleString()}</span>
                        <span>·</span>
                        <span>{digest.repo.forks.toLocaleString()} forks</span>
                        <span>·</span>
                        <span>{digest.repo.openIssues.toLocaleString()} issues</span>
                        <span>·</span>
                        <span>{digest.repo.license}</span>
                        <span>·</span>
                        <span>{digest.repo.defaultBranch}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void copyDigest()}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-surface glass-surface-interactive text-[12.5px] font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
                      >
                        {copiedDigest ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedDigest ? 'Copied' : 'Copy Digest'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSaveSnippet(digest.digestMarkdown, 'markdown')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-surface glass-surface-interactive text-[12.5px] font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onSendToChat(
                            `Analyze this GitHub repository digest in depth: explain its architecture, standout engineering ideas, risks, and give a step-by-step plan to adapt or integrate its best parts.\n\n${digest.digestMarkdown}`,
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-btn-primary text-[12.5px] font-medium cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Send to BG AI</span>
                      </button>
                    </div>
                  </div>

                  {/* Language Share Bar */}
                  {digest.languages.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-slate-900/8 dark:border-white/8">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                        {digest.languages.map((l) => (
                          <span key={l.name}>
                            {l.name} {l.share}%
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* Top-Level Tree */}
                  <div className="lg:col-span-4 glass-surface rounded-2xl p-4 space-y-2 max-h-[420px] overflow-y-auto prism-scroll">
                    <div className="text-[12px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      Root Structure ({digest.tree.length})
                    </div>
                    <div className="space-y-0.5">
                      {digest.tree.map((entry) => (
                        <div
                          key={entry.path}
                          className="flex items-center gap-2 px-2 py-1 rounded-lg text-[12.5px] font-mono text-slate-700 dark:text-slate-200"
                        >
                          {entry.type === 'dir' ? (
                            <Folder className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                          ) : (
                            <FileCode2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          )}
                          <span className="truncate">{entry.path}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* README Preview */}
                  <div className="lg:col-span-8 glass-surface rounded-2xl p-4 space-y-2 max-h-[420px] overflow-y-auto prism-scroll">
                    <div className="text-[12px] font-mono text-slate-500 dark:text-slate-400">
                      README Preview
                    </div>
                    <pre className="whitespace-pre-wrap break-words font-mono text-[12px] leading-relaxed text-slate-700 dark:text-slate-200">
                      {digest.readme || 'No README found in repository root.'}
                    </pre>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: FABRIC PATTERNS + MARKITDOWN */}
        {tab === 'patterns' && (
          <div className="space-y-6">
            <section className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-[12px] font-mono text-slate-500 dark:text-slate-400">
                  Prompt Patterns · {filteredPatterns.length} ready
                </div>
                <input
                  type="text"
                  value={patternFilter}
                  onChange={(e) => setPatternFilter(e.target.value)}
                  placeholder="Filter patterns..."
                  className="sm:w-64 px-3 py-1.5 rounded-xl text-[12.5px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
                />
              </div>

              <textarea
                rows={3}
                value={patternInput}
                onChange={(e) => setPatternInput(e.target.value)}
                placeholder="Optional: paste your text, URL, transcript, or code here — then click any pattern below to launch straight into BG AI..."
                className="w-full px-3.5 py-2.5 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none resize-y"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredPatterns.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      onSendToChat(
                        patternInput.trim()
                          ? `${p.prompt}${patternInput.trim()}`
                          : `${p.prompt}[Paste your input here]`,
                      )
                    }
                    className="text-left p-4 rounded-2xl glass-surface glass-surface-interactive glass-card-lift cursor-pointer space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[12.5px] font-semibold text-slate-900 dark:text-white truncate">
                        {p.name}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                        {p.tag}
                      </span>
                    </div>
                    <p className="text-[12px] text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                      {p.description}
                    </p>
                  </button>
                ))}
              </div>
            </section>

            {/* MarkItDown HTML -> Clean Markdown Converter */}
            <section className="glass-surface rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                    HTML / Text → Clean Markdown
                  </h2>
                  <p className="text-[12px] text-slate-500 dark:text-slate-400">
                    Strips scripts, styles, and layout noise to save tokens before sending docs into BG AI.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={mdBusy || !mdSource.trim()}
                  onClick={() => void runMarkItDown()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-btn-primary text-[12.5px] font-medium cursor-pointer disabled:opacity-45"
                >
                  {mdBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>Convert</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <textarea
                  rows={6}
                  value={mdSource}
                  onChange={(e) => setMdSource(e.target.value)}
                  placeholder="Paste HTML snippet, documentation markup, or cluttered text..."
                  className="w-full p-3 rounded-xl font-mono text-[12px] glass-surface text-slate-900 dark:text-white outline-none resize-y"
                />
                <textarea
                  rows={6}
                  readOnly
                  value={mdOutput}
                  placeholder="Clean Markdown output appears here..."
                  className="w-full p-3 rounded-xl font-mono text-[12px] glass-surface text-slate-900 dark:text-white outline-none resize-y"
                />
              </div>

              {mdOutput && (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(mdOutput);
                      setCopiedMd(true);
                      setTimeout(() => setCopiedMd(false), 1500);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg glass-surface glass-surface-interactive text-[12px] cursor-pointer"
                  >
                    {copiedMd ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedMd ? 'Copied' : 'Copy Markdown'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendToChat(`Analyze and summarize this cleaned Markdown document:\n\n${mdOutput}`)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg glass-btn-primary text-[12px] font-medium cursor-pointer"
                  >
                    <Send className="w-3 h-3" />
                    <span>Analyze in Chat</span>
                  </button>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
