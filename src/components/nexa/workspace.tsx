import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Plus,
  Search,
  MessageSquare,
  Settings,
  LogOut,
  PanelLeft,
  Globe2,
  ChevronDown,
  Sun,
  Moon,
  MoreHorizontal,
  Pencil,
  Trash2,
  ArrowUpRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { workspaceData } from "@/lib/chat.functions";
import { languages } from "@/lib/chat-schema";
import { useAuth } from "./auth-context";
import { BrandMark } from "./brand";
import { AuthForm } from "./auth-form";
import { toast } from "sonner";
export function Workspace({ children, threadId }: { children: ReactNode; threadId?: string }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [auth, setAuth] = useState(false);
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const query = useQueryClient();
  const getWorkspace = useServerFn(workspaceData);
  const { data } = useQuery({
    queryKey: ["workspace", user?.id],
    queryFn: () => getWorkspace(),
    enabled: !!user,
  });
  const [guestLanguage, setGuestLanguage] = useState("auto");
  const [guestTheme, setGuestTheme] = useState("dark");
  const language = data?.profile.language ?? guestLanguage;
  const theme = data?.profile.theme ?? guestTheme;
  useEffect(() => {
    document.documentElement.dataset["theme"] = theme;
  }, [theme]);
  async function preference(field: "language" | "theme", value: string) {
    if (!user) {
      if (field === "language") setGuestLanguage(value);
      else setGuestTheme(value);
      return;
    }
    const result = await supabase
      .from("profiles")
      .update(field === "language" ? { language: value } : { theme: value })
      .eq("id", user.id);
    if (result.error) {
      toast.error("Preference could not be saved.");
      return;
    }
    void query.invalidateQueries({ queryKey: ["workspace"] });
  }
  async function newChat() {
    if (!user) {
      setAuth(true);
      return;
    }
    setOpen(false);
    await navigate({ to: "/" });
  }
  const name = data?.profile.display_name || user?.email?.split("@")[0] || "Your workspace";
  return (
    <div className="nexa-shell">
      {open && <div className="sidebar-scrim" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <Link to="/" className="brand" onClick={() => setOpen(false)}>
          <BrandMark />
          NexaAI<span className="brand-tag">BETA</span>
        </Link>
        <Button className="sidebar-new" onClick={newChat}>
          <Plus size={16} />
          New chat<span className="ml-auto opacity-60 text-xs">↗</span>
        </Button>
        <label className="sidebar-search">
          <Search />
          <input
            placeholder="Search conversations"
            aria-label="Search conversations"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <div className="history-heading">
          <span>Your conversations</span>
          <MessageSquare size={12} />
        </div>
        <div className="history-list">
          {data?.threads
            .filter((t) => t.title.toLowerCase().includes(search.toLowerCase()))
            .map((t) => (
              <div className={`history-row ${threadId === t.id ? "active" : ""}`} key={t.id}>
                <Link
                  className="history-link"
                  to="/chat/$threadId"
                  params={{ threadId: t.id }}
                  onClick={() => setOpen(false)}
                >
                  <MessageSquare />
                  <span>{t.title}</span>
                </Link>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon-sm" aria-label={`Options for ${t.title}`}>
                      <MoreHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={async () => {
                        const title = window.prompt("Rename conversation", t.title)?.trim();
                        if (!title) return;
                        const r = await supabase
                          .from("threads")
                          .update({ title: title.slice(0, 100) })
                          .eq("id", t.id);
                        if (r.error) toast.error("Rename failed.");
                        else void query.invalidateQueries({ queryKey: ["workspace"] });
                      }}
                    >
                      <Pencil />
                      Rename
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={async () => {
                        if (!window.confirm("Delete this conversation permanently?")) return;
                        const r = await supabase.from("threads").delete().eq("id", t.id);
                        if (r.error) {
                          toast.error("Delete failed.");
                          return;
                        }
                        void query.invalidateQueries({ queryKey: ["workspace"] });
                        if (t.id === threadId) void navigate({ to: "/" });
                      }}
                    >
                      <Trash2 />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ))}
          {(!data?.threads.length ||
            (search &&
              !data.threads.some((t) => t.title.toLowerCase().includes(search.toLowerCase())))) && (
            <p className="sidebar-empty">
              {search
                ? "No conversations found."
                : user
                  ? "Your next idea starts with a new chat."
                  : "Sign in to keep your conversations here."}
            </p>
          )}
        </div>
        <div className="sidebar-bottom">
          <Button
            variant="ghost"
            onClick={() => preference("theme", theme === "dark" ? "light" : "dark")}
          >
            {theme === "dark" ? <Sun /> : <Moon />}
            {theme === "dark" ? "Light appearance" : "Dark appearance"}
          </Button>
          {user ? (
            <Link to="/settings">
              <Settings size={16} />
              Settings
              <ArrowUpRight className="ml-auto" size={13} />
            </Link>
          ) : (
            <Button variant="ghost" onClick={() => setAuth(true)}>
              <Settings />
              Settings
            </Button>
          )}
          <div className="profile-row">
            <div className="profile-avatar">
              {user ? name.slice(0, 2).toUpperCase() : <MessageSquare size={16} />}
            </div>
            <div className="profile-detail">
              {name}
              <small>{user ? "Personal account" : "Make room for your ideas"}</small>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={user ? "Sign out" : "Sign in"}
              onClick={async () => {
                if (!user) {
                  setAuth(true);
                  return;
                }
                await supabase.auth.signOut();
                void navigate({ to: "/" });
              }}
            >
              {user ? <LogOut /> : <ArrowUpRight />}
            </Button>
          </div>
        </div>
      </aside>
      <main className="main-workspace">
        <header className="workspace-header">
          <div className="flex items-center gap-3">
            <Button
              className="mobile-menu"
              variant="ghost"
              size="icon"
              aria-label="Open navigation"
              onClick={() => setOpen(true)}
            >
              <PanelLeft />
            </Button>
            <div className="model-name">
              NexaAI
              <ChevronDown size={13} />
              <span>Intelligent</span>
            </div>
          </div>
          <div className="header-right">
            <label className="language-label">
              <Globe2 size={14} />
              <select
                aria-label="Response language"
                value={language}
                onChange={(e) => preference("language", e.target.value)}
              >
                {languages.map((l) => (
                  <option key={l} value={l}>
                    {l === "auto" ? "Auto language" : l}
                  </option>
                ))}
              </select>
            </label>
            {!user && (
              <Button size="sm" variant="outline" onClick={() => setAuth(true)}>
                Sign in
              </Button>
            )}
          </div>
        </header>
        {children}
      </main>
      <Dialog open={auth} onOpenChange={setAuth}>
        <DialogContent>
          <DialogTitle className="sr-only">Sign in to NexaAI</DialogTitle>
          <AuthForm onSuccess={() => setAuth(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
