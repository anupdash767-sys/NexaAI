import { describe, it, expect } from "vitest";
import {
  languageInstruction,
  supportedAttachment,
  chatRequest,
  exportMessages,
} from "@/lib/chat-schema";
describe("NexaAI behavior", () => {
  it("supports English, Hindi and Odia instructions", () => {
    for (const l of ["English", "Hindi", "Odia"])
      expect(languageInstruction(l)).toContain(`Reply in ${l}`);
  });
  it("rejects empty requests and invalid thread IDs", () => {
    expect(chatRequest.safeParse({ threadId: "other", text: "" }).success).toBe(false);
  });
  it("accepts text files but rejects executable and oversized attachments", () => {
    expect(supportedAttachment("notes.txt", 100)).toBe(true);
    expect(supportedAttachment("malware.exe", 100)).toBe(false);
    expect(supportedAttachment("notes.txt", 100001)).toBe(false);
  });
  it("exports both user and assistant messages", () => {
    expect(
      exportMessages(
        [
          { role: "user", content: "Hello" },
          { role: "assistant", content: "Hi" },
        ],
        true,
      ),
    ).toBe("## You\n\nHello\n\n## NexaAI\n\nHi");
  });
});
