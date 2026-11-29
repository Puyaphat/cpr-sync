import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Activity, ArrowRight, BarChart3, Users } from "lucide-react";
import heroImage from "@/assets/cpr-hero.jpg";
import { Button } from "@/components/ui/button";
import { Logo, ThemeToggle } from "@/components/cpr/shell";
import { LangToggle, useI18n } from "@/lib/i18n";
import { useApp } from "@/lib/app-store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CPR Sync — Practice CPR in perfect rhythm" },
      { name: "description", content: "Real-time compression feedback, classroom drills and clear assessment for CPR trainees and instructors." },
      { property: "og:title", content: "CPR Sync — Practice CPR in perfect rhythm" },
      { property: "og:description", content: "Real-time compression feedback, classroom drills and clear assessment for CPR trainees and instructors." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Welcome,
});

function Welcome() {
  const { user, ready, startGuest } = useApp();
  const navigate = useNavigate();
  const handleGuest = () => {
    startGuest();
    navigate({ to: "/guest-practice" });
  };
  const { t } = useI18n();
  return (
    <div className="min-h-dvh bg-secondary md:flex md:items-center md:justify-center md:p-6">
      <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-hidden bg-gradient-hero text-navy-foreground md:min-h-0 md:max-w-5xl md:rounded-[2rem] md:shadow-elevated">
        <div className="flex items-center justify-between px-5 pt-6 md:px-8">
          <Logo light />
          <div className="flex items-center gap-2">
            <LangToggle className="border-navy-foreground/20 bg-navy-foreground/10 text-navy-foreground hover:bg-navy-foreground/20" />
            <ThemeToggle className="border-navy-foreground/20 bg-navy-foreground/10 text-navy-foreground hover:bg-navy-foreground/20" />
          </div>
        </div>

        <div className="flex flex-1 flex-col md:grid md:grid-cols-12 md:items-center md:gap-8 md:px-8 md:pb-8 md:pt-4">
          <div className="relative mx-5 mt-6 overflow-hidden rounded-[1.75rem] ring-1 ring-navy-foreground/15 md:col-span-6 md:mx-0 md:mt-0">
            <img
              src={heroImage}
              alt="Hands performing chest compressions on a CPR mannequin"
              width={1024}
              height={1024}
              className="aspect-[1/0.9] w-full object-cover md:aspect-[4/3] lg:aspect-[16/10]"
            />
            <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-navy/80 px-3 py-1.5 text-[11px] font-bold backdrop-blur">
              <span className="size-2 animate-pulse rounded-full bg-danger" /> {t("welcome.live")} · 110 cpm
            </div>
          </div>

          <div className="flex flex-1 flex-col px-6 pb-8 pt-7 md:col-span-6 md:px-0 md:pb-0 md:pt-0">
            <span className="w-fit rounded-full border border-navy-foreground/25 bg-navy-foreground/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-navy-foreground/90">
              {t("welcome.badge")}
            </span>
            <h1 className="mt-4 text-[2rem] font-extrabold leading-[1.1] tracking-tight lg:text-[2.4rem]">
              {t("welcome.tagline")}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-navy-foreground/75">
              {t("welcome.desc")}
            </p>
            <div className="mt-6 grid grid-cols-3 gap-2 text-center text-[11px] font-semibold text-navy-foreground/85">
              {[
                { icon: Activity, label: t("welcome.live") },
                { icon: Users, label: t("welcome.rooms") },
                { icon: BarChart3, label: t("welcome.assess") },
              ].map(({ icon: Icon, label }) => (
                <div key={label} className="rounded-2xl border border-navy-foreground/15 bg-navy-foreground/5 px-2 py-3">
                  <Icon className="mx-auto mb-1.5 size-5 text-info" />
                  {label}
                </div>
              ))}
            </div>
            <div className="mt-auto space-y-3 pt-8 md:mt-6 md:pt-0">
              {ready && user ? (
                <Button asChild variant="hero" size="xl" className="w-full">
                  <Link to="/home">
                    {t("welcome.continueAs", { name: user.name.split(" ")[0] ?? "" })} <ArrowRight />
                  </Link>
                </Button>
              ) : (
                <Button asChild variant="hero" size="xl" className="w-full">
                  <Link to="/register">
                    {t("welcome.start")} <ArrowRight />
                  </Link>
                </Button>
              )}
              <Button asChild variant="glass" size="xl" className="w-full">
                <Link to="/login">{t("welcome.haveAccount")}</Link>
              </Button>
              <Button
                variant="glass"
                size="xl"
                className="w-full"
                onClick={handleGuest}
              >
                {t("welcome.continueGuest")}
              </Button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}