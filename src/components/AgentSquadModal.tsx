import { useCallback, useEffect, useState } from 'react';
import { Bot, Check, ExternalLink, Loader2, Search, Sparkles, X } from 'lucide-react';
import type { ActivePersona } from '../types.ts';

interface SkillApiItem {
  id: string;
  name: string;
  category: string;
  description: string;
  routerTask: ActivePersona['routerTask'];
  systemPrompt: string;
  sourceUrl?: string;
  sourceStars?: number;
  sourceLanguage?: string;
}

interface SkillCategoryCount {
  name: string;
  count: number;
}

interface AgentSquadModalProps {
  open: boolean;
  onClose: () => void;
  activePersonaId?: string | null;
  onSelectPersona: (persona: ActivePersona) => void;
}

export function AgentSquadModal({
  open,
  onClose,
  activePersonaId,
  onSelectPersona,
}: AgentSquadModalProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(false);
  const [skills, setSkills] = useState<SkillApiItem[]>([]);
  const [totalMatched, setTotalMatched] = useState(0);
  const [catalogTotal, setCatalogTotal] = useState(691);
  const [categories, setCategories] = useState<SkillCategoryCount[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [discovering, setDiscovering] = useState(false);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);
  const [discoveryPage, setDiscoveryPage] = useState(0);
  const [discoveryHasMore, setDiscoveryHasMore] = useState(false);
  const [discoveredTotal, setDiscoveredTotal] = useState(0);

  const fetchList = useCallback(async (q: string, cat: string) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (cat && cat !== 'All') params.set('category', cat);
      params.set('limit', '96');
      params.set('offset', '0');

      const res = await fetch(`/api/skills?${params.toString()}`);
      if (!res.ok) throw new Error('Could not load specialist catalog.');
      const data = (await res.json()) as {
        skills?: SkillApiItem[];
        total?: number;
        catalogTotal?: number;
        categories?: SkillCategoryCount[];
      };
      setSkills(Array.isArray(data.skills) ? data.skills : []);
      setTotalMatched(typeof data.total === 'number' ? data.total : 0);
      if (typeof data.catalogTotal === 'number') setCatalogTotal(data.catalogTotal);
      if (Array.isArray(data.categories)) setCategories(data.categories);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed loading specialists.');
    } finally {
      setLoading(false);
    }
  }, []);

  const discoverRepos = useCallback(async (page: number) => {
    const q = query.trim();
    if (q.length < 2) {
      setDiscoveryError('Type at least two characters to discover GitHub-based specialists.');
      return;
    }
    setDiscovering(true);
    setDiscoveryError(null);
    try {
      const params = new URLSearchParams({ q, page: String(page) });
      const response = await fetch(`/api/skills/discover?${params.toString()}`);
      const data = (await response.json()) as {
        skills?: SkillApiItem[];
        totalMatched?: number;
        page?: number;
        hasMore?: boolean;
        error?: string;
      };
      if (!response.ok) throw new Error(data.error || 'GitHub repository discovery failed.');
      const found = Array.isArray(data.skills) ? data.skills : [];
      setSkills((previous) => {
        const existing = new Set(previous.map((skill) => skill.id));
        return [...previous, ...found.filter((skill) => !existing.has(skill.id))];
      });
      setDiscoveryPage(data.page ?? page);
      setDiscoveryHasMore(Boolean(data.hasMore));
      setDiscoveredTotal(data.totalMatched ?? 0);
      setTotalMatched((previous) => previous + found.length);
    } catch (err) {
      setDiscoveryError(err instanceof Error ? err.message : 'GitHub repository discovery failed.');
    } finally {
      setDiscovering(false);
    }
  }, [query]);

  useEffect(() => {
    if (!open) return;
    setDiscoveryPage(0);
    setDiscoveryHasMore(false);
    setDiscoveredTotal(0);
    setDiscoveryError(null);
    const timer = setTimeout(() => {
      void fetchList(query, category);
    }, query ? 180 : 0);
    return () => clearTimeout(timer);
  }, [open, query, category, fetchList]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const selectSkill = (skill: SkillApiItem) => {
    onSelectPersona({
      id: skill.id,
      name: skill.name,
      routerTask: skill.routerTask,
      systemPrompt: skill.systemPrompt,
    });
    onClose();
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Specialist Agent Roster"
        className="glass-panel w-full max-w-4xl max-h-[88dvh] rounded-3xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 pt-5 pb-3.5 border-b border-slate-900/8 dark:border-white/10 flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl glass-active flex items-center justify-center text-sky-500 shrink-0">
                <Bot className="w-4 h-4" />
              </span>
              <h2 className="text-[18px] font-semibold tracking-tight text-slate-900 dark:text-white truncate">
                {catalogTotal} Specialist Agents &amp; Skills
              </h2>
            </div>
            <p className="text-[12.5px] text-slate-600 dark:text-slate-400">
              Super Agent automatically activates matching specialists — or pick one below. Discover up to 1,000 lightweight configurations per GitHub search, 100 at a time; repository code is not downloaded or run.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close specialists"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/6 dark:hover:bg-white/8 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Category Chips */}
        <div className="px-5 py-3 space-y-2.5 border-b border-slate-900/6 dark:border-white/7 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search all ${catalogTotal} specialists (e.g. YouTube, Gmail, WhatsApp, Groq, eBay, Security, Trading)...`}
              className="w-full pl-10 pr-4 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-sky-500/30"
              autoFocus
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void discoverRepos(1)}
              disabled={discovering || loading || discoveryPage > 0 || query.trim().length < 2}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11.5px] font-medium glass-surface glass-surface-interactive text-slate-700 dark:text-slate-200 disabled:opacity-45 cursor-pointer"
            >
              {discovering ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              <span>{discovering ? 'Discovering...' : 'Discover skills from GitHub'}</span>
            </button>
            {discoveryPage > 0 && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {discoveredTotal.toLocaleString()} matching repos · page {discoveryPage}
              </span>
            )}
            {discoveryHasMore && (
              <button
                type="button"
                onClick={() => void discoverRepos(discoveryPage + 1)}
                disabled={discovering}
                className="px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium text-sky-700 dark:text-sky-300 hover:bg-sky-500/10 disabled:opacity-45 cursor-pointer"
              >
                Load next 100
              </button>
            )}
          </div>
          {discoveryError && (
            <p role="alert" className="text-[11.5px] text-rose-600 dark:text-rose-400">
              {discoveryError}
            </p>
          )}

          <div className="flex items-center gap-1.5 overflow-x-auto prism-scroll pb-0.5">
            <button
              type="button"
              onClick={() => setCategory('All')}
              className={`px-2.5 py-1 rounded-lg text-[11.5px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                category === 'All'
                  ? 'glass-active text-slate-900 dark:text-white'
                  : 'glass-surface text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All ({catalogTotal})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.name}
                type="button"
                onClick={() => setCategory(cat.name)}
                className={`px-2.5 py-1 rounded-lg text-[11.5px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  category === cat.name
                    ? 'glass-active text-slate-900 dark:text-white'
                    : 'glass-surface text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {cat.name} ({cat.count})
              </button>
            ))}
          </div>
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto prism-scroll p-5">
          {error ? (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-[13px] text-rose-600 dark:text-rose-400">
              {error}
            </div>
          ) : loading && skills.length === 0 ? (
            <div className="h-44 flex items-center justify-center gap-2 text-[13px] text-slate-500 dark:text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading specialists...</span>
            </div>
          ) : skills.length === 0 ? (
            <div className="h-44 flex flex-col items-center justify-center text-center text-[13px] text-slate-500 dark:text-slate-400">
              <Sparkles className="w-5 h-5 mb-2 opacity-60" />
              <span>No specialists matched “{query}”.</span>
            </div>
          ) : (
            <>
              <div className="mb-3 flex items-center justify-between text-[11.5px] font-mono text-slate-500 dark:text-slate-400">
                <span>
                  Showing {skills.length} of {totalMatched} matching specialists
                </span>
                <span>Auto-routing active</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {skills.map((skill) => {
                  const selected = activePersonaId === skill.id;
                  return (
                    <div
                      key={skill.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => selectSkill(skill)}
                      onKeyDown={(event) => {
                        if (
                          event.target === event.currentTarget &&
                          (event.key === 'Enter' || event.key === ' ')
                        ) {
                          event.preventDefault();
                          selectSkill(skill);
                        }
                      }}
                      className={`text-left p-3.5 rounded-2xl transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                        selected
                          ? 'glass-active ring-1 ring-emerald-400/50'
                          : 'glass-surface glass-surface-interactive'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[13px] font-semibold text-slate-900 dark:text-white leading-snug">
                            {skill.name}
                          </span>
                          {selected && (
                            <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          )}
                        </div>
                        <div className="text-[10.5px] font-mono text-sky-600 dark:text-sky-400">
                          {skill.category}
                        </div>
                        {skill.sourceUrl && (
                          <a
                            href={skill.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(event) => event.stopPropagation()}
                            className="inline-flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400 hover:text-sky-500"
                          >
                            <ExternalLink className="w-3 h-3" />
                            GitHub source{typeof skill.sourceStars === 'number' ? ` · ★ ${skill.sourceStars.toLocaleString()}` : ''}
                          </a>
                        )}
                        <p className="text-[11.5px] text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                          {skill.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
