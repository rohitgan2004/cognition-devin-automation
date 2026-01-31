import { NextRequest, NextResponse } from "next/server";
import { startTriageSession, updateTriageStatus } from "@/server/triage";
import { z } from "zod";

const startTriageSchema = z.object({
  repo: z.string().min(1),
  issueNumber: z.number().int().positive(),
});

const updateStatusSchema = z.object({
  sessionId: z.string().min(1),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = startTriageSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request body", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { repo, issueNumber } = parsed.data;
    const [owner, repoName] = repo.split("/");

    if (!owner || !repoName) {
      return NextResponse.json(
        { error: "Invalid repo format. Expected: owner/repo" },
        { status: 400 }
      );
    }

    const result = await startTriageSession(owner, repoName, issueNumber);

    return NextResponse.json({
      success: true,
      sessionId: result.sessionId,
      sessionUrl: result.sessionUrl,
    });
  } catch (error) {
    console.error("Error starting triage session:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = updateStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request body", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await updateTriageStatus(parsed.data.sessionId);

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error updating triage status:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
