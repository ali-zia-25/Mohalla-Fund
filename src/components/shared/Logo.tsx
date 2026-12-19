import React from 'react';
import { cn } from '../../utils/format';

interface LogoProps {
  variant?: 'light' | 'dark';
  collapsed?: boolean;
  className?: string;
}

export function Logo({ variant = 'dark', collapsed = false, className }: LogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        width="34"
        height="34"
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="40"
          height="40"
          rx="10"
          fill={variant === 'light' ? '#1B604B' : '#123D32'}
        />
        <path
          d="M9 21.5L20 11L31 21.5"
          stroke="#D6B36A"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M12.5 19.5V28.5C12.5 29.0523 12.9477 29.5 13.5 29.5H26.5C27.0523 29.5 27.5 29.0523 27.5 28.5V19.5"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M17.5 29.5V23.5C17.5 22.9477 17.9477 22.5 18.5 22.5H21.5C22.0523 22.5 22.5 22.9477 22.5 23.5V29.5"
          stroke="#E8F3ED"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="20" cy="17.2" r="2" fill="#D6B36A" />
      </svg>
      {!collapsed && (
        <span className="flex flex-col leading-none">
          <span
            className={cn(
              'font-heading text-[17px] font-bold tracking-tight',
              variant === 'light' ? 'text-white' : 'text-civic-forest',
            )}
          >
            Mohalla<span className={variant === 'light' ? 'text-civic-gold' : 'text-civic-emerald'}>Fund</span>
          </span>
          <span
            className={cn(
              'text-[10px] font-medium tracking-wide mt-0.5',
              variant === 'light' ? 'text-emerald-100/80' : 'text-civic-muted',
            )}
          >
            Model Town Pilot
          </span>
        </span>
      )}
    </span>
  );
}
