import { useRef, useState } from "react";
import { installAllCommand, packageManagers, totalBlocks } from "../shared/data";
import { useReducedMotion } from "../shared/hooks";
import { burst, useClipboard } from "./motion";

type ManagerId = (typeof packageManagers)[number]["id"];

export function InstallTicket() {
  const [manager, setManager] = useState<ManagerId>("npm");
  const { copied, count, copy } = useClipboard();
  const button = useRef<HTMLButtonElement>(null);
  const reduced = useReducedMotion();
  const command =
    manager === "npm"
      ? installAllCommand
      : (packageManagers.find((option) => option.id === manager)?.command("add --all") ??
        installAllCommand);
  const isCopied = copied === command;

  const onCopy = async () => {
    const ok = await copy(command);
    if (ok && button.current && !reduced) burst(button.current);
  };

  return (
    <div className="pp-ticket" data-copied={isCopied ? "true" : "false"}>
      <div className="pp-ticket-stub" aria-hidden="true">
        <span>Admit</span>
        <strong>all {totalBlocks}</strong>
      </div>
      <div className="pp-ticket-main">
        <div className="pp-ticket-managers" role="group" aria-label="Package manager">
          {packageManagers.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={manager === option.id}
              onClick={() => setManager(option.id)}
            >
              {option.id}
            </button>
          ))}
        </div>
        <code className="pp-ticket-command">
          <span aria-hidden="true">$ </span>
          {command}
        </code>
      </div>
      <button
        ref={button}
        type="button"
        className="pp-ticket-copy"
        onClick={onCopy}
        aria-label={`Copy install command: ${command}`}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="8" y="8" width="12" height="12" rx="2.5" />
          <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
        </svg>
        <span>{isCopied ? "Got it" : "Copy"}</span>
      </button>
      {isCopied ? (
        <span key={count} className="pp-stamp" aria-hidden="true">
          Copied!
        </span>
      ) : null}
      <span className="sr-only" aria-live="polite">
        {isCopied ? "Install command copied to the clipboard." : ""}
      </span>
    </div>
  );
}
