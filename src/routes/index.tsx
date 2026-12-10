import { createFileRoute } from "@tanstack/react-router";
import { Workspace } from "@/components/nexa/workspace";
import { Chat } from "@/components/nexa/chat";
import { metadata } from "@/lib/metadata";
export const Route = createFileRoute("/")({
  head: () =>
    metadata(
      "Your intelligent multilingual assistant",
      "Create, explore, code, and learn with NexaAI. Private conversations in English, Hindi, Odia, and beyond.",
    ),
  component: () => (
    <Workspace>
      <Chat />
    </Workspace>
  ),
});
