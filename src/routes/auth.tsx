import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AuthForm } from "@/components/nexa/auth-form";
import { metadata } from "@/lib/metadata";
export const Route = createFileRoute("/auth")({
  head: () =>
    metadata(
      "Sign in",
      "Sign in or create a NexaAI account to save private conversations and personalize your assistant.",
    ),
  component: Auth,
});
function Auth() {
  const navigate = useNavigate();
  return (
    <main className="auth-page">
      <AuthForm onSuccess={() => navigate({ to: "/" })} />
    </main>
  );
}
