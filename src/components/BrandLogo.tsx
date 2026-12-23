export function BrandLogo() {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center shadow-[0_0_16px_rgba(37,99,235,0.45)] shrink-0">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4 17L9 9L13 13.5L20 6"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M15 6H20V11"
            stroke="#86EFAC"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <div className="leading-none">
        <span className="font-display text-[15px] font-extrabold tracking-tight text-white whitespace-nowrap">
          MIR AI <span className="text-blue-400">SIGNAL PRO</span>
        </span>
      </div>
    </div>
  );
}
