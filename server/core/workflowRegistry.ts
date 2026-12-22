export type WorkflowRisk = 'low' | 'medium' | 'high';
export interface WorkflowTemplate {
  id: string;
  name: string;
  category: 'research' | 'developer' | 'productivity' | 'security' | 'operations';
  description: string;
  steps: string[];
  risk: WorkflowRisk;
  requiresApproval: boolean;
  executable: false;
}
const templates: WorkflowTemplate[] = [
  ['research-brief','Research Brief','research','Collect public sources, compare evidence, and prepare a cited brief',['clarify question','search public sources','compare evidence','draft cited brief'],'low',false],
  ['competitor-scan','Competitor Scan','research','Compare publicly available competitor information',['define comparison','collect public pages','summarize differences'],'low',false],
  ['repo-review','Repository Review','developer','Review a repository and produce a risk-oriented report',['inspect repository','map architecture','identify risks','write review'],'medium',true],
  ['bug-triage','Bug Triage','developer','Organize bug reports and propose reproduction steps',['parse report','classify impact','draft reproduction steps','suggest fix'],'low',false],
  ['test-plan','Test Plan','developer','Create test coverage and acceptance criteria',['inspect requirements','identify cases','prioritize tests','write test plan'],'low',false],
  ['release-checklist','Release Checklist','developer','Prepare a reviewable release checklist',['inspect changes','check tests','check docs','prepare checklist'],'medium',true],
  ['weekly-review','Weekly Review','productivity','Summarize goals, progress, and next actions',['collect approved notes','summarize progress','draft next actions'],'low',false],
  ['meeting-prep','Meeting Preparation','productivity','Prepare an agenda and briefing from supplied context',['collect context','draft agenda','list decisions needed'],'low',false],
  ['security-posture','Defensive Security Review','security','Review authorized configuration and produce remediation guidance',['confirm authorization','review supplied configuration','prioritize findings','draft remediation'],'high',true],
  ['asset-inventory','Authorized Asset Inventory','security','Organize an explicitly authorized asset inventory',['confirm scope','record supplied assets','identify missing ownership data'],'high',true],
  ['process-map','Process Mapping','operations','Document a process and identify bottlenecks',['collect process details','map steps','identify bottlenecks','propose improvements'],'low',false],
  ['incident-summary','Incident Summary','operations','Create a factual incident timeline and action summary from supplied evidence',['collect evidence','separate facts and unknowns','summarize impact','draft follow-up actions'],'medium',true],
].map(([id,name,category,description,steps,risk,requiresApproval]) => ({
  id, name, category, description, steps, risk, requiresApproval, executable: false as const,
})) as WorkflowTemplate[];
export function listWorkflowTemplates(query = '') {
  const q = query.trim().toLowerCase();
  const items = templates.filter(item => !q || `${item.id} ${item.name} ${item.description} ${item.category}`.toLowerCase().includes(q));
  return { total: items.length, templates: items.map(item => ({ ...item, steps: [...item.steps] })) };
}
export function getWorkflowTemplate(id: string) {
  const item = templates.find(template => template.id === id);
  return item ? { ...item, steps: [...item.steps] } : undefined;
}
