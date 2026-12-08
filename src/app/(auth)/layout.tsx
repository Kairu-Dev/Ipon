import { AUTH_STRINGS } from "@/locale/auth";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh w-full font-body-base antialiased bg-background text-on-background">
      {/* Left Panel: Branding / Atmospheric Horizon Hero */}
      <div className="hidden md:flex md:w-1/2 lg:w-5/12 bg-primary horizon-hero-card relative overflow-hidden flex-col justify-between p-12">
        {/* Original Geometric Horizon & Starlight Overlay (Zero External Copyrighted Assets) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 900"
          fill="none"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-25"
          preserveAspectRatio="xMidYMid slice"
        >
          <circle cx="480" cy="150" r="180" fill="currentColor" className="text-white/10" />
          <path
            d="M-60 660 Q 260 560 660 640"
            stroke="currentColor"
            strokeWidth="1.5"
            className="text-white/40"
          />
          <path
            d="M-60 720 Q 300 630 660 700"
            stroke="currentColor"
            strokeWidth="1"
            className="text-white/25"
          />
          <circle cx="460" cy="180" r="3" fill="#E8C995" />
          <path
            d="M460 166 L460 194 M446 180 L474 180"
            stroke="#E8C995"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>

        {/* Top Brand Mark */}
        <div className="relative z-10 flex items-center gap-2.5 text-white">
          <span
            className="material-symbols-outlined text-3xl"
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            wb_twilight
          </span>
          <span className="font-h2 text-h2 tracking-tight">{AUTH_STRINGS.BRAND_NAME}</span>
        </div>

        {/* Center Message */}
        <div className="relative z-10 flex flex-col gap-4">
          <h1 className="font-display keepsake-serif text-display text-white max-w-sm">
            {AUTH_STRINGS.HERO_TITLE}
          </h1>
          <p className="font-body-base text-body-base text-white/85 max-w-md">
            {AUTH_STRINGS.HERO_SUBTITLE}
          </p>
        </div>

        {/* Bottom Quote Card (Full tinted container, obeying Impeccable no-side-stripe law) */}
        <div className="relative z-10 rounded-2xl bg-black/15 border border-white/15 p-5 backdrop-blur-xs">
          <div className="flex flex-col gap-1.5 text-white/90">
            <span className="keepsake-serif text-body-sm italic">
              &quot;{AUTH_STRINGS.HERO_QUOTE}&quot;
            </span>
            <span className="font-label-xs text-label-xs text-white/75">
              {AUTH_STRINGS.HERO_QUOTE_AUTHOR}
            </span>
          </div>
        </div>
      </div>

      {/* Right Panel: Auth Forms */}
      <div className="w-full md:w-1/2 lg:w-7/12 flex flex-col items-center px-5 py-6 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] sm:p-10 md:p-12 bg-surface-container-lowest md:h-dvh md:overflow-y-auto overflow-x-clip">
        <div className="w-full max-w-md my-auto">
          {children}
        </div>
      </div>
    </div>
  );
}
