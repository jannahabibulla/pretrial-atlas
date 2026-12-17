"use client";
import { useSearchParams } from "next/navigation";
import { Chat } from "./Chat";

/** The data assistant, prefilled from ?q= (read in the browser so the page can be a plain file). */
export function AssistantChat() {
  const q = useSearchParams().get("q");
  return <Chat initialQuestion={q ?? undefined} fallbackEndpoint="/api/ask" />;
}
