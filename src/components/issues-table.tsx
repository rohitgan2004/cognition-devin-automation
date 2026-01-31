"use client";

import { useState, useEffect, useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { SessionBadge } from "@/components/session-badge";
import { ConfidenceBadge } from "@/components/confidence-badge";
import { PrLink } from "@/components/pr-link";
import { IssueRowActions } from "@/components/issue-row-actions";
import { formatRelativeTime } from "@/lib/utils";
import { useToast } from "@/components/ui/use-toast";
import type { IssueWithSessions, GitHubLabel, FixMode } from "@/lib/types";

interface IssuesTableProps {
  issues: IssueWithSessions[];
  repo: string;
  onRefresh: () => void;
}

export function IssuesTable({ issues, repo, onRefresh }: IssuesTableProps) {
  const { toast } = useToast();
  const [triagingIssues, setTriagingIssues] = useState<Set<number>>(new Set());
  const [fixingIssues, setFixingIssues] = useState<Set<number>>(new Set());
  const [pollingIssues, setPollingIssues] = useState<Map<number, NodeJS.Timeout>>(new Map());

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      pollingIssues.forEach((timeout) => clearTimeout(timeout));
    };
  }, [pollingIssues]);

  const pollSessionStatus = useCallback(
    async (issueNumber: number, sessionId: string, type: "triage" | "fix") => {
      try {
        const endpoint = type === "triage" ? "/api/triage" : "/api/fix";
        const response = await fetch(endpoint, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        });

        if (!response.ok) throw new Error("Failed to update status");

        const result = await response.json();

        if (result.finished) {
          // Clear polling
          const existingTimeout = pollingIssues.get(issueNumber);
          if (existingTimeout) {
            clearTimeout(existingTimeout);
            setPollingIssues((prev) => {
              const next = new Map(prev);
              next.delete(issueNumber);
              return next;
            });
          }

          // Clear loading state
          if (type === "triage") {
            setTriagingIssues((prev) => {
              const next = new Set(prev);
              next.delete(issueNumber);
              return next;
            });
          } else {
            setFixingIssues((prev) => {
              const next = new Set(prev);
              next.delete(issueNumber);
              return next;
            });
          }

          // Show success toast
          toast({
            title: type === "triage" ? "Triage complete" : "Fix complete",
            description: type === "triage"
              ? `Issue #${issueNumber} has been triaged. Confidence: ${Math.round((result.confidence || 0) * 100)}%`
              : result.prUrl
              ? `PR created for issue #${issueNumber}`
              : `Fix session completed for issue #${issueNumber}`,
            variant: "success",
          });

          // Refresh the issues list
          onRefresh();
        } else {
          // Continue polling with backoff
          const timeout = setTimeout(
            () => pollSessionStatus(issueNumber, sessionId, type),
            5000
          );
          setPollingIssues((prev) => new Map(prev).set(issueNumber, timeout));
        }
      } catch (error) {
        console.error("Error polling session status:", error);
      }
    },
    [onRefresh, pollingIssues, toast]
  );

  const handleTriageStart = async (issueNumber: number) => {
    setTriagingIssues((prev) => new Set(prev).add(issueNumber));

    try {
      const response = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo, issueNumber }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to start triage");
      }

      const { sessionId, sessionUrl } = await response.json();

      toast({
        title: "Triage started",
        description: `Session started for issue #${issueNumber}`,
      });

      // Start polling
      const timeout = setTimeout(
        () => pollSessionStatus(issueNumber, sessionId, "triage"),
        3000
      );
      setPollingIssues((prev) => new Map(prev).set(issueNumber, timeout));

      // Refresh to show the new session
      onRefresh();
    } catch (error) {
      setTriagingIssues((prev) => {
        const next = new Set(prev);
        next.delete(issueNumber);
        return next;
      });

      toast({
        title: "Failed to start triage",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    }
  };

  const handleFixStart = async (issueNumber: number, mode: FixMode = "full_pr") => {
    setFixingIssues((prev) => new Set(prev).add(issueNumber));

    try {
      const response = await fetch("/api/fix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo, issueNumber, mode }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to start fix");
      }

      const { sessionId, sessionUrl } = await response.json();

      toast({
        title: "Fix session started",
        description: `Session started for issue #${issueNumber}`,
      });

      // Start polling
      const timeout = setTimeout(
        () => pollSessionStatus(issueNumber, sessionId, "fix"),
        3000
      );
      setPollingIssues((prev) => new Map(prev).set(issueNumber, timeout));

      // Refresh to show the new session
      onRefresh();
    } catch (error) {
      setFixingIssues((prev) => {
        const next = new Set(prev);
        next.delete(issueNumber);
        return next;
      });

      toast({
        title: "Failed to start fix",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    }
  };

  if (issues.length === 0) {
    return (
      <div className="rounded-lg border p-8 text-center">
        <p className="text-muted-foreground">No issues found for this repository.</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border">
      <table className="w-full">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="px-4 py-3 text-left text-sm font-medium">Issue</th>
            <th className="px-4 py-3 text-left text-sm font-medium">Labels</th>
            <th className="px-4 py-3 text-left text-sm font-medium">Updated</th>
            <th className="px-4 py-3 text-left text-sm font-medium">Confidence</th>
            <th className="px-4 py-3 text-left text-sm font-medium">Triage</th>
            <th className="px-4 py-3 text-left text-sm font-medium">Fix</th>
            <th className="px-4 py-3 text-left text-sm font-medium">PR</th>
            <th className="px-4 py-3 text-left text-sm font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          {issues.map((issue) => (
            <tr key={issue.id} className="border-b last:border-0">
              <td className="px-4 py-3">
                <div className="flex flex-col">
                  <a
                    href={issue.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-foreground hover:text-primary hover:underline"
                  >
                    {issue.title}
                  </a>
                  <span className="text-sm text-muted-foreground">
                    #{issue.issueNumber}
                  </span>
                </div>
              </td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-1">
                  {issue.labels.slice(0, 3).map((label: GitHubLabel) => (
                    <Badge
                      key={label.id}
                      variant="outline"
                      className="text-xs"
                      style={{
                        borderColor: `#${label.color}`,
                        color: `#${label.color}`,
                      }}
                    >
                      {label.name}
                    </Badge>
                  ))}
                  {issue.labels.length > 3 && (
                    <Badge variant="outline" className="text-xs">
                      +{issue.labels.length - 3}
                    </Badge>
                  )}
                </div>
              </td>
              <td className="px-4 py-3 text-sm text-muted-foreground">
                {formatRelativeTime(issue.updatedAt)}
              </td>
              <td className="px-4 py-3">
                <ConfidenceBadge 
                  confidence={issue.confidence} 
                  confidenceFactors={issue.triageJson?.confidence_factors}
                />
              </td>
              <td className="px-4 py-3">
                <SessionBadge 
                  status={issue.triageStatus} 
                  blockedReason={issue.triageJson?.blocked_reason}
                />
              </td>
              <td className="px-4 py-3">
                <SessionBadge 
                  status={issue.fixStatus} 
                  blockedReason={issue.fixJson?.blocked_reason}
                />
              </td>
              <td className="px-4 py-3">
                <PrLink url={issue.prUrl} />
              </td>
              <td className="px-4 py-3">
                <IssueRowActions
                  issue={issue}
                  repo={repo}
                  onTriageStart={handleTriageStart}
                  onFixStart={handleFixStart}
                  onRefresh={onRefresh}
                  isTriaging={triagingIssues.has(issue.issueNumber)}
                  isFixing={fixingIssues.has(issue.issueNumber)}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
