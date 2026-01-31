import { prisma } from "@/lib/db";
import { createSession, buildTriagePrompt, getSessionDetails, parseTriageOutput } from "@/lib/devin";
import { fetchIssue, serializeLabels } from "@/lib/github";
import type { DevinSessionDetails } from "@/lib/types";

export async function startTriageSession(
  owner: string,
  repo: string,
  issueNumber: number
): Promise<{ sessionId: string; sessionUrl: string }> {
  // Fetch the issue from GitHub
  const issue = await fetchIssue(owner, repo, issueNumber);

  // Build the triage prompt
  const prompt = buildTriagePrompt(
    owner,
    repo,
    issueNumber,
    issue.title,
    issue.body
  );

  // Create a Devin session
  const session = await createSession(prompt, {
    title: `Triage: ${owner}/${repo}#${issueNumber}`,
    tags: ["triage", `repo:${owner}/${repo}`, `issue:${issueNumber}`],
  });

  // Upsert the issue record with the triage session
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
      triageSessionId: session.session_id,
      triageStatus: "working",
    },
    update: {
      title: issue.title,
      body: issue.body,
      state: issue.state,
      updatedAt: new Date(issue.updated_at),
      labelsJson: serializeLabels(issue.labels),
      triageSessionId: session.session_id,
      triageStatus: "working",
      lastSyncedAt: new Date(),
    },
  });

  return {
    sessionId: session.session_id,
    sessionUrl: session.url,
  };
}

export async function updateTriageStatus(
  sessionId: string
): Promise<{ status: string; confidence: number | null; finished: boolean }> {
  // Get session details from Devin
  const details: DevinSessionDetails = await getSessionDetails(sessionId);
  
  const triageOutput = parseTriageOutput(details.structured_output);
  const isFinished = ["blocked", "finished", "expired"].includes(details.status_enum);

  // Update the database
  await prisma.repoIssue.update({
    where: { triageSessionId: sessionId },
    data: {
      triageStatus: details.status_enum,
      triageJson: triageOutput ? JSON.stringify(triageOutput) : null,
      confidence: triageOutput?.confidence ?? null,
      lastSyncedAt: new Date(),
    },
  });

  return {
    status: details.status_enum,
    confidence: triageOutput?.confidence ?? null,
    finished: isFinished,
  };
}
