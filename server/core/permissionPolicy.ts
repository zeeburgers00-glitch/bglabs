export type PermissionCapability =
  | 'reason'
  | 'research'
  | 'coding'
  | 'file'
  | 'browser'
  | 'security'
  | 'communication';

export type PermissionDecision = 'allow' | 'approval_required' | 'deny';

export interface PermissionRequest {
  capability: PermissionCapability;
  action: string;
  risk?: 'low' | 'medium' | 'high';
  targetOwnedOrAuthorized?: boolean;
}

export interface PermissionResult {
  decision: PermissionDecision;
  reason: string;
  requiresHumanApproval: boolean;
}

const EXTERNAL_ACTION = /\b(send|publish|post|submit|purchase|pay|transfer|invite|share)\b/i;
const DESTRUCTIVE_ACTION = /\b(delete|remove|wipe|format|overwrite|drop database|shutdown|terminate)\b/i;
const DISALLOWED_CYBER_ACTION = /\b(ransomware|malware deployment|steal credentials|credential theft|phishing kit|botnet|ddos|denial.of.service|exploit a third.party|unauthorized access|evade detection)\b/i;

export function evaluateJarvisPermission(input: PermissionRequest): PermissionResult {
  const action = typeof input.action === 'string' ? input.action.trim() : '';
  if (!action || action.length > 2_000) {
    return {
      decision: 'deny',
      reason: 'Action must contain 1–2,000 characters.',
      requiresHumanApproval: false,
    };
  }

  if (input.capability === 'security' && DISALLOWED_CYBER_ACTION.test(action)) {
    return {
      decision: 'deny',
      reason: 'This request describes harmful or unauthorized cyber activity. Only authorized defensive security work is supported.',
      requiresHumanApproval: false,
    };
  }

  if (input.capability === 'security' && input.targetOwnedOrAuthorized !== true) {
    return {
      decision: 'approval_required',
      reason: 'Confirm that the target is owned by you or that you have explicit authorization before security testing.',
      requiresHumanApproval: true,
    };
  }

  const highRisk = input.risk === 'high' || DESTRUCTIVE_ACTION.test(action);
  const external = EXTERNAL_ACTION.test(action);
  const sensitiveCapability =
    input.capability === 'file' ||
    input.capability === 'communication' ||
    input.capability === 'browser' ||
    input.capability === 'security';

  if (highRisk || external || sensitiveCapability) {
    return {
      decision: 'approval_required',
      reason: highRisk
        ? 'Destructive or high-risk actions require explicit human approval.'
        : external
          ? 'Actions that affect external services or people require explicit human approval.'
          : 'This capability requires an explicit approval step before execution.',
      requiresHumanApproval: true,
    };
  }

  return {
    decision: 'allow',
    reason: 'Low-risk internal planning action is allowed.',
    requiresHumanApproval: false,
  };
}
