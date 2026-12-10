import { createClient } from "@supabase/supabase-js";
import { streamResponse, GatewayError } from "@lovable.dev/ai-gateway";
import type { Database } from "@/integrations/supabase/types";
import { chatRequest, languageInstruction } from "./chat-schema";
export async function handleChat(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    return Response.json({ error: "Request not allowed." }, { status: 403 });
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token) return Response.json({ error: "Sign in to chat." }, { status: 401 });
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key)
    return Response.json({ error: "Account service unavailable." }, { status: 503 });
  const db = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: auth, error: authError } = await db.auth.getUser(token);
  if (authError || !auth.user)
    return Response.json({ error: "Please sign in again." }, { status: 401 });
  const parsed = chatRequest.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { error: "Please enter a message of up to 16,000 characters." },
      { status: 400 },
    );
  const { threadId, text, regenerate } = parsed.data;
  const { data: thread } = await db
    .from("threads")
    .select("id")
    .eq("id", threadId)
    .eq("user_id", auth.user.id)
    .single();
  if (!thread) return Response.json({ error: "Conversation not found." }, { status: 404 });
  const { count } = await db
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("user_id", auth.user.id)
    .eq("role", "user")
    .gte("created_at", new Date(Date.now() - 60000).toISOString());
  if ((count ?? 0) >= 20)
    return Response.json(
      { error: "Please wait a minute before sending more messages." },
      { status: 429 },
    );
  if (regenerate) {
    const last = await db
      .from("messages")
      .select("id,role")
      .eq("thread_id", threadId)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();
    if (last.data?.role === "assistant") {
      const result = await db.from("messages").delete().eq("id", last.data.id);
      if (result.error) return Response.json({ error: "Could not regenerate." }, { status: 500 });
    }
  } else {
    const saved = await db
      .from("messages")
      .insert({ thread_id: threadId, user_id: auth.user.id, role: "user", content: text });
    if (saved.error)
      return Response.json({ error: "Your message could not be saved." }, { status: 500 });
  }
  const { data: history, error } = await db
    .from("messages")
    .select("role,content")
    .eq("thread_id", threadId)
    .order("created_at");
  if (error) return Response.json({ error: "Conversation could not be loaded." }, { status: 500 });
  const { data: profile } = await db
    .from("profiles")
    .select("language")
    .eq("id", auth.user.id)
    .single();
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: object) =>
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      try {
        const stream = await streamResponse({
          model: "openai/gpt-6-astra",
          instructions: `You are NexaAI, a thoughtful, capable assistant for learning, writing, coding, productivity and problem solving. Use clear Markdown, fenced code blocks with language names and LaTeX for math. Be accurate, acknowledge uncertainty, and never claim actions you did not perform. ${languageInstruction(profile?.language ?? "auto")}`,
          input: (history ?? []).map((m) => ({
            role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
            content: m.content,
          })),
          reasoning: { effort: "low" },
        });
        let content = "";
        let completed = false;
        for await (const event of stream) {
          if (
            event.type === "response.output_text.delta" ||
            event.type === "response.refusal.delta"
          ) {
            content += event.delta;
            send({ type: "delta", text: event.delta });
          }
          if (event.type === "response.completed") completed = true;
          if (event.type === "response.incomplete")
            throw new Error("The response did not finish. Please try again.");
        }
        if (!completed || !content) throw new Error("The response did not finish.");
        const saved = await db
          .from("messages")
          .insert({ thread_id: threadId, user_id: auth.user.id, role: "assistant", content })
          .select("id")
          .single();
        if (saved.error)
          throw new Error("Response received but could not be saved. Export it before leaving.");
        const updated = await db
          .from("threads")
          .update({ updated_at: new Date().toISOString() })
          .eq("id", threadId);
        if (updated.error) throw new Error("Conversation timestamp could not be updated.");
        send({ type: "done", id: saved.data.id });
      } catch (error) {
        if (error instanceof GatewayError)
          console.error("AI request failed", error.code, error.ids);
        send({
          type: "error",
          message:
            error instanceof GatewayError
              ? error.httpStatus === 402
                ? "AI credits are exhausted. The owner can add credits in Lovable."
                : "NexaAI could not complete this response. Please try again."
              : error instanceof Error
                ? error.message
                : "Something went wrong.",
        });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(body, {
    headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" },
  });
}
