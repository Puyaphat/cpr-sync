import type { ReactNode } from "react";
import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { ArrowLeft, BarChart3, ClipboardList, History, HeartPulse, Home, Moon, Sun, User, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { useApp } from "@/lib/app-store";
import { LangToggle, useI18n, type TKey } from "@/lib/i18n";

export function Logo({ light = false, className }: { light?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "grid size-10 place-items-center rounded-full",
          light ? "bg-navy-foreground text-danger" : "bg-primary text-primary-foreground",
        )}
      >
        <HeartPulse className="size-5" strokeWidth={2.4} />
      </span>
      <span className={cn("text-xl font-extrabold tracking-tight", light ? "text-navy-foreground" : "text-foreground")}>
        CPR <span className="text-info">Sync</span>
      </span>
    </div>
  );
}

export function ThemeToggle({ className }: { className?: string }) {
  const { prefs, toggleTheme } = useApp();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={prefs.theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      className={cn(
        "grid size-10 place-items-center rounded-full border border-border bg-card text-foreground shadow-sm transition hover:bg-secondary",
        className,
      )}
    >
      {prefs.theme === "dark" ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
    </button>
  );
}

/** Phone-style frame used by every screen. */
export function AppFrame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="min-h-dvh w-full bg-secondary md:py-4 lg:py-6">
      <main
        className={cn(
          "relative mx-auto flex min-h-dvh w-full flex-col bg-background md:min-h-[calc(100dvh-2rem)] md:max-w-4xl md:overflow-hidden md:rounded-3xl md:shadow-elevated lg:min-h-[calc(100dvh-3rem)] lg:max-w-6xl xl:max-w-7xl",
          className,
        )}
      >
        {children}
      </main>
    </div>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  back = true,
  backTo,
  right,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  backTo?: string;
  right?: ReactNode;
}) {
  const router = useRouter();
  const { t } = useI18n();
  return (
    <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-background/90 px-4 py-3 backdrop-blur">
      {back && (
        <button
          type="button"
          aria-label={t("common.back")}
          onClick={() => {
            if (backTo) router.navigate({ to: backTo });
            else if (window.history.length > 1) router.history.back();
            else router.navigate({ to: "/home" });
          }}
          className="grid size-10 shrink-0 place-items-center rounded-full border border-border bg-card shadow-sm transition hover:bg-secondary"
        >
          <ArrowLeft className="size-[18px]" />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[17px] font-bold leading-tight">{title}</h1>
        {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      {right}
      <LangToggle />
      <ThemeToggle />
    </header>
  );
}

export function ScreenBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex flex-1 flex-col gap-4 px-4 pb-28 pt-4 md:px-6", className)}>{children}</div>;
}

const traineeNav: { to: string; label: TKey; icon: typeof Home }[] = [
  { to: "/home", label: "nav.home", icon: Home },
  { to: "/practice", label: "nav.train", icon: HeartPulse },
  { to: "/history", label: "nav.history", icon: History },
  { to: "/profile", label: "nav.profile", icon: User },
];

const instructorNav: { to: string; label: TKey; icon: typeof Home }[] = [
  { to: "/instructor", label: "nav.classes", icon: Users },
  { to: "/assessment", label: "nav.assess", icon: BarChart3 },
  { to: "/practice", label: "nav.practice", icon: ClipboardList },
  { to: "/profile", label: "nav.profile", icon: User },
];

export function BottomNav() {
  const { user } = useApp();
  const { t } = useI18n();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const items = user?.role === "instructor" ? instructorNav : traineeNav;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-md md:absolute md:max-w-4xl lg:max-w-6xl xl:max-w-7xl">
      <div className="mx-3 mb-3 grid grid-cols-4 rounded-3xl border border-border bg-card/95 p-1.5 shadow-elevated backdrop-blur">
        {items.map(({ to, label, icon: Icon }) => {
          const active = path === to || path.startsWith(`${to}/`);
          return (
            <Link
              key={to}
              to={to}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-2xl py-2 text-[11px] font-semibold transition",
                active ? "bg-primary-soft text-accent-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-5" />
              {t(label)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function Screen({
  title,
  subtitle,
  back = true,
  backTo,
  right,
  nav = true,
  children,
  bodyClassName,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  backTo?: string;
  right?: ReactNode;
  nav?: boolean;
  children: ReactNode;
  bodyClassName?: string;
}) {
  return (
    <AppFrame>
      <ScreenHeader
        title={title}
        subtitle={subtitle ?? ""}
        back={back}
        {...(backTo ? { backTo } : {})}
        right={right}
      />
      <ScreenBody className={cn(!nav && "pb-8", bodyClassName)}>{children}</ScreenBody>
      {nav && <BottomNav />}
    </AppFrame>
  );
}

export function InstructorOnly({ children }: { children: ReactNode }) {
  const { user, ready } = useApp();
  const { t } = useI18n();
  if (!ready) return <div className="py-16 text-center text-sm text-muted-foreground">{t("common.loading")}</div>;
  if (user?.role !== "instructor") {
    return (
      <div className="rounded-3xl border border-border bg-card p-6 text-center shadow-card">
        <h3 className="font-bold">{t("inst.only")}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{t("inst.onlyText")}</p>
        <Link to="/profile" className="mt-4 inline-block text-sm font-bold text-primary">
          {t("inst.getAccess")}
        </Link>
      </div>
    );
  }
  return <>{children}</>;
}
