import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { threadData } from "@/lib/chat.functions";
import { Workspace } from "@/components/nexa/workspace";
import { Chat } from "@/components/nexa/chat";
import { metadata } from "@/lib/metadata";
const options = (id: string) =>
  queryOptions({ queryKey: ["thread", id], queryFn: () => threadData({ data: { id } }) });
export const Route = createFileRoute("/_authenticated/chat/$threadId")({
  head: () =>
    metadata(
      "Conversation",
      "Continue your private conversation with NexaAI, your multilingual thinking partner.",
    ),
  loader: ({ params, context }) => context.queryClient.ensureQueryData(options(params.threadId)),
  component: Thread,
});
function Thread() {
  const { threadId } = Route.useParams();
  const { data } = useSuspenseQuery(options(threadId));
  return (
    <Workspace threadId={threadId}>
      <Chat key={threadId} threadId={threadId} initialMessages={data.messages} />
    </Workspace>
  );
}
