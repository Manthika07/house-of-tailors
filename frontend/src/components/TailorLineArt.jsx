export default function TailorLineArt() {
  return (
    <svg
      className="tailor-line-art"
      viewBox="0 0 220 760"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="goldStroke" x1="0" y1="0" x2="220" y2="760" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D8B35A" stopOpacity="0.85" />
          <stop offset="50%" stopColor="#B88928" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#9C711B" stopOpacity="0.55" />
        </linearGradient>
      </defs>

      {/* Top-right Mannequin / Dress Form */}
      <g stroke="url(#goldStroke)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        {/* Finial cap */}
        <path d="M138 66 C138 60, 146 60, 146 66 L144 74 L140 74 Z" />
        <rect x="136" y="74" width="12" height="5" rx="1.5" />
        {/* Neck */}
        <path d="M134 79 L132 95 L152 95 L150 79" />
        {/* Torso outline */}
        <path d="M132 95 C118 102, 102 108, 95 122 C90 133, 92 152, 99 170 C105 186, 109 196, 107 210 C105 224, 96 244, 94 268 C93 276, 98 281, 108 283 L176 283 C186 281, 191 276, 190 268 C188 244, 179 224, 177 210 C175 196, 179 186, 185 170 C192 152, 194 133, 189 122 C182 108, 166 102, 152 95 Z" />

        {/* Vertical & horizontal tailor seam lines (dashed) */}
        <line x1="142" y1="95" x2="142" y2="283" strokeDasharray="5 4" />
        <path d="M120 101 C116 140, 120 185, 118 283" strokeDasharray="5 4" />
        <path d="M164 101 C168 140, 164 185, 166 283" strokeDasharray="5 4" />
        <path d="M96 146 Q142 156 188 146" strokeDasharray="5 4" />
        <path d="M107 206 Q142 213 177 206" strokeDasharray="5 4" />
        <path d="M96 254 Q142 262 188 254" strokeDasharray="5 4" />

        {/* Stand pole */}
        <line x1="142" y1="283" x2="142" y2="545" strokeWidth="1.8" />
      </g>

      {/* Bottom-right Thread Spool & Needle */}
      <g stroke="url(#goldStroke)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        {/* Spool top & bottom flanges */}
        <ellipse cx="122" cy="548" rx="22" ry="6" />
        <path d="M100 548 L100 554 C100 557.3, 109.8 560, 122 560 C134.2 560, 144 557.3, 144 554 L144 548" />
        <ellipse cx="122" cy="608" rx="22" ry="6" />
        <path d="M100 608 L100 614 C100 617.3, 109.8 620, 122 620 C134.2 620, 144 617.3, 144 614 L144 608" />

        {/* Spool core & thread lines */}
        <line x1="104" y1="559" x2="104" y2="606" />
        <line x1="140" y1="559" x2="140" y2="606" />
        <path d="M104 567 Q122 571 140 567" strokeOpacity="0.7" />
        <path d="M104 575 Q122 579 140 575" strokeOpacity="0.7" />
        <path d="M104 583 Q122 587 140 583" strokeOpacity="0.7" />
        <path d="M104 591 Q122 595 140 591" strokeOpacity="0.7" />
        <path d="M104 599 Q122 603 140 599" strokeOpacity="0.7" />

        {/* Sewing Needle */}
        <path
          d="M178 552 L144 646 L142 652 L146 647 L180 553 C181 550, 179 549, 178 552 Z"
          fill="url(#goldStroke)"
          fillOpacity="0.2"
        />
        <ellipse cx="177.5" cy="554.5" rx="1.2" ry="2.6" transform="rotate(20 177.5 554.5)" />

        {/* Trailing dashed stitch thread */}
        <path
          d="M178 554 C204 575, 198 635, 144 662 C98 685, 58 712, 22 752"
          strokeDasharray="6 6"
          strokeWidth="1.4"
        />
      </g>
    </svg>
  );
}
