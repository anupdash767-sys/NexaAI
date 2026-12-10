import { z } from "zod";
export const chatRequest = z.object({
  threadId: z.uuid(),
  text: z.string().trim().min(1).max(16000),
  regenerate: z.boolean().default(false),
});
export const languages = ["auto", "English", "Hindi", "Odia"] as const;
export function languageInstruction(language: string) {
  return language === "auto"
    ? "Reply in the language the user uses, including mixed-language requests."
    : `Reply in ${language} unless the user explicitly requests another language.`;
}
export function supportedAttachment(name: string, size: number) {
  return /\.(txt|md|csv|json|js|ts|py|html|css)$/i.test(name) && size <= 100000;
}
export function exportMessages(messages: { role: string; content: string }[], markdown: boolean) {
  return messages
    .map((m) => `${markdown ? "## " : ""}${m.role === "user" ? "You" : "NexaAI"}\n\n${m.content}`)
    .join("\n\n");
}
