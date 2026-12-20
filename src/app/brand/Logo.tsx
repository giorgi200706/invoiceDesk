import { useId } from "react";

type LogoMarkProps = { size?: number; className?: string };

/** Receipt with a folded corner and a check, blue -> violet gradient. */
export function LogoMark({ size = 32, className }: LogoMarkProps) {
  const gid = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <defs>
        <linearGradient id={gid} x1="6" y1="2" x2="42" y2="46" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2563eb" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <path
        className="kv-mark-body"
        d="M12 4h17l9 9v28.5a2.5 2.5 0 0 1-2.5 2.5h-23.5A2.5 2.5 0 0 1 9.5 41.5V6.5A2.5 2.5 0 0 1 12 4Z"
        fill={`url(#${gid})`}
      />
      <path d="M29 4v7.5a1.5 1.5 0 0 0 1.5 1.5H38" fill="#fff" fillOpacity=".35" />
      <path
        className="kv-mark-check"
        d="M17 27.5l5 5 9.5-10.5"
        stroke="#fff"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
      />
    </svg>
  );
}

type LogoProps = {
  size?: number;
  tagline?: string;
  className?: string;
  /** Hide the wordmark (mark only). */
  markOnly?: boolean;
};

export function Logo({ size = 32, tagline, className = "", markOnly = false }: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} />
      {!markOnly && (
        <span className="flex flex-col leading-none">
          <span
            className="font-semibold tracking-tight text-slate-900 dark:text-white"
            style={{ fontSize: size * 0.62 }}
          >
            Invoice Desk
          </span>
          {/* a real space between the two lines: the link's name then reads "Invoice Desk <tagline>" */}
          {tagline && " "}
          {tagline && (
            <span className="mt-1 text-[11px] font-medium text-slate-600 dark:text-slate-400">
              {tagline}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
