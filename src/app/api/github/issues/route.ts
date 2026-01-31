import { NextRequest, NextResponse } from "next/server";
import { syncIssues, getIssuesFromDb } from "@/server/sync";
import { parseRepoString } from "@/lib/github";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const repoParam = searchParams.get("repo");
    const refresh = searchParams.get("refresh") === "true";

    if (!repoParam) {
      return NextResponse.json(
        { error: "Missing 'repo' query parameter (format: owner/repo)" },
        { status: 400 }
      );
    }

    const { owner, repo } = parseRepoString(repoParam);

    const issues = refresh
      ? await syncIssues(owner, repo)
      : await getIssuesFromDb(owner, repo);

    if (issues.length === 0 && !refresh) {
      const syncedIssues = await syncIssues(owner, repo);
      return NextResponse.json({ issues: syncedIssues, synced: true });
    }

    return NextResponse.json({ issues, synced: refresh });
  } catch (error) {
    console.error("Error fetching issues:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
