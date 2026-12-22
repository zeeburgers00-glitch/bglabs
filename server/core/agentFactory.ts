export type AgentRisk = 'low' | 'medium' | 'high';
export interface AgentManifest {
  id: string;
  name: string;
  category: string;
  description: string;
  capabilities: string[];
  allowedTools: string[];
  risk: AgentRisk;
  maxSteps: number;
  enabled: boolean;
  source: 'built-in-template';
}
const CATEGORIES = [
  ['research','Research','web research, source comparison, and evidence summaries'],
  ['coding','Software Engineering','code explanation, implementation planning, and debugging'],
  ['data','Data Analysis','data cleaning, analysis, and reporting'],
  ['writing','Writing','drafting, editing, and content development'],
  ['planning','Planning','task breakdown, prioritization, and project planning'],
  ['productivity','Productivity','personal workflows and routine organization'],
  ['support','Customer Support','support triage and response drafting'],
  ['media','Media','media planning and creative production assistance'],
  ['security','Defensive Security','authorized security reviews and remediation guidance'],
  ['education','Education','learning plans, explanations, and tutoring'],
  ['finance','Business Finance','budget analysis and financial reporting support'],
  ['legal','Legal Operations','document organization and legal information summaries'],
  ['marketing','Marketing','campaign research and content planning'],
  ['sales','Sales','prospecting research and sales enablement'],
  ['hr','People Operations','HR process documentation and onboarding support'],
  ['design','Design','design critique and product design planning'],
  ['qa','Quality Assurance','test planning, bug triage, and QA reports'],
  ['devops','DevOps','deployment planning and infrastructure diagnostics'],
  ['database','Database','schema design and query assistance'],
  ['cloud','Cloud Operations','cloud architecture and cost analysis'],
  ['mobile','Mobile Development','mobile app planning and debugging'],
  ['api','API Engineering','API design, documentation, and testing'],
  ['automation','Automation','workflow design and process automation'],
  ['knowledge','Knowledge Management','knowledge organization and retrieval'],
  ['accessibility','Accessibility','accessibility reviews and remediation'],
  ['localization','Localization','translation workflow and localization QA'],
  ['science','Science','literature review and research synthesis'],
  ['healthcare-admin','Healthcare Administration','administrative documentation and information organization'],
  ['operations','Operations','process mapping and operational analysis'],
  ['management','Management','decision support and status reporting'],
] as const;
const SPECIALTIES = [
  'generalist','analyst','planner','reviewer','researcher','strategist','writer','editor','auditor','coach',
  'coordinator',' troubleshooter','documenter','architect','tester','optimizer','summarizer','investigator',
  'advisor','facilitator','validator','reporter','curator','designer','mentor','monitor','organizer','trainer',
  ' evaluator','assistant'
];
function titleCase(value: string): string {
  return value.split(/[-_ ]+/).filter(Boolean).map(part => part[0].toUpperCase()+part.slice(1)).join(' ');
}
function makeProfile(category: typeof CATEGORIES[number], index: number): AgentManifest {
  const [key, label, description] = category;
  const specialty = SPECIALTIES[index];
  return {
    id: `${key}-${String(index + 1).padStart(2,'0')}`,
    name: `${titleCase(specialty)} ${label} Agent`,
    category: key,
    description: `A reusable ${specialty} profile for ${description}. Uses the shared JARVIS runtime; no dedicated process is started until selected.`,
    capabilities: [key, specialty],
    allowedTools: [],
    risk: key === 'security' || key === 'finance' || key === 'legal' || key === 'healthcare-admin' ? 'high' : 'low',
    maxSteps: 8,
    enabled: true,
    source: 'built-in-template',
  };
}
const BUILT_INS: AgentManifest[] = CATEGORIES.flatMap(category =>
  SPECIALTIES.map((_, index) => makeProfile(category, index)),
);
export function listAgentProfiles(options: { query?: string; category?: string; limit?: number; offset?: number } = {}) {
  const query = (options.query ?? '').trim().toLowerCase();
  const category = (options.category ?? '').trim().toLowerCase();
  const limit = Math.max(1, Math.min(200, Math.floor(options.limit ?? 50)));
  const offset = Math.max(0, Math.floor(options.offset ?? 0));
  const filtered = BUILT_INS.filter(agent =>
    (!category || agent.category === category) &&
    (!query || `${agent.name} ${agent.description} ${agent.capabilities.join(' ')}`.toLowerCase().includes(query))
  );
  return { total: filtered.length, catalogTotal: BUILT_INS.length, agents: filtered.slice(offset, offset + limit) };
}
export function getAgentProfile(id: string): AgentManifest | undefined {
  const found = BUILT_INS.find(agent => agent.id === id);
  return found ? { ...found, capabilities: [...found.capabilities], allowedTools: [...found.allowedTools] } : undefined;
}
export function validateAgentManifest(value: unknown): AgentManifest {
  if (!value || typeof value !== 'object') throw new Error('Agent manifest must be an object.');
  const raw = value as Partial<AgentManifest>;
  if (typeof raw.id !== 'string' || !/^[a-z0-9][a-z0-9-]{2,63}$/.test(raw.id)) throw new Error('Agent id is invalid.');
  if (typeof raw.name !== 'string' || !raw.name.trim() || raw.name.length > 100) throw new Error('Agent name is invalid.');
  if (!Array.isArray(raw.capabilities) || raw.capabilities.length > 20 || raw.capabilities.some(x => typeof x !== 'string')) throw new Error('Agent capabilities are invalid.');
  if (!Array.isArray(raw.allowedTools) || raw.allowedTools.length > 20 || raw.allowedTools.some(x => typeof x !== 'string')) throw new Error('Agent tools are invalid.');
  if (!Number.isInteger(raw.maxSteps) || (raw.maxSteps ?? 0) < 1 || (raw.maxSteps ?? 0) > 20) throw new Error('Agent maxSteps must be between 1 and 20.');
  if (raw.risk !== 'low' && raw.risk !== 'medium' && raw.risk !== 'high') throw new Error('Agent risk is invalid.');
  return { ...raw, enabled: raw.enabled !== false, source: 'built-in-template' } as AgentManifest;
}
