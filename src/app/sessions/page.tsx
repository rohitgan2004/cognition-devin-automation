"use client";

import { useState, useEffect, useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SessionBadge } from "@/components/session-badge";
import { PrLink } from "@/components/pr-link";
import { formatDate } from "@/lib/utils";
import { ExternalLink, RefreshCw, Loader2 } from "lucide-react";

interface SessionData {
  sessionId: string;
  stage: "triage" | "fix";
  issueNumber: number;
  owner: string;
  repo: string;
  status: string | null;
  blockedReason: string | null;
  prUrl: string | null;
  createdAt: string;
}

export default function SessionsPage() {
  const [sessions, setSessions] = useState<SessionData[]>([]);
  const [loading, setLoading] = useState(true);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/sessions/list");
      if (!response.ok) {
        throw new Error("Failed to fetch sessions");
      }
      const data = await response.json();
      setSessions(data);
    } catch (error) {
      console.error("Error loading sessions:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  // Auto-refresh every 10 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      loadSessions();
    }, 10000);

    return () => clearInterval(interval);
  }, [loadSessions]);

  const openDevinSession = (sessionId: string) => {
    window.open(`https://app.devin.ai/sessions/${sessionId}`, "_blank");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Devin Sessions</h1>
          <p className="text-muted-foreground">
            Monitor your triage and fix sessions
          </p>
        </div>
        <Button variant="outline" onClick={loadSessions} disabled={loading}>
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Sessions table */}
      {loading ? (
        <div className="flex items-center justify-center rounded-lg border p-8">
          <Loader2 className="mr-2 h-6 w-6 animate-spin" />
          <span>Loading sessions...</span>
        </div>
      ) : sessions.length === 0 ? (
        <div className="rounded-lg border p-8 text-center">
          <p className="text-muted-foreground">
            No sessions yet. Start by triaging an issue from the Issues page.
          </p>
        </div>
      ) : (
        <div className="rounded-lg border">
          <table className="w-full">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="px-4 py-3 text-left text-sm font-medium">Stage</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Issue</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Repository</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Status</th>
                <th className="px-4 py-3 text-left text-sm font-medium">PR</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Created</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((session) => (
                <tr key={session.sessionId} className="border-b last:border-0">
                  <td className="px-4 py-3">
                    <Badge variant={session.stage === "triage" ? "secondary" : "default"}>
                      {session.stage}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 font-medium">#{session.issueNumber}</td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">
                    {session.owner}/{session.repo}
                  </td>
                  <td className="px-4 py-3">
                    <SessionBadge 
                      status={session.status} 
                      blockedReason={session.blockedReason ?? undefined}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <PrLink url={session.prUrl} />
                  </td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">
                    {formatDate(session.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openDevinSession(session.sessionId)}
                    >
                      <ExternalLink className="mr-1 h-4 w-4" />
                      Open
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
