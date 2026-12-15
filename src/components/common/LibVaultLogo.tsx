interface LibVaultLogoProps {
  size?: number;
  className?: string;
}

export function LibVaultLogo({ size = 32, className = '' }: LibVaultLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="10" className="fill-slate-900 dark:fill-slate-800" />
      <path
        d="M11 12.5C11 11.1193 12.1193 10 13.5 10H20V30H13.5C12.1193 30 11 28.8807 11 27.5V12.5Z"
        className="stroke-slate-200"
        strokeWidth="1.75"
      />
      <path
        d="M29 12.5C29 11.1193 27.8807 10 26.5 10H20V30H26.5C27.8807 30 29 28.8807 29 27.5V12.5Z"
        className="stroke-slate-200"
        strokeWidth="1.75"
      />
      <circle cx="20" cy="19.5" r="4" className="fill-slate-900 dark:fill-slate-800 stroke-amber-400" strokeWidth="1.75" />
      <path d="M20 21.5V24.5" className="stroke-amber-400" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}
