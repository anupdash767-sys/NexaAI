import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/nexa/brand";
import { metadata } from "@/lib/metadata";
import { toast } from "sonner";
export const Route = createFileRoute("/reset-password")({
  head: () => metadata("Reset password", "Securely choose a new password for your NexaAI account."),
  component: Reset,
});
function Reset() {
  const [valid, setValid] = useState(false);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    setValid(new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery");
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const password = String(new FormData(e.currentTarget).get("password"));
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) toast.error(error.message);
    else {
      toast.success("Password updated.");
      void navigate({ to: "/" });
    }
  }
  return (
    <main className="auth-page">
      <div className="auth-panel">
        <div className="brand">
          <BrandMark />
          NexaAI
        </div>
        <h1>Choose a new password</h1>
        {valid ? (
          <form onSubmit={submit}>
            <label className="field">
              New password
              <input
                name="password"
                type="password"
                minLength={8}
                required
                autoComplete="new-password"
              />
            </label>
            <Button className="w-full" type="submit" disabled={busy}>
              Update password
            </Button>
          </form>
        ) : (
          <>
            <p>This reset link is invalid or expired. Request a new link from sign in.</p>
            <Button className="w-full" onClick={() => navigate({ to: "/auth" })}>
              Back to sign in
            </Button>
          </>
        )}
      </div>
    </main>
  );
}
