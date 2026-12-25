import { useId } from 'react';

interface ScanMenuLogoProps {
  className?: string;
}

export function ScanMenuLogo({ className = 'w-8 h-8' }: ScanMenuLogoProps) {
  const gradientId = useId();
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      role="img"
      aria-label="ScanMenu"
      className={className}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#7C3AED" />
          <stop offset="1" stopColor="#4C1D95" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="23" fill={`url(#${gradientId})`} />
      <path
        d="M17 34V25a8 8 0 0 1 8-8h9M66 17h9a8 8 0 0 1 8 8v9M83 66v9a8 8 0 0 1-8 8h-9M34 83h-9a8 8 0 0 1-8-8v-9"
        fill="none"
        stroke="#fff"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M63 36C58 29 37 29 37 41C37 52 63 47 63 59C63 71 41 72 36 63"
        fill="none"
        stroke="#fff"
        strokeWidth="10"
        strokeLinecap="round"
      />
    </svg>
  );
}

