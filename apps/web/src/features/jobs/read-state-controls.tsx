"use client";

import { MailIcon, MailOpenIcon } from "lucide-react";

import { RequestMessage } from "@/components/inline-command";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

import { indexErrorMessage } from "./api";

export function ReadStateButton({
  readAt,
  disabled,
  onClick,
  iconOnly = false,
}: {
  readAt: string | null;
  disabled: boolean;
  onClick: () => void | Promise<void>;
  iconOnly?: boolean;
}) {
  const Icon = readAt ? MailIcon : MailOpenIcon;
  const label = readAt ? "Mark unread" : "Mark read";
  const button = (
    <Button
      variant="outline"
      size={iconOnly ? "icon" : "default"}
      aria-label={label}
      pendingAnnouncement=""
      dimWhenDisabled
      focusableWhenDisabled
      disabled={disabled}
      onClick={onClick}
    >
      <Icon
        aria-hidden="true"
        data-icon={iconOnly ? undefined : "inline-start"}
        className="group-data-pending/button:hidden"
      />
      <Spinner className="hidden size-3.5 group-data-pending/button:block" />
      {iconOnly ? null : (
        <span className="grid">
          <span aria-hidden="true" className="invisible col-start-1 row-start-1">
            Mark unread
          </span>
          <span className="col-start-1 row-start-1">{label}</span>
        </span>
      )}
    </Button>
  );
  return iconOnly ? (
    <Tooltip>
      <TooltipTrigger render={button} />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  ) : (
    button
  );
}

export function ReadStateError({
  error,
  disabled,
  onRetry,
}: {
  error: unknown;
  disabled: boolean;
  onRetry: () => void;
}) {
  return (
    <Alert variant="destructive">
      <AlertDescription>
        Couldn’t save read state. <RequestMessage>{indexErrorMessage(error)}</RequestMessage>
      </AlertDescription>
      <Button variant="outline" disabled={disabled} onClick={onRetry}>
        Retry read change
      </Button>
    </Alert>
  );
}
