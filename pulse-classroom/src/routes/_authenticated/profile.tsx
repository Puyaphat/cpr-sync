import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Screen } from "@/components/cpr/shell";
import { Field } from "@/components/cpr/auth-ui";
import { Card, Initials, Pill, SectionTitle } from "@/components/cpr/widgets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useApp } from "@/lib/app-store";
import { useI18n } from "@/lib/i18n";
import { claimInstructorRole } from "@/lib/instructor";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Profile — CPR Sync" }] }),
  component: Profile,
});

function Profile() {
  const { user, prefs, setSettings, toggleTheme, updateProfile, refresh, signOut } = useApp();
  const { t, lang, setLang } = useI18n();
  const navigate = useNavigate();
  const isInstructor = user?.role === "instructor";

  const [form, setForm] = useState({ name: "", institution: "", studentId: "", position: "", certificateNo: "" });
  useEffect(() => {
    if (user) setForm({ name: user.name, institution: user.institution, studentId: user.studentId ?? "", position: user.position ?? "", certificateNo: user.certificateNo ?? "" });
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const [saving, setSaving] = useState(false);

  const [code, setCode] = useState("");
  const [claiming, setClaiming] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile(form);
      toast.success(t("prof.saved"));
    } catch {
      toast.error(t("common.errorGeneric"));
    }
    setSaving(false);
  };

  const claim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setClaiming(true);
    const res = await claimInstructorRole(code);
    setClaiming(false);
    if (res === "ok") {
      toast.success(t("reg.inviteOk"));
      await refresh();
      navigate({ to: "/instructor" });
    } else toast.error(res === "locked" ? t("reg.inviteLocked") : res === "invalid" ? t("prof.invalidCode") : t("common.errorGeneric"));
  };

  return (
    <Screen title={t("prof.title")} back={false}>
      <Card className="flex items-center gap-4">
        <Initials name={user?.name ?? ""} className="size-14 text-lg" />
        <div className="min-w-0 flex-1">
          <div className="truncate font-bold">{user?.name}</div>
          <div className="truncate text-xs text-muted-foreground">{user?.email}</div>
        </div>
        <Pill tone={isInstructor ? "info" : "primary"}>{isInstructor ? t("home.instructor") : t("home.trainee")}</Pill>
      </Card>

      {!isInstructor && (
        <Card className="space-y-3">
          <SectionTitle title={t("prof.becomeInstructor")} />
          <p className="text-sm text-muted-foreground">{t("prof.becomeInstructorText")}</p>
          <form onSubmit={claim} className="space-y-3">
            <div className="relative">
              <KeyRound className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder={t("reg.invitePlaceholder")} autoComplete="off" autoCapitalize="characters" spellCheck={false} className="pl-11 font-mono uppercase" />
            </div>
            <Button type="submit" className="w-full" disabled={claiming || !code.trim()}>
              <ShieldCheck /> {claiming ? t("prof.activating") : t("prof.activate")}
            </Button>
          </form>
        </Card>
      )}

      <Card>
        <form onSubmit={save} className="space-y-4">
          <SectionTitle title={t("prof.edit")} />
          <Field label={t("prof.name")}>
            <Input value={form.name} onChange={set("name")} />
          </Field>
          <Field label={t("prof.institution")}>
            <Input value={form.institution} onChange={set("institution")} />
          </Field>
          {isInstructor ? (
            <div className="grid gap-4 md:grid-cols-2">
              <Field label={t("prof.position")}>
                <Input value={form.position} onChange={set("position")} />
              </Field>
              <Field label={t("prof.cert")}>
                <Input value={form.certificateNo} onChange={set("certificateNo")} />
              </Field>
            </div>
          ) : (
            <Field label={t("prof.studentId")}>
              <Input value={form.studentId} onChange={set("studentId")} />
            </Field>
          )}
          <Button type="submit" className="w-full" disabled={saving}>
            {t("common.save")}
          </Button>
        </form>
      </Card>

      <Card className="space-y-4">
        <SectionTitle title={t("prof.prefs")} />
        <div className="flex items-center justify-between text-sm font-medium">
          {t("common.language")}
          <div role="radiogroup" className="grid grid-cols-2 gap-1 rounded-full bg-secondary p-1">
            {(["th", "en"] as const).map((l) => (
              <button key={l} type="button" role="radio" aria-checked={lang === l} onClick={() => setLang(l)} className={`rounded-full px-4 py-1.5 text-xs font-bold ${lang === l ? "bg-card shadow-card" : "text-muted-foreground"}`}>
                {l === "th" ? "ไทย" : "English"}
              </button>
            ))}
          </div>
        </div>
        <label className="flex items-center justify-between text-sm font-medium">
          {t("common.darkMode")}
          <Switch checked={prefs.theme === "dark"} onCheckedChange={toggleTheme} />
        </label>
        <label className="flex items-center justify-between text-sm font-medium">
          {t("prof.sound")}
          <Switch checked={prefs.settings.sound} onCheckedChange={(v) => setSettings({ sound: v })} />
        </label>
        <label className="flex items-center justify-between text-sm font-medium">
          {t("prof.haptics")}
          <Switch checked={prefs.settings.haptics} onCheckedChange={(v) => setSettings({ haptics: v })} />
        </label>
        <label className="flex items-center justify-between text-sm font-medium">
          {t("prof.autoDemo")}
          <Switch checked={prefs.settings.autoDemo} onCheckedChange={(v) => setSettings({ autoDemo: v })} />
        </label>
      </Card>

      <Button
        variant="outline"
        size="lg"
        onClick={async () => {
          await signOut();
          navigate({ to: "/" });
        }}
      >
        <LogOut /> {t("common.signOut")}
      </Button>
    </Screen>
  );
}
