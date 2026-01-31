import { prisma } from "@/lib/db";
import { fetchAllIssues, serializeLabels, deserializeLabels } from "@/lib/github";
import { getSessionDetails, parseTriageOutput, parseFixOutput } from "@/lib/devin";
import type { GitHubIssue, IssueWithSessions, TriageOutput, FixOutput } from "@/lib/types";

export async function syncIssues(
  owner: string,
  repo: string
): Promise<IssueWithSessions[]> {
  // First, sync any sessions that are still marked as "working"
  await syncWorkingSessions(owner, repo);

  // Fetch all issues from GitHub (with pagination)
  const githubIssues = await fetchAllIssues(owner, repo, { state: "open" });

  // Get existing issues from database
  const existingIssues = await prisma.repoIssue.findMany({
    where: { owner, repo },
  });

  const existingMap = new Map(
    existingIssues.map((i) => [i.issueNumber, i])
  );

  // Upsert each issue
  const upsertPromises = githubIssues.map((issue) => {
    const existing = existingMap.get(issue.number);
    
    return prisma.repoIssue.upsert({
      where: {
        owner_repo_issueNumber: { owner, repo, issueNumber: issue.number },
      },
      create: {
        owner,
        repo,
        issueNumber: issue.number,
        title: issue.title,
        body: issue.body,
        url: issue.html_url,
        state: issue.state,
        updatedAt: new Date(issue.updated_at),
        labelsJson: serializeLabels(issue.labels),
      },
      update: {
        title: issue.title,
        body: issue.body,
        state: issue.state,
        updatedAt: new Date(issue.updated_at),
        labelsJson: serializeLabels(issue.labels),
        lastSyncedAt: new Date(),
      },
    });
  });

  await Promise.all(upsertPromises);

  // Return enriched issues with session data
  const allIssues = await prisma.repoIssue.findMany({
    where: { owner, repo },
    orderBy: { updatedAt: "desc" },
  });

  return allIssues.map((issue) => ({
    id: issue.id,
    owner: issue.owner,
    repo: issue.repo,
    issueNumber: issue.issueNumber,
    title: issue.title,
    body: issue.body,
    url: issue.url,
    state: issue.state,
    updatedAt: issue.updatedAt,
    labels: deserializeLabels(issue.labelsJson),
    triageSessionId: issue.triageSessionId,
    triageStatus: issue.triageStatus,
    triageJson: issue.triageJson ? parseTriageJson(issue.triageJson) : null,
    confidence: issue.confidence,
    fixSessionId: issue.fixSessionId,
    fixStatus: issue.fixStatus,
    fixJson: issue.fixJson ? parseFixJson(issue.fixJson) : null,
    prUrl: issue.prUrl,
  }));
}

export async function getIssuesFromDb(
  owner: string,
  repo: string
): Promise<IssueWithSessions[]> {
  // First, sync any sessions that are still marked as "working"
  await syncWorkingSessions(owner, repo);

  const issues = await prisma.repoIssue.findMany({
    where: { owner, repo },
    orderBy: { updatedAt: "desc" },
  });

  return issues.map((issue) => ({
    id: issue.id,
    owner: issue.owner,
    repo: issue.repo,
    issueNumber: issue.issueNumber,
    title: issue.title,
    body: issue.body,
    url: issue.url,
    state: issue.state,
    updatedAt: issue.updatedAt,
    labels: deserializeLabels(issue.labelsJson),
    triageSessionId: issue.triageSessionId,
    triageStatus: issue.triageStatus,
    triageJson: issue.triageJson ? parseTriageJson(issue.triageJson) : null,
    confidence: issue.confidence,
    fixSessionId: issue.fixSessionId,
    fixStatus: issue.fixStatus,
    fixJson: issue.fixJson ? parseFixJson(issue.fixJson) : null,
    prUrl: issue.prUrl,
  }));
}

// Active session statuses that should be polled for updates
const ACTIVE_SESSION_STATUSES = ["working", "blocked", "resumed", "resume_requested", "resume_requested_frontend"];

/**
 * Sync sessions that are active (working, blocked, or resumed) in the database
 * by checking their actual status with the Devin API
 */
async function syncWorkingSessions(owner: string, repo: string): Promise<void> {
  // Find issues with active triage or fix sessions
  const activeIssues = await prisma.repoIssue.findMany({
    where: {
      owner,
      repo,
      OR: [
        { triageStatus: { in: ACTIVE_SESSION_STATUSES } },
        { fixStatus: { in: ACTIVE_SESSION_STATUSES } },
      ],
    },
  });

  if (activeIssues.length === 0) return;

  // Update each active session in parallel
  const updatePromises = activeIssues.map(async (issue) => {
    try {
      // Check triage session
      if (issue.triageSessionId && ACTIVE_SESSION_STATUSES.includes(issue.triageStatus || "")) {
        const details = await getSessionDetails(issue.triageSessionId);
        const triageOutput = parseTriageOutput(details.structured_output);
        
        await prisma.repoIssue.update({
          where: { id: issue.id },
          data: {
            triageStatus: details.status_enum,
            triageJson: triageOutput ? JSON.stringify(triageOutput) : null,
            confidence: triageOutput?.confidence ?? null,
            lastSyncedAt: new Date(),
          },
        });
      }

      // Check fix session
      if (issue.fixSessionId && ACTIVE_SESSION_STATUSES.includes(issue.fixStatus || "")) {
        const details = await getSessionDetails(issue.fixSessionId);
        const fixOutput = parseFixOutput(details.structured_output);
        
        await prisma.repoIssue.update({
          where: { id: issue.id },
          data: {
            fixStatus: details.status_enum,
            fixJson: fixOutput ? JSON.stringify(fixOutput) : null,
            prUrl: fixOutput?.pr_url || details.pull_request?.url || null,
            lastSyncedAt: new Date(),
          },
        });
      }
    } catch (error) {
      console.error(`Error syncing session for issue #${issue.issueNumber}:`, error);
      // Continue with other issues even if one fails
    }
  });

  await Promise.all(updatePromises);
}

/**
 * Sync a specific session by ID - useful after sending a message to update status
 */
export async function syncSessionById(sessionId: string): Promise<{ status: string }> {
  const details = await getSessionDetails(sessionId);
  
  // Check if this is a triage session
  const triageIssue = await prisma.repoIssue.findUnique({
    where: { triageSessionId: sessionId },
  });
  
  if (triageIssue) {
    const triageOutput = parseTriageOutput(details.structured_output);
    await prisma.repoIssue.update({
      where: { id: triageIssue.id },
      data: {
        triageStatus: details.status_enum,
        triageJson: triageOutput ? JSON.stringify(triageOutput) : null,
        confidence: triageOutput?.confidence ?? null,
        lastSyncedAt: new Date(),
      },
    });
    return { status: details.status_enum };
  }
  
  // Check if this is a fix session
  const fixIssue = await prisma.repoIssue.findUnique({
    where: { fixSessionId: sessionId },
  });
  
  if (fixIssue) {
    const fixOutput = parseFixOutput(details.structured_output);
    await prisma.repoIssue.update({
      where: { id: fixIssue.id },
      data: {
        fixStatus: details.status_enum,
        fixJson: fixOutput ? JSON.stringify(fixOutput) : null,
        prUrl: fixOutput?.pr_url || details.pull_request?.url || null,
        lastSyncedAt: new Date(),
      },
    });
    return { status: details.status_enum };
  }
  
  return { status: details.status_enum };
}

function parseTriageJson(json: string): TriageOutput | null {
  try {
    return JSON.parse(json) as TriageOutput;
  } catch {
    return null;
  }
}

function parseFixJson(json: string): FixOutput | null {
  try {
    return JSON.parse(json) as FixOutput;
  } catch {
    return null;
  }
}
