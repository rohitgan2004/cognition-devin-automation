// GitHub Types
export interface GitHubIssue {
  id: number;
  number: number;
  title: string;
  body: string | null;
  html_url: string;
  state: string;
  updated_at: string;
  labels: GitHubLabel[];
  user: {
    login: string;
    avatar_url: string;
  };
}

export interface GitHubLabel {
  id: number;
  name: string;
  color: string;
}

// Devin Types
export interface DevinSession {
  session_id: string;
  url: string;
  is_new_session?: boolean;
}

export interface DevinSessionDetails {
  session_id: string;
  status: string;
  status_enum: DevinSessionStatus;
  created_at: string;
  updated_at: string;
  title?: string;
  structured_output?: unknown;
  pull_request?: {
    url: string;
  };
  tags?: string[];
  messages?: DevinMessage[];
}

export interface DevinMessage {
  role: "user" | "devin";
  content: string;
  timestamp: string;
}

export type DevinSessionStatus =
  | "working"
  | "blocked"
  | "expired"
  | "finished"
  | "suspend_requested"
  | "suspend_requested_frontend"
  | "resume_requested"
  | "resume_requested_frontend"
  | "resumed";

// Confidence factor for explainable AI
export interface ConfidenceFactor {
  factor: string;
  positive: boolean; // true = contributes positively, false = risk/concern
}

// Triage structured output
export interface TriageOutput {
  summary: string;
  confidence: number;
  confidence_factors: ConfidenceFactor[];
  plan: string[];
  risk_factors: string[];
  risk_level: "low" | "medium" | "high";
  questions_for_human: string[];
  estimated_complexity: "low" | "medium" | "high";
  files_likely_affected: string[];
  repro_status: "reproduced" | "not_reproduced" | "not_applicable";
  recommended_action: "auto_fixable" | "needs_human_input" | "needs_more_info";
  blocked_reason?: string;
  suggested_comment?: string; // Message for maintainers
}

// Fix structured output
export interface FixOutput {
  status: "in_progress" | "completed" | "blocked" | "failed";
  current_task: string;
  completed_tasks: string[];
  files_modified: string[];
  tests_added: string[];
  pr_url?: string;
  notes: string;
  blocked_reason?: string;
}

// App types
export interface IssueWithSessions {
  id: string;
  owner: string;
  repo: string;
  issueNumber: number;
  title: string;
  body: string | null;
  url: string;
  state: string;
  updatedAt: Date;
  labels: GitHubLabel[];
  triageSessionId: string | null;
  triageStatus: string | null;
  triageJson: TriageOutput | null;
  confidence: number | null;
  fixSessionId: string | null;
  fixStatus: string | null;
  fixJson: FixOutput | null;
  prUrl: string | null;
}

export type SessionStage = "triage" | "fix";

// Fix execution modes for enterprise control
export type FixMode = "plan_only" | "branch_only" | "full_pr";

export const FIX_MODE_LABELS: Record<FixMode, { label: string; description: string }> = {
  plan_only: { label: "Plan Only", description: "Generate fix plan without creating branch" },
  branch_only: { label: "Create Branch", description: "Implement fix in branch, no PR" },
  full_pr: { label: "Full PR", description: "Implement fix and create pull request" },
};

export interface SessionWithIssue {
  sessionId: string;
  stage: SessionStage;
  issueNumber: number;
  owner: string;
  repo: string;
  status: string | null;
  createdAt: Date;
  prUrl: string | null;
}
