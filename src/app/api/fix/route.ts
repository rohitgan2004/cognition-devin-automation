import { NextRequest, NextResponse } from "next/server";
import { startFixSession, updateFixStatus } from "@/server/fix";
import { z } from "zod";
import type { FixMode } from "@/lib/types";

const startFixSchema = z.object({
  repo: z.string().min(1),
  issueNumber: z.number().int().positive(),
  mode: z.enum(["plan_only", "branch_only", "full_pr"]).optional().default("full_pr"),
});

const updateStatusSchema = z.object({
  sessionId: z.string().min(1),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = startFixSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request body", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { repo, issueNumber, mode } = parsed.data;
    const [owner, repoName] = repo.split("/");

    if (!owner || !repoName) {
      return NextResponse.json(
        { error: "Invalid repo format. Expected: owner/repo" },
        { status: 400 }
      );
    }

    const result = await startFixSession(owner, repoName, issueNumber, mode as FixMode);

    return NextResponse.json({
      success: true,
      sessionId: result.sessionId,
      sessionUrl: result.sessionUrl,
    });
  } catch (error) {
    console.error("Error starting fix session:", error);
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

    const result = await updateFixStatus(parsed.data.sessionId);

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error updating fix status:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
