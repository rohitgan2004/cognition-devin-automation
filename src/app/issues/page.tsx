"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IssuesTable } from "@/components/issues-table";
import { PolicyBanner } from "@/components/policy-banner";
import { RefreshCw, Loader2, Search } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import type { IssueWithSessions } from "@/lib/types";
import { formatRelativeTime } from "@/lib/utils";

const REPO_STORAGE_KEY = "devin-automation-repo";

export default function IssuesPage() {
  const [repo, setRepo] = useState("");
  const [inputRepo, setInputRepo] = useState("");
  const [issues, setIssues] = useState<IssueWithSessions[]>([]);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const { toast } = useToast();
  const initialLoadDone = useRef(false);

  // Filter issues by issue number
  const filteredIssues = useMemo(() => {
    if (!searchQuery.trim()) return issues;
    const query = searchQuery.trim().replace(/^#/, ""); // Remove leading # if present
    return issues.filter((issue) =>
      issue.issueNumber.toString().includes(query)
    );
  }, [issues, searchQuery]);

  const fetchIssues = useCallback(
    async (repoString: string, refresh = false, showToast = true) => {
      if (!repoString) return;

      setLoading(true);
      try {
        const params = new URLSearchParams({ repo: repoString });
        if (refresh) params.set("refresh", "true");

        const response = await fetch(`/api/github/issues?${params}`);
        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || "Failed to fetch issues");
        }

        const data = await response.json();
        setIssues(data.issues);
        setLastUpdated(new Date());

        // Save repo to localStorage for persistence
        localStorage.setItem(REPO_STORAGE_KEY, repoString);

        if (data.synced && showToast) {
          toast({
            title: "Issues synced",
            description: `Found ${data.issues.length} issues in ${repoString}`,
          });
        }
      } catch (error) {
        if (showToast) {
          toast({
            title: "Failed to fetch issues",
            description: error instanceof Error ? error.message : "Unknown error",
            variant: "destructive",
          });
        }
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  // Load saved repo from localStorage on mount (persists across navigation)
  useEffect(() => {
    if (initialLoadDone.current) return;
    initialLoadDone.current = true;

    // First check localStorage for previously used repo
    const savedRepo = localStorage.getItem(REPO_STORAGE_KEY);
    if (savedRepo) {
      setInputRepo(savedRepo);
      setRepo(savedRepo);
      // Load from database (not GitHub) to restore state quickly
      fetchIssues(savedRepo, false, false);
      return;
    }

    // Fall back to environment variable
    const defaultRepo = process.env.NEXT_PUBLIC_DEFAULT_REPO;
    if (defaultRepo) {
      setInputRepo(defaultRepo);
      setRepo(defaultRepo);
      fetchIssues(defaultRepo, false, false);
    }
  }, [fetchIssues]);

  // Auto-refresh every 10 seconds to catch session updates
  useEffect(() => {
    if (!repo) return;

    const interval = setInterval(() => {
      // Silent refresh from database (no toast, no GitHub sync)
      fetchIssues(repo, false, false);
    }, 10000);

    return () => clearInterval(interval);
  }, [repo, fetchIssues]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputRepo.trim()) {
      setRepo(inputRepo.trim());
      fetchIssues(inputRepo.trim(), true);
    }
  };

  const handleRefresh = () => {
    if (repo) {
      fetchIssues(repo, true);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">GitHub Issues</h1>
          <p className="text-muted-foreground">
            Triage and fix issues with Devin AI
          </p>
        </div>
        {lastUpdated && (
          <p className="text-sm text-muted-foreground">
            Last updated: {formatRelativeTime(lastUpdated)}
          </p>
        )}
      </div>

      {/* Policy Banner */}
      <PolicyBanner />

      {/* Repo selector */}
      <form onSubmit={handleSubmit} className="flex gap-4">
        <div className="flex-1">
          <Input
            placeholder="owner/repo (e.g., facebook/react)"
            value={inputRepo}
            onChange={(e) => setInputRepo(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={loading || !inputRepo.trim()}>
          {loading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : null}
          Load Issues
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={handleRefresh}
          disabled={loading || !repo}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </form>

      {/* Search and Issues table */}
      {repo ? (
        <>
          <div className="flex items-center gap-2">
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by issue number..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            {searchQuery && (
              <span className="text-sm text-muted-foreground">
                {filteredIssues.length} of {issues.length} issues
              </span>
            )}
          </div>
          <IssuesTable
            issues={filteredIssues}
            repo={repo}
            onRefresh={() => fetchIssues(repo)}
          />
        </>
      ) : (
        <div className="rounded-lg border p-8 text-center">
          <p className="text-muted-foreground">
            Enter a repository to get started (e.g., owner/repo)
          </p>
        </div>
      )}
    </div>
  );
}
