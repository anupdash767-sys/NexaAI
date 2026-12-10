import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
export const workspaceData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [threads, profile] = await Promise.all([
      context.supabase
        .from("threads")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(200),
      context.supabase.from("profiles").select("*").eq("id", context.userId).single(),
    ]);
    if (threads.error || profile.error) throw new Error("Your workspace could not be loaded.");
    return { threads: threads.data, profile: profile.data };
  });
export const threadData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.uuid() }))
  .handler(async ({ data, context }) => {
    const { data: thread, error } = await context.supabase
      .from("threads")
      .select("*")
      .eq("id", data.id)
      .single();
    if (error || !thread) throw new Error("Conversation not found.");
    const messages = await context.supabase
      .from("messages")
      .select("*")
      .eq("thread_id", data.id)
      .order("created_at");
    if (messages.error) throw new Error("Messages could not be loaded.");
    return { thread, messages: messages.data };
  });
