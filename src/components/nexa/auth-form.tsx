import { useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { BrandMark } from "./brand";
import { toast } from "sonner";
export function AuthForm({ onSuccess }: { onSuccess?: () => void }) {
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password") ?? "");
    setBusy(true);
    setError("");
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        toast.success("Check your email for a password reset link.");
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: String(form.get("name") ?? "") },
          },
        });
        if (error) throw error;
        if (data.session) onSuccess?.();
        else toast.success("Check your email to confirm your account.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        onSuccess?.();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-panel">
      <div className="brand">
        <BrandMark />
        NexaAI
      </div>
      <h1>
        {mode === "signup"
          ? "Create your account"
          : mode === "forgot"
            ? "Reset your password"
            : "Welcome back"}
      </h1>
      <p>
        {mode === "signup"
          ? "A little curiosity. Endless possibilities."
          : mode === "forgot"
            ? "We’ll send a secure link to your email."
            : "Your ideas and conversations, all in one place."}
      </p>
      <form onSubmit={submit}>
        {mode === "signup" && (
          <label className="field">
            Display name
            <input name="name" required maxLength={60} autoComplete="name" />
          </label>
        )}
        <label className="field">
          Email address
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
          />
        </label>
        {mode !== "forgot" && (
          <label className="field">
            Password
            <input
              type="password"
              name="password"
              required
              minLength={8}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              placeholder="At least 8 characters"
            />
          </label>
        )}
        {error && (
          <div role="alert" className="inline-error">
            {error}
          </div>
        )}
        <Button className="w-full" type="submit" disabled={busy}>
          {busy
            ? "Please wait…"
            : mode === "signup"
              ? "Create account"
              : mode === "forgot"
                ? "Send reset link"
                : "Sign in"}
        </Button>
      </form>
      <div className="mt-4 flex justify-center gap-2">
        <Button
          variant="link"
          size="sm"
          onClick={() => {
            setError("");
            setMode(mode === "signup" ? "login" : "signup");
          }}
        >
          {mode === "signup" ? "Already have an account? Sign in" : "Create an account"}
        </Button>
        {mode === "login" && (
          <Button variant="link" size="sm" onClick={() => setMode("forgot")}>
            Forgot password?
          </Button>
        )}
      </div>
    </div>
  );
}
