"use client";

import * as React from "react";
import { ClipboardCopy, Send } from "lucide-react";
import { useLeadData } from "@/components/lead-data-provider";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import type { GeneratedMessage } from "@/lib/types";

export function MessageActions({
  message,
  compact = false
}: {
  message: GeneratedMessage;
  compact?: boolean;
}) {
  const { copyMessage, copyAndMarkMessageSent, markMessageSent, pendingAction } = useLeadData();
  const [copied, setCopied] = React.useState(false);
  const [fallbackBody, setFallbackBody] = React.useState("");

  async function withSuccess(action: () => Promise<boolean | void>) {
    setFallbackBody("");
    const result = await action();
    if (result === false) {
      setFallbackBody(message.body);
      return;
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={pendingAction === `copy:${message.id}`}
          onClick={() => withSuccess(() => copyMessage(message.id))}
        >
          <ClipboardCopy className="h-3.5 w-3.5" />
          {copied ? "Copied" : compact ? "Copy" : "Copy message"}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={pendingAction === `copy:${message.id}` || pendingAction === `sent:${message.id}`}
          onClick={() => withSuccess(() => copyAndMarkMessageSent(message.id))}
        >
          <Send className="h-3.5 w-3.5" />
          {compact ? "Copy + sent" : "Copy + mark sent"}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={pendingAction === `sent:${message.id}`}
          onClick={() => markMessageSent(message.id)}
        >
          Sent manually
        </Button>
      </div>
      {fallbackBody ? (
        <Textarea
          readOnly
          value={fallbackBody}
          className="min-h-24 text-xs"
          onFocus={(event) => event.currentTarget.select()}
        />
      ) : null}
    </div>
  );
}
