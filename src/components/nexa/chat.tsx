import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import type { UIMessage, ChatStatus } from "ai";
import {
  Code2,
  PenLine,
  BookOpen,
  Lightbulb,
  ArrowUp,
  Paperclip,
  Mic,
  Copy,
  RotateCcw,
  Download,
  Trash2,
  Globe2,
  X,
  ShieldCheck,
} from "lucide-react";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageContent,
  MessageResponse,
  MessageActions,
  MessageAction,
} from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { supportedAttachment, exportMessages } from "@/lib/chat-schema";
import { useAuth } from "./auth-context";
import { BrandMark } from "./brand";
import { AuthForm } from "./auth-form";
import { toast } from "sonner";
type Row = { id: string; role: string; content: string };
const suggestions = [
  {
    icon: Code2,
    title: "Build something",
    description: "Write, debug, or explain a piece of code",
    prompt: "Help me build a personal portfolio website. Where should I start?",
  },
  {
    icon: PenLine,
    title: "Find the right words",
    description: "Turn your thoughts into something great",
    prompt: "Help me write a thoughtful professional introduction for my portfolio.",
  },
  {
    icon: BookOpen,
    title: "Learn something new",
    description: "Make complex ideas feel simple",
    prompt: "Explain how artificial intelligence works, with a simple everyday analogy.",
  },
  {
    icon: Lightbulb,
    title: "Explore an idea",
    description: "A fresh perspective on your next big thing",
    prompt: "Help me brainstorm five creative project ideas that solve everyday problems.",
  },
];
function fromRows(rows: Row[]): UIMessage[] {
  return rows.map((m) => ({
    id: m.id,
    role: m.role === "assistant" ? "assistant" : "user",
    parts: [{ type: "text", text: m.content }],
  }));
}
export function Chat({
  threadId,
  initialMessages = [],
}: {
  threadId?: string;
  initialMessages?: Row[];
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const query = useQueryClient();
  const [messages, setMessages] = useState<UIMessage[]>(() => fromRows(initialMessages));
  const [text, setText] = useState("");
  const [status, setStatus] = useState<ChatStatus>("ready");
  const [auth, setAuth] = useState(false);
  const [attachment, setAttachment] = useState<{ name: string; content: string } | null>(null);
  const [error, setError] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const stop = useRef<AbortController | null>(null);
  const [listening, setListening] = useState(false);
  const speech = useRef<{ stop: () => void } | null>(null);
  useEffect(() => {
    input.current?.focus();
    return () => speech.current?.stop();
  }, []);
  async function send(value: string, regenerate = false) {
    if (!user) {
      setAuth(true);
      return;
    }
    if (status === "streaming" || status === "submitted") return;
    const prompt = value.trim();
    if (!prompt) return;
    setError("");
    setStatus("submitted");
    let id = threadId;
    const oldMessages = messages;
    const content = attachment
      ? `${prompt}\n\nAttached file: ${attachment.name}\n\n${attachment.content}`
      : prompt;
    const assistantId = crypto.randomUUID();
    const userMessage: UIMessage = {
      id: crypto.randomUUID(),
      role: "user",
      parts: [{ type: "text", text: content }],
    };
    const next = regenerate
      ? messages.filter((_, i) => i !== messages.length - 1 || messages[i]?.role !== "assistant")
      : [...messages, userMessage];
    setMessages(next);
    setText("");
    input.current?.focus();
    try {
      if (!id) {
        const result = await supabase
          .from("threads")
          .insert({ user_id: user.id, title: prompt.slice(0, 70) })
          .select("id")
          .single();
        if (result.error) throw new Error("Conversation could not be created.");
        id = result.data.id;
      }
      const { data } = await supabase.auth.getSession();
      if (!data.session) throw new Error("Please sign in again.");
      stop.current = new AbortController();
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.session.access_token}`,
        },
        body: JSON.stringify({ threadId: id, text: content, regenerate }),
        signal: stop.current.signal,
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(typeof result.error === "string" ? result.error : "NexaAI is unavailable.");
      }
      if (!response.body) throw new Error("No response received.");
      setAttachment(null);
      setStatus("streaming");
      setMessages([
        ...next,
        { id: assistantId, role: "assistant", parts: [{ type: "text", text: "" }] },
      ]);
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let output = "";
      let finished = false;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line);
          if (event.type === "error") throw new Error(String(event.message));
          if (event.type === "delta") {
            output += String(event.text);
            setMessages([
              ...next,
              { id: assistantId, role: "assistant", parts: [{ type: "text", text: output }] },
            ]);
          }
          if (event.type === "done") finished = true;
        }
      }
      if (!finished) throw new Error("The response ended early. Please try again.");
      void query.invalidateQueries({ queryKey: ["workspace"] });
      void query.invalidateQueries({ queryKey: ["thread", id] });
      if (!threadId) await navigate({ to: "/chat/$threadId", params: { threadId: id } });
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") {
        toast("Response stopped.");
      } else {
        setError(e instanceof Error ? e.message : "Something went wrong.");
        if (!id) {
          setMessages(oldMessages);
          setText(prompt);
        }
      }
    } finally {
      setStatus("ready");
      stop.current = null;
      input.current?.focus();
    }
  }
  async function attach(f: File | undefined) {
    if (!f) return;
    if (!supportedAttachment(f.name, f.size)) {
      toast.error("Choose a text or code file up to 100 KB.");
      return;
    }
    setAttachment({ name: f.name, content: await f.text() });
    input.current?.focus();
  }
  async function voice() {
    const w = window as typeof window & {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const RecognitionClass = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!RecognitionClass) {
      toast.error("Voice input is not supported in this browser. Try Chrome.");
      return;
    }
    if (listening) {
      speech.current?.stop();
      setListening(false);
      return;
    }
    const recognition = new RecognitionClass();
    recognition.lang =
      document.querySelector<HTMLSelectElement>('[aria-label="Response language"]')?.value ===
      "Hindi"
        ? "hi-IN"
        : "en-US";
    recognition.onresult = (e) => {
      setText((t) => `${t} ${e.results[0]?.[0]?.transcript ?? ""}`.trim());
      input.current?.focus();
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => {
      setListening(false);
      toast.error("Microphone unavailable or permission denied.");
    };
    speech.current = recognition;
    recognition.start();
    setListening(true);
  }
  function exportChat(markdown = true) {
    const content = exportMessages(
      messages.map((m) => ({
        role: m.role,
        content: m.parts
          .filter((p) => p.type === "text")
          .map((p) => p.text)
          .join(""),
      })),
      markdown,
    );
    const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `NexaAI-conversation.${markdown ? "md" : "txt"}`;
    a.click();
    URL.revokeObjectURL(url);
  }
  const generating = status === "submitted" || status === "streaming";
  return (
    <>
      {messages.length === 0 ? (
        <section className="welcome">
          <div className="welcome-logo">
            <BrandMark large />
          </div>
          <div className="welcome-eyebrow">A LITTLE CURIOSITY GOES A LONG WAY</div>
          <h1>
            Big ideas start with <span>a conversation.</span>
          </h1>
          <p className="welcome-subtitle">
            Meet NexaAI, your thinking partner for whatever comes next.
            <br />
            Create, explore, and learn — in your own language.
          </p>
          <div className="suggestions">
            {suggestions.map((s) => (
              <Button
                key={s.title}
                variant="ghost"
                className="suggestion"
                onClick={() => {
                  setText(s.prompt);
                  input.current?.focus();
                }}
              >
                <span className="suggestion-icon">
                  <s.icon size={16} />
                </span>
                <strong>{s.title}</strong>
                <p>{s.description}</p>
              </Button>
            ))}
          </div>
          <div className="welcome-language">
            <Globe2 />
            Made for your language<span>·</span>English<span>·</span>हिन्दी<span>·</span>ଓଡ଼ିଆ
          </div>
        </section>
      ) : (
        <Conversation className="transcript">
          <ConversationContent className="transcript-content">
            {messages.map((m) => (
              <Message key={m.id} from={m.role}>
                {m.role === "assistant" && (
                  <div className="message-identity">
                    <BrandMark />
                    NexaAI
                  </div>
                )}
                <MessageContent className="message-content">
                  {m.parts.map((p, i) =>
                    p.type === "text" ? (
                      m.role === "assistant" ? (
                        <MessageResponse key={i} isAnimating={generating}>
                          {p.text}
                        </MessageResponse>
                      ) : (
                        <div key={i} className="whitespace-pre-wrap">
                          {p.text}
                        </div>
                      )
                    ) : null,
                  )}
                </MessageContent>
                {m.role === "assistant" && (
                  <MessageActions>
                    <MessageAction
                      tooltip="Copy response"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(
                            m.parts
                              .filter((p) => p.type === "text")
                              .map((p) => p.text)
                              .join(""),
                          );
                          toast.success("Copied to clipboard.");
                        } catch {
                          toast.error("Clipboard access unavailable.");
                        }
                      }}
                    >
                      <Copy />
                    </MessageAction>
                    {m.id === messages.at(-1)?.id && (
                      <MessageAction
                        tooltip="Regenerate response"
                        disabled={generating}
                        onClick={() => {
                          const last = [...messages].reverse().find((x) => x.role === "user");
                          const part = last?.parts.find((p) => p.type === "text");
                          if (part?.type === "text") void send(part.text, true);
                        }}
                      >
                        <RotateCcw />
                      </MessageAction>
                    )}
                  </MessageActions>
                )}
              </Message>
            ))}
            {status === "submitted" && (
              <div className="message-identity">
                <BrandMark />
                <Shimmer>Thinking…</Shimmer>
              </div>
            )}
          </ConversationContent>
          <ConversationScrollButton />
        </Conversation>
      )}
      <div className="composer-wrap">
        {messages.length > 0 && (
          <div className="mb-2 flex justify-end">
            <Button
              variant="ghost"
              size="icon-sm"
              title="Export Markdown"
              aria-label="Export Markdown"
              onClick={() => exportChat()}
            >
              <Download />
            </Button>
            <Button variant="ghost" size="sm" title="Export text" onClick={() => exportChat(false)}>
              TXT
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              title="Clear conversation"
              aria-label="Clear conversation"
              disabled={generating}
              onClick={async () => {
                if (!window.confirm("Clear all messages in this conversation?")) return;
                if (threadId) {
                  const r = await supabase.from("messages").delete().eq("thread_id", threadId);
                  if (r.error) {
                    toast.error("Messages could not be cleared.");
                    return;
                  }
                }
                setMessages([]);
              }}
            >
              <Trash2 />
            </Button>
          </div>
        )}
        {error && (
          <div className="inline-error" role="alert">
            {error}
            <Button
              variant="link"
              size="sm"
              onClick={() => {
                const last = [...messages].reverse().find((x) => x.role === "user");
                const p = last?.parts.find((p) => p.type === "text");
                if (p?.type === "text") void send(p.text, true);
              }}
            >
              Try again
            </Button>
          </div>
        )}
        {attachment && (
          <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
            <Paperclip size={13} />
            {attachment.name}
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Remove attachment"
              onClick={() => setAttachment(null)}
            >
              <X />
            </Button>
          </div>
        )}
        <PromptInput className="composer-form" onSubmit={() => send(text)}>
          <PromptInputTextarea
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={16000}
            placeholder="Ask anything, or let’s build something together…"
            aria-label="Message NexaAI"
          />
          <PromptInputFooter>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon-sm"
                title="Attach a text or code file"
                aria-label="Attach file"
                onClick={() => file.current?.click()}
                disabled={generating}
              >
                <Paperclip />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                title={listening ? "Stop microphone" : "Voice input"}
                aria-label={listening ? "Stop microphone" : "Voice input"}
                onClick={voice}
                disabled={generating}
              >
                <Mic className={listening ? "text-destructive" : ""} />
              </Button>
              <span className="composer-footer-label ml-2">
                <ShieldCheck size={12} />
                Your space. Your ideas.
              </span>
            </div>
            <div className="ml-auto flex items-center gap-3">
              {text.length > 0 && (
                <span className="text-xs text-muted-foreground">{text.length}/16000</span>
              )}
              <PromptInputSubmit
                status={status}
                disabled={!generating && !text.trim()}
                onStop={() => stop.current?.abort()}
              >
                {!generating && <ArrowUp />}
              </PromptInputSubmit>
            </div>
          </PromptInputFooter>
        </PromptInput>
        <input
          ref={file}
          type="file"
          accept=".txt,.md,.csv,.json,.js,.ts,.py,.html,.css"
          className="hidden"
          onChange={(e) => {
            void attach(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <p className="composer-disclaimer">
          NexaAI can make mistakes. Double-check important information.
        </p>
      </div>
      <Dialog open={auth} onOpenChange={setAuth}>
        <DialogContent>
          <DialogTitle className="sr-only">Create your NexaAI account</DialogTitle>
          <AuthForm
            onSuccess={() => {
              setAuth(false);
              input.current?.focus();
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
interface Recognition {
  lang: string;
  start: () => void;
  stop: () => void;
  onend: () => void;
  onerror: () => void;
  onresult: (event: {
    results: { [index: number]: { [index: number]: { transcript: string } } };
  }) => void;
}
