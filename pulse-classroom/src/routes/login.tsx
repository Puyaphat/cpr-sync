import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthLayout, Field, PasswordInput } from "@/components/cpr/auth-ui";
import { SocialButtons } from "@/components/cpr/social-buttons";
import { useI18n } from "@/lib/i18n";
import { safeRedirect } from "@/lib/redirect";

export const Route = createFileRoute("/login")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string | undefined } => {
    const nextRedirect = safeRedirect(s["redirect"]);
    return nextRedirect !== undefined ? { redirect: nextRedirect } : {};
  },
  head: () => ({
    meta: [
      { title: "Sign in — CPR Sync" },
      { name: "description", content: "Sign in to continue your CPR training or manage your classroom." },
      { property: "og:title", content: "Sign in — CPR Sync" },
      { property: "og:description", content: "Sign in to continue your CPR training or manage your classroom." },
    ],
  }),
  component: Login,
});

function Login() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const { redirect } = Route.useSearch();
  const goNext = () => (redirect ? window.location.assign(redirect) : navigate({ to: "/home" }));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!email || !password) {
      toast.error(t("login.enterBoth"));
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) {
      toast.error(error.message === "Invalid login credentials" ? t("login.wrong") : error.message);
      return;
    }
    goNext();
  };

  const forgot = async (): Promise<void> => {
    if (!email) {
      toast.info(t("login.typeEmailFirst"));
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(t("login.resetSent"));
  };

  return (
    <AuthLayout
      headerTitle={t("login.header")}
      title={t("login.title")}
      subtitle={t("login.subtitle")}
      footer={
        <>
          {t("login.newHere")}{" "}
          <Link to="/register" search={redirect ? { redirect } : {}} className="font-bold text-primary">
            {t("login.create")}
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label={t("login.email")}>
          <div className="relative">
            <Mail className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input type="email" autoComplete="email" placeholder="you@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} className="pl-11" />
          </div>
        </Field>
        <Field label={t("login.password")}>
          <div className="relative">
            <Lock className="absolute left-4 top-1/2 z-10 size-4 -translate-y-1/2 text-muted-foreground" />
            <PasswordInput autoComplete="current-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} className="pl-11" />
          </div>
        </Field>
        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 font-medium">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 accent-primary" />
            {t("login.remember")}
          </label>
          <button type="button" onClick={forgot} className="font-semibold text-primary">
            {t("login.forgot")}
          </button>
        </div>
        <Button type="submit" size="xl" className="w-full" disabled={loading}>
          {loading ? t("login.submitting") : t("login.submit")}
        </Button>
      </form>
      <div className="mt-3">
        <SocialButtons onDone={goNext} />
      </div>
    </AuthLayout>
  );
}