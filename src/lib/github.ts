import type { GitHubIssue, GitHubLabel } from "./types";

const GITHUB_API_BASE = "https://api.github.com";

function getHeaders(): HeadersInit {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    throw new Error("GITHUB_TOKEN environment variable is not set");
  }

  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github.v3+json",
    "Content-Type": "application/json",
  };
}

export async function fetchIssues(
  owner: string,
  repo: string,
  options: {
    state?: "open" | "closed" | "all";
    perPage?: number;
    page?: number;
  } = {}
): Promise<GitHubIssue[]> {
  const { state = "open", perPage = 30, page = 1 } = options;

  const url = new URL(`${GITHUB_API_BASE}/repos/${owner}/${repo}/issues`);
  url.searchParams.set("state", state);
  url.searchParams.set("per_page", String(perPage));
  url.searchParams.set("page", String(page));
  url.searchParams.set("pulls", "false");

  const response = await fetch(url.toString(), {
    headers: getHeaders(),
    next: { revalidate: 60 }, 
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`GitHub API error: ${response.status} - ${error}`);
  }

  const issues: GitHubIssue[] = await response.json();
  
  return issues.filter((issue) => !("pull_request" in issue));
}


export async function fetchAllIssues(
  owner: string,
  repo: string,
  options: {
    state?: "open" | "closed" | "all";
  } = {}
): Promise<GitHubIssue[]> {
  const { state = "open" } = options;
  const perPage = 100; // Max allowed by GitHub API
  let page = 1;
  let allIssues: GitHubIssue[] = [];

  while (true) {
    const url = new URL(`${GITHUB_API_BASE}/repos/${owner}/${repo}/issues`);
    url.searchParams.set("state", state);
    url.searchParams.set("per_page", String(perPage));
    url.searchParams.set("page", String(page));
    url.searchParams.set("pulls", "false");

    const response = await fetch(url.toString(), {
      headers: getHeaders(),
      cache: "no-store", 
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`GitHub API error: ${response.status} - ${error}`);
    }

    const issues: GitHubIssue[] = await response.json();
    
    const filteredIssues = issues.filter((issue) => !("pull_request" in issue));
    allIssues = allIssues.concat(filteredIssues);

    if (issues.length < perPage) {
      break;
    }

    page++;
    
    if (page > 100) {
      console.warn(`Reached pagination limit for ${owner}/${repo}`);
      break;
    }
  }

  return allIssues;
}

export async function fetchIssue(
  owner: string,
  repo: string,
  issueNumber: number
): Promise<GitHubIssue> {
  const url = `${GITHUB_API_BASE}/repos/${owner}/${repo}/issues/${issueNumber}`;

  const response = await fetch(url, {
    headers: getHeaders(),
    next: { revalidate: 30 },
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`GitHub API error: ${response.status} - ${error}`);
  }

  return response.json();
}

export function parseRepoString(repoString: string): { owner: string; repo: string } {
  const parts = repoString.trim().split("/");
  if (parts.length !== 2) {
    throw new Error("Invalid repository format. Expected: owner/repo");
  }
  return { owner: parts[0], repo: parts[1] };
}

export function serializeLabels(labels: GitHubLabel[]): string {
  return JSON.stringify(
    labels.map((l) => ({ id: l.id, name: l.name, color: l.color }))
  );
}

export function deserializeLabels(labelsJson: string): GitHubLabel[] {
  try {
    return JSON.parse(labelsJson);
  } catch {
    return [];
  }
}
