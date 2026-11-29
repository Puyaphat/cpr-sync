import { useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { AppFrame, Logo, ScreenHeader } from "./shell";
import { cn } from "@/lib/utils";

export function AuthLayout({
  title,
  headerTitle,
  headerSubtitle,
  subtitle,
  children,
  footer,
  backTo = "/",
}: {
  title: string;
  headerTitle: string;
  headerSubtitle?: string | undefined;
  subtitle: ReactNode;
  children: ReactNode;
  footer?: ReactNode | undefined;
  backTo?: string | undefined;
}) {
  return (
    <AppFrame>
      <ScreenHeader
        title={headerTitle}
        {...(headerSubtitle !== undefined ? { subtitle: headerSubtitle } : {})}
        backTo={backTo}
      />
      <div className="flex flex-1 flex-col px-5 pb-8 pt-6 md:px-8">
        <Logo />
        <h2 className="mt-6 text-2xl font-extrabold tracking-tight">{title}</h2>
        <div className="mt-1 text-sm text-muted-foreground">{subtitle}</div>
        <div className="mt-6">{children}</div>
        {footer && <div className="mt-auto pt-8 text-center text-sm text-muted-foreground">{footer}</div>}
      </div>
    </AppFrame>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  children: ReactNode;
  className?: string | undefined;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 flex items-baseline justify-between text-xs font-bold">
        {label}
        {hint && <span className="font-medium text-muted-foreground">{hint}</span>}
      </span>
      {children}
      {error && <span className="mt-1 block text-xs font-semibold text-danger">{error}</span>}
    </label>
  );
}

export function PasswordInput(props: React.ComponentProps<typeof Input>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={show ? "text" : "password"} className={cn("pr-12", props.className)} />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
        className="absolute right-3 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:text-foreground"
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

export function GoogleIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}