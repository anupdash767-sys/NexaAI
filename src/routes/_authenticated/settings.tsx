import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { workspaceData } from "@/lib/chat.functions";
import { Workspace } from "@/components/nexa/workspace";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { languages } from "@/lib/chat-schema";
import { metadata } from "@/lib/metadata";
import { toast } from "sonner";
const options = queryOptions({ queryKey: ["settings"], queryFn: () => workspaceData() });
export const Route = createFileRoute("/_authenticated/settings")({
  head: () =>
    metadata(
      "Settings",
      "Manage your NexaAI profile, preferred language, appearance, and account security.",
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(options),
  component: Settings,
});
function Settings() {
  const { data } = useSuspenseQuery(options);
  const query = useQueryClient();
  const [name, setName] = useState(data.profile.display_name);
  const [busy, setBusy] = useState(false);
  async function save(field: "display_name" | "language" | "theme", value: string) {
    const { error } = await supabase
      .from("profiles")
      .update(
        field === "language"
          ? { language: value }
          : field === "theme"
            ? { theme: value }
            : { display_name: value },
      )
      .eq("id", data.profile.id);
    if (error) toast.error("Settings could not be saved.");
    else {
      toast.success("Settings saved.");
      void query.invalidateQueries({ queryKey: ["workspace"] });
      void query.invalidateQueries({ queryKey: ["settings"] });
    }
  }
  async function password(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const form = new FormData(e.currentTarget);
    const { error } = await supabase.auth.updateUser({
      password: String(form.get("new")),
      current_password: String(form.get("current")),
    });
    setBusy(false);
    if (error) toast.error(error.message);
    else {
      toast.success("Password changed.");
    }
  }
  return (
    <Workspace>
      <section className="settings-page">
        <h1>Settings</h1>
        <p className="text-sm text-muted-foreground">Make NexaAI feel like you.</p>
        <section className="settings-section">
          <h2>Personal profile</h2>
          <label className="field">
            Display name
            <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </label>
          <Button onClick={() => save("display_name", name.trim())}>Save profile</Button>
        </section>
        <section className="settings-section">
          <h2>Your preferences</h2>
          <div className="settings-row">
            <span>Response language</span>
            <select
              value={data.profile.language}
              onChange={(e) => save("language", e.target.value)}
            >
              {languages.map((l) => (
                <option key={l} value={l}>
                  {l === "auto" ? "Match my message" : l}
                </option>
              ))}
            </select>
          </div>
          <div className="settings-row">
            <span>Appearance</span>
            <select value={data.profile.theme} onChange={(e) => save("theme", e.target.value)}>
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </select>
          </div>
        </section>
        <section className="settings-section">
          <h2>Account security</h2>
          <form onSubmit={password}>
            <label className="field">
              Current password
              <input type="password" name="current" autoComplete="current-password" required />
            </label>
            <label className="field">
              New password
              <input
                type="password"
                name="new"
                autoComplete="new-password"
                required
                minLength={8}
              />
            </label>
            <Button type="submit" variant="outline" disabled={busy}>
              Change password
            </Button>
          </form>
        </section>
        <section className="settings-section">
          <h2>Conversation privacy</h2>
          <p>
            Your saved conversations are private to your account. Export or delete individual
            conversations from your workspace.
          </p>
        </section>
      </section>
    </Workspace>
  );
}
