import type { DevinSession, DevinSessionDetails, TriageOutput, FixOutput } from "./types";

const DEVIN_API_BASE = "https://api.devin.ai/v1";

function getHeaders(): HeadersInit {
  const token = process.env.DEVIN_API_KEY;
  if (!token) {
    throw new Error("DEVIN_API_KEY environment variable is not set");
  }

  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

export async function createSession(
  prompt: string,
  options: {
    title?: string;
    tags?: string[];
    idempotent?: boolean;
  } = {}
): Promise<DevinSession> {
  const response = await fetch(`${DEVIN_API_BASE}/sessions`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({
      prompt,
      title: options.title,
      tags: options.tags,
      idempotent: options.idempotent ?? false,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Devin API error: ${response.status} - ${error}`);
  }

  return response.json();
}

export async function getSessionDetails(sessionId: string): Promise<DevinSessionDetails> {
  const response = await fetch(`${DEVIN_API_BASE}/sessions/${sessionId}`, {
    headers: getHeaders(),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Devin API error: ${response.status} - ${error}`);
  }

  return response.json();
}

export async function sendMessage(sessionId: string, message: string): Promise<void> {
  const response = await fetch(`${DEVIN_API_BASE}/sessions/${sessionId}/message`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({ message }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Devin API error: ${response.status} - ${error}`);
  }
}

// Triage prompt template
export function buildTriagePrompt(
  owner: string,
  repo: string,
  issueNumber: number,
  issueTitle: string,
  issueBody: string | null
): string {
  const structuredOutputSchema = `{
  "summary": "A 2-3 sentence summary of the problem and what needs to be done",
  "confidence": 0.85,
  "confidence_factors": [
    { "factor": "Clear reproduction steps provided", "positive": true },
    { "factor": "Good test coverage in affected area", "positive": true },
    { "factor": "Touches authentication code", "positive": false },
    { "factor": "No existing regression tests", "positive": false }
  ],
  "plan": [
    "Step 1: ...",
    "Step 2: ...",
    "Step 3: ..."
  ],
  "risk_factors": [
    "Risk 1: ...",
    "Risk 2: ..."
  ],
  "risk_level": "medium",
  "questions_for_human": [
    "Question 1: ...",
    "Question 2: ..."
  ],
  "estimated_complexity": "medium",
  "files_likely_affected": [
    "path/to/file1.ts",
    "path/to/file2.ts"
  ],
  "repro_status": "reproduced",
  "recommended_action": "auto_fixable",
  "blocked_reason": "Only set if you cannot proceed - explain why",
  "suggested_comment": "A professional comment to post on the GitHub issue summarizing findings"
}`;

  return `You are triaging a GitHub issue to assess its feasibility and create an action plan.

## Repository
${owner}/${repo}

## Issue #${issueNumber}: ${issueTitle}

${issueBody || "No description provided."}

## Your Task

1. Clone the repository and analyze the codebase to understand the issue context
2. Attempt to reproduce the issue if possible (set repro_status accordingly)
3. Determine a confidence score (0.0 to 1.0) for successfully completing this issue:
   - 0.75+ = High confidence, clear path to completion
   - 0.50-0.74 = Medium confidence, some unknowns
   - Below 0.50 = Low confidence, significant challenges
4. Provide 3-5 confidence_factors explaining WHY you have this confidence level
5. Create a detailed action plan with specific steps
6. Assess risk_level: "low" (isolated change), "medium" (multiple files), "high" (core systems)
7. Determine recommended_action:
   - "auto_fixable" = Can be fixed automatically with high confidence
   - "needs_human_input" = Needs clarification or approval before proceeding
   - "needs_more_info" = Issue lacks sufficient detail to proceed
8. Write a professional suggested_comment that could be posted to the GitHub issue

## Structured Output

Please update the structured output immediately when you have gathered enough information. Update it again whenever your assessment changes.

Use this JSON format:
${structuredOutputSchema}

DO NOT create a PR or make any code changes. This is a triage/scoping task only.`;
}

// Fix prompt template
export function buildFixPrompt(
  owner: string,
  repo: string,
  issueNumber: number,
  issueTitle: string,
  issueBody: string | null,
  triageOutput: TriageOutput | null,
  mode: "plan_only" | "branch_only" | "full_pr" = "full_pr"
): string {
  const structuredOutputSchema = `{
  "status": "in_progress",
  "current_task": "What you're currently working on",
  "completed_tasks": [
    "Task 1 that was completed",
    "Task 2 that was completed"
  ],
  "files_modified": [
    "path/to/modified/file.ts"
  ],
  "tests_added": [
    "path/to/test.spec.ts"
  ],
  "pr_url": "https://github.com/owner/repo/pull/123",
  "notes": "Any relevant notes or context",
  "blocked_reason": "Only set if blocked - explain why (e.g., 'CI failing: flake8', 'Permission denied', 'Needs repro steps')"
}`;

  let planSection = "";
  if (triageOutput) {
    planSection = `
## Triage Results (Confidence: ${Math.round(triageOutput.confidence * 100)}%)

### Summary
${triageOutput.summary}

### Planned Approach
${triageOutput.plan.map((step, i) => `${i + 1}. ${step}`).join("\n")}

### Risk Factors
${triageOutput.risk_factors.map((risk) => `- ${risk}`).join("\n") || "None identified"}

### Files Likely Affected
${triageOutput.files_likely_affected.map((f) => `- ${f}`).join("\n") || "To be determined"}
`;
  }

  // Mode-specific task instructions
  let taskInstructions = "";
  let modeNote = "";
  
  if (mode === "plan_only") {
    modeNote = `
## Mode: PLAN ONLY
⚠️ DO NOT make any code changes. Only create a detailed implementation plan.
`;
    taskInstructions = `
1. Clone the repository
2. Analyze the codebase thoroughly
3. Create a detailed step-by-step implementation plan
4. Identify all files that would need to be modified
5. Document any potential risks or blockers
6. DO NOT create any branches, commits, or pull requests`;
  } else if (mode === "branch_only") {
    modeNote = `
## Mode: BRANCH ONLY
⚠️ Create a branch with the fix but DO NOT create a pull request.
`;
    taskInstructions = `
1. Clone the repository
2. Create a new branch for the fix
3. Implement the fix following the plan above (if available)
4. Write appropriate tests
5. Commit all changes to the branch
6. DO NOT create a pull request - only push the branch`;
  } else {
    // full_pr mode
    taskInstructions = `
1. Clone the repository
2. Implement the fix following the plan above (if available)
3. Write appropriate tests
4. Create a pull request with a clear description
5. Reference issue #${issueNumber} in the PR`;
  }

  return `You are implementing a fix for a GitHub issue.
${modeNote}
## Repository
${owner}/${repo}

## Issue #${issueNumber}: ${issueTitle}

${issueBody || "No description provided."}
${planSection}

## Your Task
${taskInstructions}

## Structured Output

Please update the structured output frequently as you make progress. Update it whenever you:
- Start a new task
- Complete a task
- Modify a file
- Add tests
${mode === "full_pr" ? "- Create the PR" : ""}

Use this JSON format:
${structuredOutputSchema}
${mode === "full_pr" ? "\nWhen you create the PR, make sure to include the PR URL in the structured output." : ""}`;
}

export function parseTriageOutput(output: unknown): TriageOutput | null {
  if (!output || typeof output !== "object") return null;
  
  const o = output as Record<string, unknown>;
  
  // Parse confidence factors
  const confidenceFactors = Array.isArray(o.confidence_factors)
    ? o.confidence_factors
        .filter((f): f is Record<string, unknown> => typeof f === "object" && f !== null)
        .map((f) => ({
          factor: typeof f.factor === "string" ? f.factor : "",
          positive: typeof f.positive === "boolean" ? f.positive : true,
        }))
    : [];
  
  return {
    summary: typeof o.summary === "string" ? o.summary : "",
    confidence: typeof o.confidence === "number" ? o.confidence : 0,
    confidence_factors: confidenceFactors,
    plan: Array.isArray(o.plan) ? o.plan.filter((p): p is string => typeof p === "string") : [],
    risk_factors: Array.isArray(o.risk_factors) ? o.risk_factors.filter((r): r is string => typeof r === "string") : [],
    risk_level: ["low", "medium", "high"].includes(o.risk_level as string)
      ? (o.risk_level as "low" | "medium" | "high")
      : "medium",
    questions_for_human: Array.isArray(o.questions_for_human) ? o.questions_for_human.filter((q): q is string => typeof q === "string") : [],
    estimated_complexity: ["low", "medium", "high"].includes(o.estimated_complexity as string)
      ? (o.estimated_complexity as "low" | "medium" | "high")
      : "medium",
    files_likely_affected: Array.isArray(o.files_likely_affected)
      ? o.files_likely_affected.filter((f): f is string => typeof f === "string")
      : [],
    repro_status: ["reproduced", "not_reproduced", "not_applicable"].includes(o.repro_status as string)
      ? (o.repro_status as "reproduced" | "not_reproduced" | "not_applicable")
      : "not_applicable",
    recommended_action: ["auto_fixable", "needs_human_input", "needs_more_info"].includes(o.recommended_action as string)
      ? (o.recommended_action as "auto_fixable" | "needs_human_input" | "needs_more_info")
      : "needs_human_input",
    blocked_reason: typeof o.blocked_reason === "string" ? o.blocked_reason : undefined,
    suggested_comment: typeof o.suggested_comment === "string" ? o.suggested_comment : undefined,
  };
}

export function parseFixOutput(output: unknown): FixOutput | null {
  if (!output || typeof output !== "object") return null;
  
  const o = output as Record<string, unknown>;
  
  return {
    status: ["in_progress", "completed", "blocked", "failed"].includes(o.status as string)
      ? (o.status as "in_progress" | "completed" | "blocked" | "failed")
      : "in_progress",
    current_task: typeof o.current_task === "string" ? o.current_task : "",
    completed_tasks: Array.isArray(o.completed_tasks)
      ? o.completed_tasks.filter((t): t is string => typeof t === "string")
      : [],
    files_modified: Array.isArray(o.files_modified)
      ? o.files_modified.filter((f): f is string => typeof f === "string")
      : [],
    tests_added: Array.isArray(o.tests_added)
      ? o.tests_added.filter((t): t is string => typeof t === "string")
      : [],
    pr_url: typeof o.pr_url === "string" ? o.pr_url : undefined,
    notes: typeof o.notes === "string" ? o.notes : "",
    blocked_reason: typeof o.blocked_reason === "string" ? o.blocked_reason : undefined,
  };
}
