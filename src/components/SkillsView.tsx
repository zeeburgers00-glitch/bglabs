import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Play,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type {
  ActivePersona,
  AgentTemplateInfo,
  CustomSkill,
  PaperAccount,
  PaperOrder,
  ToolSpecInfo,
} from '../types.ts';
import { createId } from '../utils/storage.ts';

interface SkillsViewProps {
  activePersona: ActivePersona | null;
  onActivatePersona: (persona: ActivePersona) => void;
  customSkills: CustomSkill[];
  onSaveCustomSkills: (skills: CustomSkill[]) => void;
  paperAccount: PaperAccount;
  onSavePaperAccount: (account: PaperAccount) => void;
}

type SkillsTab = 'agents' | 'custom' | 'tools' | 'paper';

const MAX_POSITION_FRACTION = 0.25;

export function SkillsView({
  activePersona,
  onActivatePersona,
  customSkills,
  onSaveCustomSkills,
  paperAccount,
  onSavePaperAccount,
}: SkillsViewProps) {
  const [tab, setTab] = useState<SkillsTab>('agents');
  const [agents, setAgents] = useState<AgentTemplateInfo[]>([]);
  const [skillTotal, setSkillTotal] = useState(0);
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [skillCategories, setSkillCategories] = useState<Array<{ name: string; count: number }>>([]);
  const [loadingSkills, setLoadingSkills] = useState(false);
  const [tools, setTools] = useState<ToolSpecInfo[]>([]);
  const [agentSearch, setAgentSearch] = useState('');
  const [agentCategory, setAgentCategory] = useState('All');

  // Custom Skill form state
  const [skillName, setSkillName] = useState('');
  const [skillCategory, setSkillCategory] = useState('Productivity');
  const [skillDesc, setSkillDesc] = useState('');
  const [skillInstructions, setSkillInstructions] = useState('');
  const [skillSourceUrl, setSkillSourceUrl] = useState('');
  const [skillLicense, setSkillLicense] = useState('MIT');

  // Verified Tool Runner state
  const [selectedToolId, setSelectedToolId] = useState('text.slugify');
  const [toolInput, setToolInput] = useState('Prism Liquid Glass AI Workspace');
  const [toolOutput, setToolOutput] = useState<{
    result?: Record<string, string | number>;
    verified: boolean;
    durationMs: number;
    error?: string;
  } | null>(null);
  const [runningTool, setRunningTool] = useState(false);

  // Reselling Margin Calculator state
  const [marginInputs, setMarginInputs] = useState({
    salePrice: 49.99,
    cogs: 16,
    feePct: 15,
    shipping: 6.5,
    ads: 4,
    returnsPct: 4,
  });

  // Paper Trading form state
  const [tradeSymbol, setTradeSymbol] = useState('AAPL');
  const [tradeSide, setTradeSide] = useState<'buy' | 'sell'>('buy');
  const [tradeQty, setTradeQty] = useState('5');
  const [tradePrice, setTradePrice] = useState('190');
  const [tradeFeedback, setTradeFeedback] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const tRes = await fetch('/api/jarvis/tools');
        if (tRes.ok) {
          const data = (await tRes.json()) as { tools?: ToolSpecInfo[] };
          if (Array.isArray(data.tools)) setTools(data.tools);
        }
      } catch {
        // ignore transient error
      }
    })();
  }, []);

  const fetchSkills = async (opts: { query: string; category: string; offset: number; append: boolean }) => {
    setLoadingSkills(true);
    try {
      const qs = new URLSearchParams();
      if (opts.query.trim()) qs.set('q', opts.query.trim());
      if (opts.category && opts.category !== 'All') qs.set('category', opts.category);
      qs.set('limit', '48');
      qs.set('offset', String(opts.offset));
      const res = await fetch(`/api/skills?${qs.toString()}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        skills?: AgentTemplateInfo[];
        total?: number;
        catalogTotal?: number;
        categories?: Array<{ name: string; count: number }>;
      };
      const items = Array.isArray(data.skills) ? data.skills : [];
      setAgents((prev) => (opts.append ? [...prev, ...items] : items));
      setSkillTotal(Number(data.total ?? items.length));
      if (typeof data.catalogTotal === 'number') setCatalogTotal(data.catalogTotal);
      if (Array.isArray(data.categories)) setSkillCategories(data.categories);
    } catch {
      // ignore transient error
    } finally {
      setLoadingSkills(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchSkills({
        query: agentSearch,
        category: agentCategory,
        offset: 0,
        append: false,
      });
    }, agentSearch ? 180 : 0);
    return () => clearTimeout(timer);
  }, [agentSearch, agentCategory]);

  const handleAddSkill = () => {
    if (!skillName.trim() || !skillInstructions.trim()) return;
    const item: CustomSkill = {
      id: createId('skill'),
      name: skillName.trim(),
      category: skillCategory,
      description: skillDesc.trim() || 'Custom declarative skill manifest.',
      instructions: skillInstructions.trim(),
      sourceUrl: skillSourceUrl.trim() || undefined,
      sourceLicense: skillLicense.trim() || undefined,
      enabled: false, // imported skills start disabled by default for safety
      createdAt: Date.now(),
    };
    onSaveCustomSkills([item, ...customSkills]);
    setSkillName('');
    setSkillDesc('');
    setSkillInstructions('');
    setSkillSourceUrl('');
  };

  const toggleSkillEnabled = (id: string) => {
    onSaveCustomSkills(
      customSkills.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)),
    );
  };

  const deleteSkill = (id: string) => {
    onSaveCustomSkills(customSkills.filter((s) => s.id !== id || s.enabled));
  };

  const handleRunTool = async () => {
    setRunningTool(true);
    try {
      const res = await fetch('/api/jarvis/tools/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toolId: selectedToolId, inputText: toolInput }),
      });
      const data = (await res.json()) as {
        result?: Record<string, string | number>;
        verified: boolean;
        durationMs: number;
        error?: string;
      };
      setToolOutput(data);
    } catch {
      setToolOutput({ verified: false, durationMs: 0, error: 'Could not reach tool runner.' });
    } finally {
      setRunningTool(false);
    }
  };

  // Margin calculations
  const marginCalc = useMemo(() => {
    const rev = Math.max(0, Number(marginInputs.salePrice) || 0);
    const fees = rev * ((Number(marginInputs.feePct) || 0) / 100);
    const returnReserve = rev * ((Number(marginInputs.returnsPct) || 0) / 100);
    const totalCost =
      (Number(marginInputs.cogs) || 0) +
      fees +
      (Number(marginInputs.shipping) || 0) +
      (Number(marginInputs.ads) || 0) +
      returnReserve;
    const profit = rev - totalCost;
    const marginPct = rev > 0 ? (profit / rev) * 100 : 0;
    const roiPct = marginInputs.cogs > 0 ? (profit / marginInputs.cogs) * 100 : 0;
    return { fees, returnReserve, totalCost, profit, marginPct, roiPct };
  }, [marginInputs]);

  // Paper Trading execution (25% concentration limit + emergency stop)
  const submitPaperOrder = () => {
    const symbol = tradeSymbol.trim().toUpperCase().replace(/[^A-Z0-9.-]/g, '').slice(0, 10);
    const qty = Number(tradeQty);
    const price = Number(tradePrice);

    if (!symbol || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price) || price <= 0) {
      setTradeFeedback('Enter a valid symbol, quantity, and simulated price.');
      return;
    }

    const reject = (reason: string) => {
      const order: PaperOrder = {
        id: createId('ord'),
        symbol,
        side: tradeSide,
        quantity: qty,
        price,
        status: 'rejected',
        reason,
        createdAt: Date.now(),
      };
      onSavePaperAccount({
        ...paperAccount,
        orders: [order, ...paperAccount.orders].slice(0, 40),
      });
      setTradeFeedback(`Rejected: ${reason}`);
    };

    if (paperAccount.emergencyStop) {
      reject('Emergency stop is enabled for this paper account.');
      return;
    }

    const positionValueSum = paperAccount.positions.reduce(
      (sum, p) => sum + p.quantity * (p.symbol === symbol ? price : p.avgCost),
      0,
    );
    const equity = paperAccount.cash + positionValueSum;
    const notional = qty * price;
    const existing = paperAccount.positions.find((p) => p.symbol === symbol);

    if (tradeSide === 'buy') {
      if (notional > paperAccount.cash) {
        reject('Insufficient simulated cash balance.');
        return;
      }
      const nextPosVal = (existing?.quantity ?? 0) * price + notional;
      if (equity > 0 && nextPosVal / equity > MAX_POSITION_FRACTION) {
        reject(
          `Exceeds 25% per-symbol risk limit ($${(equity * MAX_POSITION_FRACTION).toFixed(2)} max).`,
        );
        return;
      }

      const nextQty = (existing?.quantity ?? 0) + qty;
      const nextAvg = existing
        ? (existing.quantity * existing.avgCost + notional) / nextQty
        : price;
      const nextPositions = existing
        ? paperAccount.positions.map((p) =>
            p.symbol === symbol ? { ...p, quantity: nextQty, avgCost: nextAvg } : p,
          )
        : [...paperAccount.positions, { symbol, quantity: qty, avgCost: price }];

      const order: PaperOrder = {
        id: createId('ord'),
        symbol,
        side: 'buy',
        quantity: qty,
        price,
        status: 'filled',
        reason: 'Simulated paper fill',
        createdAt: Date.now(),
      };

      onSavePaperAccount({
        ...paperAccount,
        cash: Number((paperAccount.cash - notional).toFixed(2)),
        positions: nextPositions,
        orders: [order, ...paperAccount.orders].slice(0, 40),
      });
      setTradeFeedback(`Paper bought ${qty} ${symbol} @ $${price.toFixed(2)}.`);
    } else {
      if (!existing || existing.quantity < qty) {
        reject('Not enough simulated shares held to sell.');
        return;
      }
      const realized = (price - existing.avgCost) * qty;
      const remainingQty = Number((existing.quantity - qty).toFixed(6));
      const nextPositions =
        remainingQty <= 0
          ? paperAccount.positions.filter((p) => p.symbol !== symbol)
          : paperAccount.positions.map((p) =>
              p.symbol === symbol ? { ...p, quantity: remainingQty } : p,
            );

      const order: PaperOrder = {
        id: createId('ord'),
        symbol,
        side: 'sell',
        quantity: qty,
        price,
        status: 'filled',
        reason: `Simulated fill (PnL ${realized >= 0 ? '+' : ''}$${realized.toFixed(2)})`,
        createdAt: Date.now(),
      };

      onSavePaperAccount({
        ...paperAccount,
        cash: Number((paperAccount.cash + notional).toFixed(2)),
        realizedPnl: Number((paperAccount.realizedPnl + realized).toFixed(2)),
        positions: nextPositions,
        orders: [order, ...paperAccount.orders].slice(0, 40),
      });
      setTradeFeedback(`Paper sold ${qty} ${symbol} @ $${price.toFixed(2)}.`);
    }
  };

  const resetPaperAccount = () => {
    onSavePaperAccount({
      cash: 10000,
      realizedPnl: 0,
      emergencyStop: false,
      positions: [],
      orders: [],
    });
    setTradeFeedback('Paper account reset to $10,000.00 simulated cash.');
  };

  return (
    <div className="h-full overflow-y-auto prism-scroll px-4 sm:px-8 py-6 animate-view-fade">
      <div className="max-w-5xl mx-auto space-y-6 pb-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-[26px] font-semibold tracking-tight text-slate-900 dark:text-white leading-tight">
              Agents & Skills
            </h1>
            <p className="mt-1.5 text-[14px] text-slate-600 dark:text-slate-400">
              Specialist agent personas, custom skills, verified text tools, and simulators. In
              Agent mode, chat autonomously calls workspace tools, media search, design themes, and
              connector checks.
            </p>
          </div>
        </div>

        {/* Segmented Tabs */}
        <div className="flex items-center gap-1 p-1 rounded-xl glass-surface overflow-x-auto w-fit max-w-full">
          {(
            [
              { id: 'agents', label: `Skills (${catalogTotal || agents.length})` },
              { id: 'custom', label: `Custom Skills (${customSkills.length})` },
              { id: 'tools', label: 'Tools & Margin' },
              { id: 'paper', label: 'Paper Trading' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-1.5 rounded-lg text-[12.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === item.id
                  ? 'glass-active text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Full Unified Specialist Skills Library */}
        {tab === 'agents' && (
          <div className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-1 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setAgentCategory('All')}
                  className={`px-2.5 py-1 rounded-lg text-[12px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    agentCategory === 'All'
                      ? 'glass-active text-slate-900 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  All{catalogTotal > 0 ? ` (${catalogTotal})` : ''}
                </button>
                {skillCategories.map((cat) => (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => setAgentCategory(cat.name)}
                    className={`px-2.5 py-1 rounded-lg text-[12px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      agentCategory === cat.name
                        ? 'glass-active text-slate-900 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {cat.name} <span className="font-mono text-[11px] opacity-70 tabular-nums">{cat.count}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="text-[12px] font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {agents.length}/{skillTotal}
                </span>
                <div className="relative w-full md:w-64">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={agentSearch}
                    onChange={(e) => setAgentSearch(e.target.value)}
                    placeholder="Search all skills..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
                  />
                </div>
              </div>
            </div>

            {agents.length === 0 && !loadingSkills ? (
              <div className="glass-surface rounded-2xl p-8 text-center text-[13.5px] text-slate-500 dark:text-slate-400">
                No skills match that search and category filter.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {agents.map((agent) => {
                    const isActive = activePersona?.id === agent.id;
                    return (
                      <article
                        key={agent.id}
                        className={`glass-surface rounded-2xl p-4 flex flex-col justify-between gap-3 ${
                          isActive ? 'ring-1 ring-slate-900/30 dark:ring-white/35' : ''
                        }`}
                      >
                        <div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {agent.category} · {agent.routerTask} router
                          </div>
                          <h3 className="mt-1 text-[14.5px] font-semibold text-slate-900 dark:text-white">
                            {agent.name}
                          </h3>
                          <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-600 dark:text-slate-300">
                            {agent.description}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            onActivatePersona({
                              id: agent.id,
                              name: agent.name,
                              systemPrompt: agent.systemPrompt,
                              routerTask: agent.routerTask,
                            })
                          }
                          className={`w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[12.5px] font-medium cursor-pointer transition-colors ${
                            isActive
                              ? 'glass-btn-primary'
                              : 'glass-surface glass-surface-interactive text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          {isActive ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Active in Chat</span>
                            </>
                          ) : (
                            <>
                              <span>Activate in Chat</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      </article>
                    );
                  })}
                </div>

                {agents.length < skillTotal && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      disabled={loadingSkills}
                      onClick={() =>
                        void fetchSkills({
                          query: agentSearch,
                          category: agentCategory,
                          offset: agents.length,
                          append: true,
                        })
                      }
                      className="px-4 py-2 rounded-xl text-[12.5px] font-medium glass-surface glass-surface-interactive text-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      {loadingSkills
                        ? 'Loading...'
                        : `Show ${Math.min(48, skillTotal - agents.length)} more (${skillTotal - agents.length} remaining)`}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Tab 2: Declarative Custom Skill Registry */}
        {tab === 'custom' && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            <section className="lg:col-span-2 glass-surface rounded-2xl p-5 space-y-3">
              <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                Register Custom Skill
              </h2>
              <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
                New manifests start disabled for safety. Enable a skill to use its instructions as
                an active chat persona.
              </p>

              <div className="space-y-2.5">
                <input
                  type="text"
                  value={skillName}
                  onChange={(e) => setSkillName(e.target.value)}
                  placeholder="Skill name (e.g. Research Brief)"
                  className="w-full px-3 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={skillCategory}
                    onChange={(e) => setSkillCategory(e.target.value)}
                    placeholder="Category"
                    className="w-full px-3 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
                  />
                  <input
                    type="text"
                    value={skillLicense}
                    onChange={(e) => setSkillLicense(e.target.value)}
                    placeholder="License (e.g. MIT)"
                    className="w-full px-3 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
                  />
                </div>
                <input
                  type="text"
                  value={skillDesc}
                  onChange={(e) => setSkillDesc(e.target.value)}
                  placeholder="Short description"
                  className="w-full px-3 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
                />
                <input
                  type="url"
                  value={skillSourceUrl}
                  onChange={(e) => setSkillSourceUrl(e.target.value)}
                  placeholder="Optional HTTPS source URL"
                  className="w-full px-3 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
                />
                <textarea
                  rows={4}
                  value={skillInstructions}
                  onChange={(e) => setSkillInstructions(e.target.value)}
                  placeholder="Skill workflow instructions..."
                  className="w-full px-3 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none resize-none"
                />
                <button
                  type="button"
                  onClick={handleAddSkill}
                  disabled={!skillName.trim() || !skillInstructions.trim()}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[13px] font-medium glass-btn-primary cursor-pointer disabled:opacity-40"
                >
                  <Plus className="w-4 h-4" />
                  <span>Register Skill</span>
                </button>
              </div>
            </section>

            <section className="lg:col-span-3 space-y-3">
              {customSkills.length === 0 ? (
                <div className="glass-surface rounded-2xl p-8 text-center text-[13.5px] text-slate-500 dark:text-slate-400">
                  No custom skills registered yet. Add one on the left to build your own reusable
                  agent workflow.
                </div>
              ) : (
                customSkills.map((skill) => (
                  <article key={skill.id} className="glass-surface rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {skill.category} · {skill.sourceLicense || 'Custom'} ·{' '}
                          {skill.enabled ? 'Enabled' : 'Disabled'}
                        </div>
                        <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                          {skill.name}
                        </h3>
                        <p className="text-[12.5px] text-slate-600 dark:text-slate-300 mt-0.5">
                          {skill.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleSkillEnabled(skill.id)}
                          className={`px-2.5 py-1 rounded-lg text-[12px] font-medium cursor-pointer transition-colors ${
                            skill.enabled
                              ? 'glass-active text-slate-900 dark:text-white'
                              : 'glass-surface text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {skill.enabled ? 'Disable' : 'Enable'}
                        </button>
                        {!skill.enabled && (
                          <button
                            type="button"
                            onClick={() => deleteSkill(skill.id)}
                            aria-label={`Delete ${skill.name}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="text-[12px] font-mono text-slate-600 dark:text-slate-300 bg-slate-900/4 dark:bg-white/4 rounded-xl p-2.5 line-clamp-3">
                      {skill.instructions}
                    </div>

                    {skill.enabled && (
                      <button
                        type="button"
                        onClick={() =>
                          onActivatePersona({
                            id: skill.id,
                            name: skill.name,
                            systemPrompt: skill.instructions,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-medium glass-btn-primary cursor-pointer"
                      >
                        <span>Use in Chat</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </article>
                ))
              )}
            </section>
          </div>
        )}

        {/* Tab 3: 7 Verified Pure-Text Tools + Reselling Margin Calculator */}
        {tab === 'tools' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="glass-surface rounded-2xl p-5 space-y-4">
              <div>
                <h2 className="text-[15.5px] font-semibold text-slate-900 dark:text-white">
                  Verified Pure-Text Tool Runner
                </h2>
                <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Static allowlisted handlers with independent output verification.
                </p>
              </div>

              <select
                value={selectedToolId}
                onChange={(e) => setSelectedToolId(e.target.value)}
                className="w-full glass-surface rounded-xl px-3 py-2 text-[13px] font-mono text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                {tools.map((t) => (
                  <option key={t.toolId} value={t.toolId} className="bg-white dark:bg-slate-900">
                    {t.toolId} — {t.description}
                  </option>
                ))}
              </select>

              <textarea
                rows={4}
                value={toolInput}
                onChange={(e) => setToolInput(e.target.value)}
                placeholder="Enter text input to process..."
                className="w-full px-3 py-2.5 rounded-xl text-[13.5px] glass-surface text-slate-900 dark:text-white outline-none resize-none"
              />

              <button
                type="button"
                onClick={handleRunTool}
                disabled={runningTool}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium glass-btn-primary cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{runningTool ? 'Running...' : 'Run Tool'}</span>
              </button>

              {toolOutput && (
                <div className="p-3.5 rounded-xl bg-slate-900/5 dark:bg-white/5 border border-slate-900/8 dark:border-white/8 space-y-1.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {toolOutput.verified ? 'Verified result' : 'Unverified / Error'}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {toolOutput.durationMs}ms
                    </span>
                  </div>
                  <pre className="font-mono text-[12.5px] text-slate-800 dark:text-slate-100 whitespace-pre-wrap break-words">
                    {toolOutput.error || JSON.stringify(toolOutput.result, null, 2)}
                  </pre>
                </div>
              )}
            </section>

            {/* Reselling Margin Calculator */}
            <section className="glass-surface rounded-2xl p-5 space-y-4">
              <div>
                <h2 className="text-[15.5px] font-semibold text-slate-900 dark:text-white">
                  Reselling Margin Calculator
                </h2>
                <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Unit economics breakdown for Amazon, Shopify, or eBay reselling.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-[12.5px]">
                {[
                  { key: 'salePrice', label: 'Sale Price ($)' },
                  { key: 'cogs', label: 'Product Cost ($)' },
                  { key: 'feePct', label: 'Marketplace Fee (%)' },
                  { key: 'shipping', label: 'Shipping ($)' },
                  { key: 'ads', label: 'Ad Spend ($)' },
                  { key: 'returnsPct', label: 'Returns Reserve (%)' },
                ].map((field) => (
                  <label key={field.key} className="space-y-1 block">
                    <span className="text-slate-500 dark:text-slate-400">{field.label}</span>
                    <input
                      type="number"
                      step="0.1"
                      value={marginInputs[field.key as keyof typeof marginInputs]}
                      onChange={(e) =>
                        setMarginInputs((prev) => ({
                          ...prev,
                          [field.key]: Number(e.target.value),
                        }))
                      }
                      className="w-full px-3 py-1.5 rounded-xl font-mono tabular-nums glass-surface text-slate-900 dark:text-white outline-none"
                    />
                  </label>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-900/6 dark:border-white/7 grid grid-cols-3 gap-3">
                <div>
                  <div className="text-[11.5px] text-slate-500 dark:text-slate-400">Net Profit</div>
                  <div
                    className={`mt-0.5 text-[18px] font-semibold font-mono tabular-nums ${
                      marginCalc.profit >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    ${marginCalc.profit.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-[11.5px] text-slate-500 dark:text-slate-400">Margin</div>
                  <div className="mt-0.5 text-[18px] font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                    {marginCalc.marginPct.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="text-[11.5px] text-slate-500 dark:text-slate-400">ROI</div>
                  <div className="mt-0.5 text-[18px] font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                    {marginCalc.roiPct.toFixed(1)}%
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* Tab 4: Paper Trading Ledger (strictly simulated paper-only) */}
        {tab === 'paper' && (
          <div className="space-y-4">
            <div className="glass-surface rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center flex-wrap gap-6 font-mono tabular-nums">
                <div>
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                    Simulated Cash
                  </div>
                  <div className="text-[20px] font-semibold text-slate-900 dark:text-white">
                    ${paperAccount.cash.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                    Realized PnL
                  </div>
                  <div
                    className={`text-[20px] font-semibold ${
                      paperAccount.realizedPnl >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {paperAccount.realizedPnl >= 0 ? '+' : ''}${paperAccount.realizedPnl.toFixed(2)}
                  </div>
                </div>
                <div className="text-[12px] font-sans text-slate-500 dark:text-slate-400">
                  Paper mode only · 25% max per symbol
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onSavePaperAccount({
                      ...paperAccount,
                      emergencyStop: !paperAccount.emergencyStop,
                    })
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12.5px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                    paperAccount.emergencyStop
                      ? 'bg-rose-500/20 text-rose-600 dark:text-rose-300 border border-rose-500/35'
                      : 'glass-surface glass-surface-interactive text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>{paperAccount.emergencyStop ? 'Emergency Stop ON' : 'Emergency Stop'}</span>
                </button>
                <button
                  type="button"
                  onClick={resetPaperAccount}
                  className="px-3 py-2 rounded-xl text-[12.5px] font-medium glass-surface glass-surface-interactive text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap"
                >
                  Reset
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
              <section className="lg:col-span-2 glass-surface rounded-2xl p-5 space-y-3">
                <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                  Simulated Order
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={tradeSymbol}
                    onChange={(e) => setTradeSymbol(e.target.value)}
                    placeholder="Symbol"
                    className="px-3 py-2 rounded-xl font-mono text-[13px] glass-surface text-slate-900 dark:text-white outline-none uppercase"
                  />
                  <select
                    value={tradeSide}
                    onChange={(e) => setTradeSide(e.target.value as 'buy' | 'sell')}
                    className="px-3 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white outline-none cursor-pointer"
                  >
                    <option value="buy" className="bg-white dark:bg-slate-900">Buy</option>
                    <option value="sell" className="bg-white dark:bg-slate-900">Sell</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min="0.01"
                    step="1"
                    value={tradeQty}
                    onChange={(e) => setTradeQty(e.target.value)}
                    placeholder="Qty"
                    className="px-3 py-2 rounded-xl font-mono tabular-nums text-[13px] glass-surface text-slate-900 dark:text-white outline-none"
                  />
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={tradePrice}
                    onChange={(e) => setTradePrice(e.target.value)}
                    placeholder="Price ($)"
                    className="px-3 py-2 rounded-xl font-mono tabular-nums text-[13px] glass-surface text-slate-900 dark:text-white outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={submitPaperOrder}
                  className="w-full py-2 rounded-xl text-[13px] font-medium glass-btn-primary cursor-pointer"
                >
                  Submit Paper Order
                </button>
                {tradeFeedback && (
                  <p className="text-[12.5px] text-slate-600 dark:text-slate-300">{tradeFeedback}</p>
                )}
              </section>

              <section className="lg:col-span-3 glass-surface rounded-2xl p-5 space-y-4">
                <div>
                  <h2 className="text-[14.5px] font-semibold text-slate-900 dark:text-white">
                    Positions & Order Journal
                  </h2>
                  {paperAccount.positions.length === 0 ? (
                    <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-1.5">
                      No open paper positions yet.
                    </p>
                  ) : (
                    <div className="mt-2 space-y-1.5">
                      {paperAccount.positions.map((pos) => (
                        <div
                          key={pos.symbol}
                          className="flex items-center justify-between text-[13px] font-mono tabular-nums py-1 border-b border-slate-900/6 dark:border-white/6 last:border-b-0"
                        >
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {pos.symbol}
                          </span>
                          <span className="text-slate-600 dark:text-slate-300">
                            {pos.quantity} sh @ ${pos.avgCost.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {paperAccount.orders.length > 0 && (
                  <div className="pt-3 border-t border-slate-900/6 dark:border-white/7 space-y-1.5 max-h-48 overflow-y-auto prism-scroll">
                    {paperAccount.orders.map((ord) => (
                      <div
                        key={ord.id}
                        className="flex items-center justify-between gap-2 text-[12px] font-mono tabular-nums"
                      >
                        <span className="text-slate-700 dark:text-slate-200">
                          {ord.side.toUpperCase()} {ord.quantity} {ord.symbol} @ ${ord.price.toFixed(2)}
                        </span>
                        <span
                          className={`truncate ${
                            ord.status === 'filled'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {ord.status} · {ord.reason}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
