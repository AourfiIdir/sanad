import Link from "next/link";

/** Logo: a heart held up by open hands ("sanad" means support). Same drawing as public/brand/sanad-icon.svg. */
export function BrandMark({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 512 512" fill="none">
      <rect width="512" height="512" rx="128" fill="var(--color-primary)" />
      <g transform="translate(256 256) scale(1.12) translate(-256 -274)">
        <path
          d="M256 334C190 288 150 249 150 200C150 164 178 138 211 138C231 138 247 148 256 164C265 148 281 138 301 138C334 138 362 164 362 200C362 249 322 288 256 334Z"
          fill="#fff"
        />
        <path
          d="M98 262C92 262 88 268 90 275C112 356 178 410 256 410C334 410 400 356 422 275C424 268 420 262 414 262C409 262 405 265 402 270C370 332 317 368 256 368C195 368 142 332 110 270C107 265 103 262 98 262Z"
          fill="var(--color-apricot)"
        />
      </g>
    </svg>
  );
}

export function Brand() {
  return (
    <Link className="flex items-center gap-2.5 rounded-lg" href="/">
      <BrandMark className="h-9 w-9 shrink-0 md:h-10 md:w-10" />
      <span className="whitespace-nowrap text-xl font-bold tracking-tight text-on-surface md:text-2xl">
        Sanad
      </span>
    </Link>
  );
}
