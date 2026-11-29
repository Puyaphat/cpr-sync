import { useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Screen } from "@/components/cpr/shell";
import { Card } from "@/components/cpr/widgets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/join")({
  // /join?code=123456 comes from the QR code on the instructor's Monitor screen.
  validateSearch: (s: Record<string, unknown>): { code?: string | undefined } => {
    // TanStack Router JSON-parses search values, so "482915" arrives as a number.
    const rawCode = s["code"];
    const parsedCode =
      typeof rawCode === "string" || typeof rawCode === "number"
        ? String(rawCode).replace(/\W/g, "").slice(0, 6)
        : undefined;
    return parsedCode !== undefined ? { code: parsedCode } : {};
  },
  head: () => ({ meta: [{ title: "Join classroom — CPR Sync" }] }),
  component: Join,
});

function Join() {
  const search = Route.useSearch();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [code, setCode] = useState(search.code ?? "");
  const [loading, setLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => input.current?.focus(), []);

  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    const clean = code.trim().toUpperCase();
    if (clean.length !== 6) {
      toast.error(t("join.invalid"));
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.rpc("join_classroom", { _code: clean });
    setLoading(false);
    if (error || !data) {
      const m = error?.message ?? "";
      toast.error(m.includes("not found") ? t("join.notFound") : m.includes("ended") ? t("join.ended") : t("common.errorGeneric"));
      return;
    }
    navigate({ to: "/room/$roomId", params: { roomId: data } });
  };

  return (
    <Screen title={t("join.title")} subtitle={t("join.subtitle")} back={false}>
      <Card className="mt-2 space-y-4 p-6 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-primary-soft text-accent-foreground">
          <KeyRound className="size-7" />
        </span>
        <form onSubmit={submit} className="space-y-4">
          <label className="block">
            <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("join.label")}</span>
            <Input
              ref={input}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\W/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              placeholder="000000"
              className="h-16 text-center font-mono text-3xl font-bold tracking-[0.4em]"
            />
          </label>
          <Button type="submit" size="xl" className="w-full" disabled={loading || code.length !== 6}>
            {loading ? t("join.joining") : t("join.submit")}
          </Button>
        </form>
        <p className="text-xs text-muted-foreground">{t("join.hint")}</p>
      </Card>
    </Screen>
  );
}