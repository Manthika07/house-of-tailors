export default function BrandLogo({ size = 68, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="House of Tailors Logo"
    >
      <defs>
        <linearGradient id="hotGoldLogo" x1="15" y1="10" x2="85" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D7B15B" />
          <stop offset="45%" stopColor="#B88928" />
          <stop offset="100%" stopColor="#8F6514" />
        </linearGradient>
      </defs>

      {/* Outer circular ring */}
      <circle
        cx="50"
        cy="50"
        r="43"
        stroke="url(#hotGoldLogo)"
        strokeWidth="6.5"
      />

      {/* Inner monogram: H / T stylized pillars */}
      <path
        d="M32 23.5V76.5M68 23.5V76.5"
        stroke="url(#hotGoldLogo)"
        strokeWidth="8.5"
        strokeLinecap="butt"
      />
      {/* Horizontal crossbar */}
      <rect x="31" y="44" width="38" height="8" fill="url(#hotGoldLogo)" />
      {/* Center lower stem */}
      <rect x="46" y="44" width="8" height="36" fill="url(#hotGoldLogo)" />
      {/* Subtle top-center notch */}
      <rect x="46" y="16" width="8" height="12" fill="url(#hotGoldLogo)" />
    </svg>
  );
}
