
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";

/** Top-down CPR mannequin with a hand-position target. pulse changes on every compression. */
export function Mannequin({
  pulse,
  depthOk,
  handOk = true,
  onPress,
  disabled,
  className,
}: {
  pulse: number;
  depthOk?: boolean | null;
  handOk?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const ring =
    depthOk == null
      ? "stroke-info"
      : depthOk
        ? "stroke-success"
        : "stroke-danger";

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        onClick={onPress}
        disabled={disabled}
        aria-label={t("prac.tapHint")}
        className={cn(
          "relative mx-auto block w-full max-w-[220px] sm:max-w-[240px] md:max-w-[280px] select-none touch-manipulation rounded-[2rem] outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed",
          className,
        )}
      >
        <svg viewBox="0 0 240 220" className="block h-auto w-full">
          {/* head */}
          <ellipse
            cx="120"
            cy="38"
            rx="30"
            ry="32"
            className="fill-mannequin stroke-mannequin-shade"
            strokeWidth="2"
          />
          <rect
            x="108"
            y="64"
            width="24"
            height="16"
            rx="6"
            className="fill-mannequin-shade"
          />

          {/* torso */}
          <path
            d="M40 92 Q40 78 60 78 L180 78 Q200 78 200 92 L206 196 Q206 212 190 212 L50 212 Q34 212 34 196 Z"
            className="fill-mannequin stroke-mannequin-shade"
            strokeWidth="2"
          />

          <path
            d="M120 86 L120 200"
            className="stroke-mannequin-shade"
            strokeWidth="1.5"
            strokeDasharray="4 5"
          />

          <circle cx="92" cy="104" r="4" className="fill-mannequin-shade" />
          <circle cx="148" cy="104" r="4" className="fill-mannequin-shade" />

          {/* target */}
          <g
            key={pulse}
            className={pulse > 0 ? "origin-center animate-compress" : undefined}
            style={{ transformBox: "fill-box" }}
          >
            <circle
              cx="120"
              cy="140"
              r="30"
              className={cn("fill-none transition-colors", ring)}
              strokeWidth="4"
              strokeDasharray={handOk ? undefined : "6 6"}
            />
            <circle cx="120" cy="140" r="18" className="fill-primary/85" />
            <path
              d="M111 140 h18 M120 131 v18"
              className="stroke-primary-foreground"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
        </svg>
      </button>

      {!disabled && (
        <p className="mt-2 text-center text-[11px] font-semibold text-muted-foreground">
          {t("prac.tapHint")}
        </p>
      )}
    </div>
  );
}