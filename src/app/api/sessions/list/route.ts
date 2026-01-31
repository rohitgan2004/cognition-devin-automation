import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

function parseJsonField(json: string | null): Record<string, unknown> | null {
  if (!json) return null;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export async function GET() {
  try {
    // Get all issues that have session IDs
    const issues = await prisma.repoIssue.findMany({
      where: {
        OR: [
          { triageSessionId: { not: null } },
          { fixSessionId: { not: null } },
        ],
      },
      orderBy: { lastSyncedAt: "desc" },
    });

    // Transform to sessions format
    const sessions: Array<{
      sessionId: string;
      stage: "triage" | "fix";
      issueNumber: number;
      owner: string;
      repo: string;
      status: string | null;
      blockedReason: string | null;
      prUrl: string | null;
      createdAt: string;
    }> = [];

    for (const issue of issues) {
      if (issue.triageSessionId) {
        const triageData = parseJsonField(issue.triageJson);
        sessions.push({
          sessionId: issue.triageSessionId,
          stage: "triage",
          issueNumber: issue.issueNumber,
          owner: issue.owner,
          repo: issue.repo,
          status: issue.triageStatus,
          blockedReason: typeof triageData?.blocked_reason === "string" ? triageData.blocked_reason : null,
          prUrl: null,
          createdAt: issue.createdAt.toISOString(),
        });
      }

      if (issue.fixSessionId) {
        const fixData = parseJsonField(issue.fixJson);
        sessions.push({
          sessionId: issue.fixSessionId,
          stage: "fix",
          issueNumber: issue.issueNumber,
          owner: issue.owner,
          repo: issue.repo,
          status: issue.fixStatus,
          blockedReason: typeof fixData?.blocked_reason === "string" ? fixData.blocked_reason : null,
          prUrl: issue.prUrl,
          createdAt: issue.createdAt.toISOString(),
        });
      }
    }

    // Sort by created date
    sessions.sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return NextResponse.json(sessions);
  } catch (error) {
    console.error("Error fetching sessions:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
