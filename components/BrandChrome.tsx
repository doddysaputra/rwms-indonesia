'use client';

import React from 'react';

export function GeometricStarWatermark({
  className = '',
  idSuffix = 'shared',
}: {
  className?: string;
  idSuffix?: string;
}) {
  const gradId = `bii-shared-grad-${idSuffix}`;
  return (
    <svg
      viewBox="0 0 400 400"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={gradId}
          x1="40"
          y1="200"
          x2="360"
          y2="200"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#859783" />
          <stop offset="48%" stopColor="#C8A27A" />
          <stop offset="100%" stopColor="#E4AE7E" />
        </linearGradient>
      </defs>
      <g stroke={`url(#${gradId})`} strokeWidth="4.5" strokeLinejoin="round">
        <rect x="82" y="82" width="236" height="236" rx="4" />
        <rect
          x="82"
          y="82"
          width="236"
          height="236"
          rx="4"
          transform="rotate(45 200 200)"
        />
      </g>
      <g
        stroke={`url(#${gradId})`}
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M135 135 C180 135, 220 180, 265 265" />
        <path d="M265 135 C265 180, 220 220, 135 265" />
        <path d="M135 265 C135 220, 180 180, 265 135" />
        <path d="M265 265 C220 265, 180 220, 135 135" />
      </g>
    </svg>
  );
}

export function GlobalCopyrightFooter({
  variant = 'light',
}: {
  variant?: 'light' | 'dark';
}) {
  const isDark = variant === 'dark';
  return (
    <footer
      className={`relative z-20 border-t py-4 text-center text-xs font-semibold backdrop-blur-sm ${
        isDark
          ? 'border-[#B87A68]/25 bg-[#2A1B14]/95 text-[#E8D8CE]'
          : 'border-[#B87A68]/20 bg-white/85 text-[#5C3D30]'
      }`}
    >
      <a
        href="https://www.linkedin.com/in/doddysaputra/"
        target="_blank"
        rel="noopener noreferrer"
        className={`font-bold underline transition ${
          isDark
            ? 'decoration-[#E2A97E] text-[#E2A97E] hover:text-white'
            : 'decoration-[#B87A68] text-[#3B261D] hover:text-[#B87A68]'
        }`}
      >
        Doddy Saputra Ismail
      </a>{' '}
      - 2026. All Rights Reserved.
    </footer>
  );
}