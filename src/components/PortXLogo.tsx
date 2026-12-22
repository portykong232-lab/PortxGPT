interface PortXLogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

export function PortXLogo({ size = 28, showWordmark = true, className = '' }: PortXLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 whitespace-nowrap ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="portx-grad" x1="2" y1="2" x2="34" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8B5CF6" />
            <stop offset="55%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#3B82F6" />
          </linearGradient>
          <linearGradient id="portx-inner" x1="10" y1="8" x2="26" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E0E7FF" />
            <stop offset="100%" stopColor="#93C5FD" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="32" height="32" rx="9" fill="url(#portx-grad)" fillOpacity="0.18" stroke="url(#portx-grad)" strokeWidth="1.75" />
        <path
          d="M11 11L25 25M25 11L11 25"
          stroke="url(#portx-grad)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx="18" cy="18" r="3.4" fill="#080A12" stroke="url(#portx-inner)" strokeWidth="2" />
      </svg>
      {showWordmark && (
        <span className="font-display text-lg font-semibold tracking-tight text-white">
          PortX<span className="bg-gradient-to-r from-[#A78BFA] to-[#60A5FA] bg-clip-text text-transparent">GPT</span>
        </span>
      )}
    </span>
  );
}
