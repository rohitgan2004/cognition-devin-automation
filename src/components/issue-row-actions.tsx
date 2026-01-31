"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { PlanDialog } from "@/components/plan-dialog";
import { MessageDialog } from "@/components/message-dialog";
import { MoreHorizontal, Play, Wrench, FileText, ExternalLink, Loader2, MessageSquare, ChevronDown, GitBranch, FileCode, GitPullRequest } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import type { IssueWithSessions, FixMode } from "@/lib/types";
import { FIX_MODE_LABELS } from "@/lib/types";
import { CONFIDENCE_THRESHOLD } from "@/lib/score";

interface IssueRowActionsProps {
  issue: IssueWithSessions;
  repo: string;
  onTriageStart: (issueNumber: number) => void;
  onFixStart: (issueNumber: number, mode?: FixMode) => void;
  onRefresh?: () => void;
  isTriaging?: boolean;
  isFixing?: boolean;
}

export function IssueRowActions({
  issue,
  repo,
  onTriageStart,
  onFixStart,
  onRefresh,
  isTriaging = false,
  isFixing = false,
}: IssueRowActionsProps) {
  const [planDialogOpen, setPlanDialogOpen] = useState(false);
  const [triageMessageDialogOpen, setTriageMessageDialogOpen] = useState(false);
  const [fixMessageDialogOpen, setFixMessageDialogOpen] = useState(false);
  const [fixMode, setFixMode] = useState<FixMode>("full_pr");
  const { toast } = useToast();

  const canTriage = !issue.triageSessionId || issue.triageStatus === "finished";
  const hasTriageData = issue.triageJson !== null;
  const highConfidence = (issue.confidence ?? 0) >= CONFIDENCE_THRESHOLD;
  const canFix = hasTriageData && (highConfidence || issue.triageStatus === "finished");

  const handleTriage = () => {
    if (issue.triageSessionId && issue.triageStatus === "working") {
      toast({
        title: "Triage in progress",
        description: "A triage session is already running for this issue.",
      });
      return;
    }
    onTriageStart(issue.issueNumber);
  };

  const handleFix = () => {
    if (issue.fixSessionId && issue.fixStatus === "working") {
      toast({
        title: "Fix in progress",
        description: "A fix session is already running for this issue.",
      });
      return;
    }
    onFixStart(issue.issueNumber, fixMode);
  };

  const handleFixAnyway = () => {
    if (!hasTriageData) {
      toast({
        title: "Triage required",
        description: "Please run triage first to generate an action plan.",
        variant: "destructive",
      });
      return;
    }
    onFixStart(issue.issueNumber, fixMode);
  };

  const openDevinSession = (sessionId: string | null) => {
    if (sessionId) {
      window.open(`https://app.devin.ai/sessions/${sessionId}`, "_blank");
    }
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={handleTriage}
          disabled={isTriaging || issue.triageStatus === "working"}
        >
          {isTriaging || issue.triageStatus === "working" ? (
            <Loader2 className="mr-1 h-4 w-4 animate-spin" />
          ) : (
            <Play className="mr-1 h-4 w-4" />
          )}
          Triage
        </Button>

        {issue.prUrl ? (
          // If PR exists, show "View PR" button instead of Fix
          <Button
            size="sm"
            variant="default"
            className="bg-purple-600 hover:bg-purple-700"
            onClick={() => window.open(issue.prUrl!, "_blank")}
          >
            <GitPullRequest className="mr-1 h-4 w-4" />
            View PR
          </Button>
        ) : (
          // Otherwise show Fix button with mode dropdown
          <div className="flex">
            <Button
              size="sm"
              variant="default"
              onClick={handleFix}
              disabled={!canFix || isFixing || issue.fixStatus === "working"}
              className="rounded-r-none"
            >
              {isFixing || issue.fixStatus === "working" ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Wrench className="mr-1 h-4 w-4" />
              )}
              {FIX_MODE_LABELS[fixMode].label}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  size="sm"
                  variant="default"
                  className="rounded-l-none border-l border-primary-foreground/20 px-2"
                  disabled={!canFix || isFixing || issue.fixStatus === "working"}
                >
                  <ChevronDown className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>Fix Mode</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuRadioGroup value={fixMode} onValueChange={(v) => setFixMode(v as FixMode)}>
                  <DropdownMenuRadioItem value="plan_only" className="flex flex-col items-start gap-0.5">
                    <div className="flex items-center gap-2">
                      <FileCode className="h-4 w-4" />
                      <span>Plan Only</span>
                    </div>
                    <span className="text-xs text-muted-foreground pl-6">Generate fix plan, no code changes</span>
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="branch_only" className="flex flex-col items-start gap-0.5">
                    <div className="flex items-center gap-2">
                      <GitBranch className="h-4 w-4" />
                      <span>Create Branch</span>
                    </div>
                    <span className="text-xs text-muted-foreground pl-6">Implement fix in branch, no PR</span>
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="full_pr" className="flex flex-col items-start gap-0.5">
                    <div className="flex items-center gap-2">
                      <GitPullRequest className="h-4 w-4" />
                      <span>Full PR</span>
                    </div>
                    <span className="text-xs text-muted-foreground pl-6">Implement fix and create pull request</span>
                  </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              <MoreHorizontal className="h-4 w-4" />
              <span className="sr-only">More actions</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setPlanDialogOpen(true)}>
              <FileText className="mr-2 h-4 w-4" />
              View Plan
            </DropdownMenuItem>
            
            {!canFix && hasTriageData && (
              <DropdownMenuItem onClick={handleFixAnyway}>
                <Wrench className="mr-2 h-4 w-4" />
                Fix (Override)
              </DropdownMenuItem>
            )}

            <DropdownMenuSeparator />

            {issue.triageSessionId && (
              <>
                <DropdownMenuItem onClick={() => openDevinSession(issue.triageSessionId)}>
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Open Triage Session
                </DropdownMenuItem>
                {(issue.triageStatus === "blocked" || issue.triageStatus === "working") && (
                  <DropdownMenuItem onClick={() => setTriageMessageDialogOpen(true)}>
                    <MessageSquare className="mr-2 h-4 w-4" />
                    Message Triage Session
                  </DropdownMenuItem>
                )}
              </>
            )}

            {issue.fixSessionId && (
              <>
                <DropdownMenuItem onClick={() => openDevinSession(issue.fixSessionId)}>
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Open Fix Session
                </DropdownMenuItem>
                {(issue.fixStatus === "blocked" || issue.fixStatus === "working") && (
                  <DropdownMenuItem onClick={() => setFixMessageDialogOpen(true)}>
                    <MessageSquare className="mr-2 h-4 w-4" />
                    Message Fix Session
                  </DropdownMenuItem>
                )}
              </>
            )}

            <DropdownMenuSeparator />

            <DropdownMenuItem asChild>
              <a href={issue.url} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" />
                View on GitHub
              </a>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <PlanDialog
        open={planDialogOpen}
        onOpenChange={setPlanDialogOpen}
        issueNumber={issue.issueNumber}
        issueTitle={issue.title}
        triageOutput={issue.triageJson}
      />

      {issue.triageSessionId && (
        <MessageDialog
          open={triageMessageDialogOpen}
          onOpenChange={setTriageMessageDialogOpen}
          sessionId={issue.triageSessionId}
          sessionType="triage"
          issueNumber={issue.issueNumber}
          onMessageSent={(newStatus) => {
            toast({
              title: "Message sent",
              description: newStatus 
                ? `Triage session status: ${newStatus}` 
                : "Your message has been sent to the triage session.",
            });
            onRefresh?.();
          }}
        />
      )}

      {issue.fixSessionId && (
        <MessageDialog
          open={fixMessageDialogOpen}
          onOpenChange={setFixMessageDialogOpen}
          sessionId={issue.fixSessionId}
          sessionType="fix"
          issueNumber={issue.issueNumber}
          onMessageSent={(newStatus) => {
            toast({
              title: "Message sent",
              description: newStatus 
                ? `Fix session status: ${newStatus}` 
                : "Your message has been sent to the fix session.",
            });
            onRefresh?.();
          }}
        />
      )}
    </>
  );
}
