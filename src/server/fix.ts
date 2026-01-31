import { prisma } from "@/lib/db";
import { createSession, buildFixPrompt, getSessionDetails, parseFixOutput, parseTriageOutput } from "@/lib/devin";
import { fetchIssue, serializeLabels } from "@/lib/github";
import type { DevinSessionDetails, TriageOutput, FixMode } from "@/lib/types";

export async function startFixSession(
  owner: string,
  repo: string,
  issueNumber: number,
  mode: FixMode = "full_pr"
): Promise<{ sessionId: string; sessionUrl: string }> {
  // Find the existing issue record to get triage results
  const existingIssue = await prisma.repoIssue.findUnique({
    where: {
      owner_repo_issueNumber: { owner, repo, issueNumber },
    },
  });

  // Parse triage output if available
  let triageOutput: TriageOutput | null = null;
  if (existingIssue?.triageJson) {
    try {
      triageOutput = parseTriageOutput(JSON.parse(existingIssue.triageJson));
    } catch {
      // Ignore parse errors
    }
  }

  // Fetch the latest issue from GitHub
  const issue = await fetchIssue(owner, repo, issueNumber);

  // Build the fix prompt with mode
  const prompt = buildFixPrompt(
    owner,
    repo,
    issueNumber,
    issue.title,
    issue.body,
    triageOutput,
    mode
  );

  // Create a Devin session
  const modeLabel = mode === "plan_only" ? "Plan" : mode === "branch_only" ? "Branch" : "Fix";
  const session = await createSession(prompt, {
    title: `${modeLabel}: ${owner}/${repo}#${issueNumber}`,
    tags: ["fix", `repo:${owner}/${repo}`, `issue:${issueNumber}`, `mode:${mode}`],
  });

  // Upsert the issue record with the fix session
  await prisma.repoIssue.upsert({
    where: {
      owner_repo_issueNumber: { owner, repo, issueNumber },
    },
    create: {
      owner,
      repo,
      issueNumber,
      title: issue.title,
      body: issue.body,
      url: issue.html_url,
      state: issue.state,
      updatedAt: new Date(issue.updated_at),
      labelsJson: serializeLabels(issue.labels),
      fixSessionId: session.session_id,
      fixStatus: "working",
    },
    update: {
      title: issue.title,
      body: issue.body,
      state: issue.state,
      updatedAt: new Date(issue.updated_at),
      labelsJson: serializeLabels(issue.labels),
      fixSessionId: session.session_id,
      fixStatus: "working",
      lastSyncedAt: new Date(),
    },
  });

  return {
    sessionId: session.session_id,
    sessionUrl: session.url,
  };
}

export async function updateFixStatus(
  sessionId: string
): Promise<{ status: string; prUrl: string | null; finished: boolean }> {
  // Get session details from Devin
  const details: DevinSessionDetails = await getSessionDetails(sessionId);
  
  const fixOutput = parseFixOutput(details.structured_output);
  const isFinished = ["blocked", "finished", "expired"].includes(details.status_enum);
  
  // Get PR URL from either structured output or session details
  const prUrl = fixOutput?.pr_url || details.pull_request?.url || null;

  // Update the database
  await prisma.repoIssue.update({
    where: { fixSessionId: sessionId },
    data: {
      fixStatus: details.status_enum,
      fixJson: fixOutput ? JSON.stringify(fixOutput) : null,
      prUrl,
      lastSyncedAt: new Date(),
    },
  });

  return {
    status: details.status_enum,
    prUrl,
    finished: isFinished,
  };
}
