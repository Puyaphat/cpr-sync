import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { GraduationCap, KeyRound, MailCheck, Stethoscope } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthLayout, Field, PasswordInput } from "@/components/cpr/auth-ui";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import { claimInstructorRole, stashPendingInstructorCode } from "@/lib/instructor";
import { safeRedirect } from "@/lib/redirect";

type Role = "trainee" | "instructor";

export const Route = createFileRoute("/register")({
  validateSearch: (s: Record<string, unknown>): { role?: Role | undefined; redirect?: string | undefined } => {
    const rawRole = s["role"];
    const role: Role | undefined = rawRole === "instructor" ? "instructor" : rawRole === "trainee" ? "trainee" : undefined;
    const redirect = safeRedirect(s["redirect"]);
    return {
      ...(role !== undefined ? { role } : {}),
      ...(redirect !== undefined ? { redirect } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Create account — CPR Sync" },
      { name: "description", content: "Register as a CPR trainee or instructor to practise, run classrooms and track assessments." },
      { property: "og:title", content: "Create account — CPR Sync" },
      { property: "og:description", content: "Register as a CPR trainee or instructor to practise, run classrooms and track assessments." },
    ],
  }),
  component: Register,
});

type Errors = Partial<Record<"name" | "email" | "institution" | "position" | "password" | "confirm" | "terms" | "invite", string>>;

function Register() {
  const search = Route.useSearch();
  const { t } = useI18n();
  const [role, setRole] = useState<Role>(search.role ?? "trainee");
  const [form, setForm] = useState({ name: "", email: "", institution: "", studentId: "", position: "", certificateNo: "", password: "", confirm: "", inviteCode: "" });
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const isInstructor = role === "instructor";

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const validate = () => {
    const e: Errors = {};
    if (form.name.trim().length < 2) e.name = t("reg.err.name");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) e.email = t("reg.err.email");
    if (!form.institution.trim()) e.institution = isInstructor ? t("reg.err.instInstitution") : t("reg.err.school");
    if (isInstructor && !form.position.trim()) e.position = t("reg.err.position");
    if (isInstructor && !form.inviteCode.trim()) e.invite = t("reg.err.invite");
    if (form.password.length < 6) e.password = t("reg.err.password");
    if (form.confirm !== form.password) e.confirm = t("reg.err.confirm");
    if (!terms) e.terms = t("reg.err.terms");
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev: React.FormEvent): Promise<void> => {
    ev.preventDefault();
    if (!validate()) return;
    setLoading(true);
    // NOTE: the requested role is intentionally NOT sent. Everyone signs up as a trainee;
    // instructor access is granted server-side only after a valid invite code (claim_instructor_role).
    const { data, error } = await supabase.auth.signUp({
      email: form.email.trim(),
      password: form.password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          full_name: form.name.trim(),
          institution: form.institution.trim(),
          ...(isInstructor
            ? { position: form.position.trim(), certificate_no: form.certificateNo.trim() }
            : { student_id: form.studentId.trim() }),
        },
      },
    });
    if (error) {
      setLoading(false);
      toast.error(error.message);
      return;
    }
    if (!data.session) {
      // Email confirmation is on: keep the code until the first sign-in.
      if (isInstructor) stashPendingInstructorCode(form.inviteCode);
      setLoading(false);
      setSentTo(form.email.trim());
      return;
    }
    let granted = false;
    if (isInstructor) {
      const res = await claimInstructorRole(form.inviteCode);
      granted = res === "ok";
      if (res === "ok") toast.success(t("reg.inviteOk"));
      else toast.error(res === "locked" ? t("reg.inviteLocked") : t("reg.inviteInvalid"));
    } else {
      toast.success(t("reg.created"));
    }
    setLoading(false);
    window.location.assign(search.redirect ?? (granted ? "/instructor" : "/home"));
  };

  if (sentTo) {
    return (
      <AuthLayout headerTitle={t("reg.header")} title={t("reg.checkEmail")} subtitle={t("reg.sentTo", { email: sentTo })} backTo="/register">
        <div className="rounded-3xl border border-border bg-card p-6 text-center shadow-card">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-success-soft text-success">
            <MailCheck className="size-7" />
          </span>
          <p className="mt-4 text-sm text-muted-foreground">
            {isInstructor ? t("reg.openLinkInstructor") : t("reg.openLink")}
          </p>
          <Button asChild size="lg" className="mt-5 w-full">
            <Link to="/login" search={search.redirect ? { redirect: search.redirect } : {}}>{t("reg.goSignIn")}</Link>
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      headerTitle={t("reg.header")}
      headerSubtitle={t("reg.step")}
      title={isInstructor ? t("reg.instructorTitle") : t("reg.traineeTitle")}
      subtitle={
        <span className="flex items-center gap-1.5">
          {isInstructor ? <Stethoscope className="size-4" /> : <GraduationCap className="size-4" />}
          {isInstructor ? t("reg.instructorSub") : t("reg.traineeSub")}
        </span>
      }
      footer={
        <>
          {t("reg.already")}{" "}
          <Link to="/login" search={search.redirect ? { redirect: search.redirect } : {}} className="font-bold text-primary">
            {t("reg.signIn")}
          </Link>
        </>
      }
    >
      <div role="tablist" aria-label={t("reg.accountType")} className="mb-5 grid grid-cols-2 gap-1 rounded-full bg-secondary p-1">
        {(
          [
            { value: "trainee", label: t("reg.trainee"), icon: GraduationCap },
            { value: "instructor", label: t("reg.instructor"), icon: Stethoscope },
          ] as const
        ).map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={role === value}
            onClick={() => {
              setRole(value);
              setErrors({});
            }}
            className={cn(
              "flex h-10 items-center justify-center gap-2 rounded-full text-sm font-bold transition",
              role === value ? "bg-card text-foreground shadow-card" : "text-muted-foreground",
            )}
          >
            <Icon className="size-4" />
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label={t("reg.fullName")} error={errors.name}>
          <Input placeholder="e.g. Somsak Jaidee" autoComplete="name" value={form.name} onChange={set("name")} aria-invalid={!!errors.name} />
        </Field>
        <Field label={t("reg.email")} error={errors.email}>
          <Input type="email" placeholder="you@gmail.com" autoComplete="email" value={form.email} onChange={set("email")} aria-invalid={!!errors.email} />
        </Field>
        {isInstructor ? (
          <>
            <Field label={t("reg.hospital")} error={errors.institution}>
              <Input placeholder="e.g. Walailak Hospital" value={form.institution} onChange={set("institution")} aria-invalid={!!errors.institution} />
            </Field>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label={t("reg.position")} error={errors.position}>
                <Input placeholder="e.g. Lecturer" value={form.position} onChange={set("position")} aria-invalid={!!errors.position} />
              </Field>
              <Field label={t("reg.cert")} hint={t("common.optional")}>
                <Input placeholder="e.g. BLS-TH-2026-0142" value={form.certificateNo} onChange={set("certificateNo")} />
              </Field>
            </div>
          </>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={t("reg.school")} error={errors.institution}>
              <Input placeholder="e.g. School of Informatics , Walailak University" value={form.institution} onChange={set("institution")} aria-invalid={!!errors.institution} />
            </Field>
            <Field label={t("reg.studentId")} hint={t("common.optional")}>
              <Input placeholder="e.g. 6512345" value={form.studentId} onChange={set("studentId")} />
            </Field>
          </div>
        )}
        {isInstructor && (
          <Field label={t("reg.inviteCode")} hint={t("reg.inviteHint")} error={errors.invite}>
            <div className="relative">
              <KeyRound className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={t("reg.invitePlaceholder")}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                value={form.inviteCode}
                onChange={set("inviteCode")}
                aria-invalid={!!errors.invite}
                className="pl-11 font-mono uppercase"
              />
            </div>
          </Field>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label={t("reg.password")} error={errors.password}>
            <PasswordInput placeholder="••••••" autoComplete="new-password" value={form.password} onChange={set("password")} aria-invalid={!!errors.password} />
          </Field>
          <Field label={t("reg.confirm")} error={errors.confirm}>
            <PasswordInput placeholder="••••••" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} aria-invalid={!!errors.confirm} />
          </Field>
        </div>
        <div>
          <label className="flex items-start gap-2.5 text-sm text-muted-foreground">
            <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-0.5 size-4 accent-primary" />
            <span>{t("reg.terms")}</span>
          </label>
          {errors.terms && <span className="mt-1 block text-xs font-semibold text-danger">{errors.terms}</span>}
        </div>
        <Button type="submit" size="xl" className="w-full" disabled={loading}>
          {loading ? t("reg.creating") : isInstructor ? t("reg.submitInstructor") : t("reg.submitTrainee")}
        </Button>
      </form>
    </AuthLayout>
  );
}