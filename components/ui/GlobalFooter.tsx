import React from 'react';

export default function GlobalFooter() {
  return (
    <footer className="relative z-10 border-t border-[#B87A68]/20 bg-white/85 py-4 text-center text-xs font-semibold text-[#5C3D30] backdrop-blur-sm print:hidden">
      <a
        href="[https://www.linkedin.com/in/doddysaputra/](https://www.linkedin.com/in/doddysaputra/)"
        target="_blank"
        rel="noopener noreferrer"
        className="font-bold text-[#3B261D] underline decoration-[#B87A68] underline-offset-2 transition hover:text-[#B87A68]"
      >
        Doddy Saputra Ismail
      </a>{' '}
      - 2026. All Rights Reserved.
    </footer>
  );
}