export type JarvisTaskStatus = 'planned' | 'awaiting_approval' | 'rejected';

export type JarvisRisk = 'low' | 'medium' | 'high';

export interface JarvisPlanStep {
  id: string;
  title: string;
  description: string;
  capability: 'reason' | 'research' | 'coding' | 'file' | 'browser' | 'security' | 'communication';
  risk: JarvisRisk;
  requiresApproval: boolean;
}

export interface JarvisTaskPlan {
  id: string;
  goal: string;
  status: JarvisTaskStatus;
  steps: JarvisPlanStep[];
  createdAt: string;
  policy: {
    maxSteps: number;
    externalActionsRequireApproval: true;
    destructiveActionsRequireApproval: true;
  };
}

const MAX_GOAL_LENGTH = 2_000;
const MAX_STEPS = 8;

function classifyCapability(goal: string): JarvisPlanStep['capability'] {
  const value = goal.toLowerCase();
  if (/hack|penetrat|vulnerab|security|scan|audit/.test(value)) return 'security';
  if (/code|repo|debug|build|program|website|app/.test(value)) return 'coding';
  if (/file|folder|delete|move|rename|download|upload/.test(value)) return 'file';
  if (/browser|website|open url|webpage/.test(value)) return 'browser';
  if (/email|message|post|publish|send|social/.test(value)) return 'communication';
  if (/research|search|find|investigate|compare|news/.test(value)) return 'research';
  return 'reason';
}

function classifyRisk(goal: string, capability: JarvisPlanStep['capability']): JarvisRisk {
  const value = goal.toLowerCase();
  if (/delete|wipe|format|overwrite|shutdown|purchase|pay|transfer|send|publish|exploit|attack|brute.?force|credential|password/.test(value)) {
    return 'high';
  }
  if (capability === 'security' || capability === 'file' || capability === 'browser' || capability === 'communication') {
    return 'medium';
  }
  return 'low';
}

function buildStep(goal: string, index: number, capability: JarvisPlanStep['capability']): JarvisPlanStep {
  const templates: Record<JarvisPlanStep['capability'], string[]> = {
    reason: ['Clarify the objective and constraints', 'Analyze the request and prepare a response'],
    research: ['Identify reliable sources and search terms', 'Collect evidence and cross-check important claims', 'Summarize findings with source references'],
    coding: ['Inspect the project and identify affected files', 'Prepare a minimal, reviewable implementation', 'Run relevant tests and report results'],
    file: ['Inspect the requested paths and proposed changes', 'Prepare a preview and validate permissions', 'Apply only approved file operations'],
    browser: ['Validate the destination and access scope', 'Inspect the requested public information', 'Summarize results and cite sources'],
    security: ['Confirm ownership and authorized testing scope', 'Perform non-destructive security assessment', 'Prioritize findings and recommend remediation'],
    communication: ['Prepare the requested content or action', 'Show a preview and validate destination', 'Wait for explicit approval before sending or publishing'],
  };
  const titles = templates[capability];
  const title = titles[Math.min(index, titles.length - 1)];
  const risk = classifyRisk(goal, capability);
  return {
    id: `step-${index + 1}`,
    title,
    description: index === 0 ? `Work toward: ${goal.slice(0, 500)}` : title,
    capability,
    risk,
    requiresApproval: risk === 'high' || capability === 'communication' || capability === 'file',
  };
}

export function createJarvisPlan(rawGoal: unknown): JarvisTaskPlan {
  if (typeof rawGoal !== 'string') {
    throw new Error('goal must be a string.');
  }
  const goal = rawGoal.trim();
  if (!goal) throw new Error('goal is required.');
  if (goal.length > MAX_GOAL_LENGTH) {
    throw new Error(`goal must be ${MAX_GOAL_LENGTH} characters or fewer.`);
  }

  const capability = classifyCapability(goal);
  const templates: Record<JarvisPlanStep['capability'], number> = {
    reason: 2, research: 3, coding: 3, file: 3, browser: 3, security: 3, communication: 3,
  };
  const count = Math.min(MAX_STEPS, templates[capability]);
  const steps = Array.from({ length: count }, (_, index) => buildStep(goal, index, capability));
  const requiresApproval = steps.some((step) => step.requiresApproval);

  return {
    id: `jarvis-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    goal,
    status: requiresApproval ? 'awaiting_approval' : 'planned',
    steps,
    createdAt: new Date().toISOString(),
    policy: {
      maxSteps: MAX_STEPS,
      externalActionsRequireApproval: true,
      destructiveActionsRequireApproval: true,
    },
  };
}
