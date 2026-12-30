import BrandLogo from '../../../components/BrandLogo';

// Deterministic hash-based visual matrix from opaque verification token (NO customer PII inside!)
function TokenQrSvg({ token = 'hot_token', size = 68, fg = '#171717', bg = '#FFFFFF' }) {
  const N = 21;
  const grid = Array.from({ length: N }, () => Array(N).fill(false));

  const drawFinder = (r0, c0) => {
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = border || inner;
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, N - 7);
  drawFinder(N - 7, 0);

  let h = 2166136261;
  const s = String(token || 'hot_token');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  for (let r = 0; r < N; r += 1) {
    for (let c = 0; c < N; c += 1) {
      const inTL = r < 8 && c < 8;
      const inTR = r < 8 && c >= N - 8;
      const inBL = r >= N - 8 && c < 8;
      if (inTL || inTR || inBL) continue;
      if (r === 6 || c === 6) {
        grid[r][c] = (r + c) % 2 === 0;
        continue;
      }
      h ^= (r * 31 + c * 17);
      h = Math.imul(h, 16777619);
      grid[r][c] = ((h >>> 0) & 3) !== 0 && ((h >>> 2) & 1) === 1;
    }
  }

  return (
    <svg width={size} height={size} viewBox={`0 0 ${N + 2} ${N + 2}`} style={{ borderRadius: 6, background: bg, display: 'block', padding: 2 }}>
      <rect width={N + 2} height={N + 2} fill={bg} />
      {grid.map((row, r) => row.map((on, c) => (on ? <rect key={`${r}-${c}`} x={c + 1} y={r + 1} width={1} height={1} fill={fg} /> : null)))}
    </svg>
  );
}

// Crisp Code-128 style visual barcode bars
function TokenBarcodeSvg({ value = 'HOT00001001', width = 200, height = 34, color = '#FFFFFF' }) {
  const s = String(value || 'HOT00001001');
  const bars = [];
  let x = 2;
  for (let i = 0; i < s.length; i += 1) {
    const code = s.charCodeAt(i);
    for (let b = 0; b < 4; b += 1) {
      const w = ((code >> b) & 1) ? 2.4 : 1.2;
      if (b % 2 === 0) bars.push({ x, w });
      x += w + 1.1;
    }
  }
  return (
    <svg viewBox={`0 0 ${Math.max(x + 2, 120)} ${height}`} width={width} height={height} style={{ display: 'block' }}>
      {bars.map((bar, i) => <rect key={i} x={bar.x} y={0} width={bar.w} height={height} fill={color} />)}
    </svg>
  );
}

export const CARD_THEME_PRESETS = {
  silver: { bgPrimary: '#2B3036', bgSecondary: '#58606A', accentColor: '#E5E7EB', textColor: '#FFFFFF' },
  gold: { bgPrimary: '#171717', bgSecondary: '#3E2F15', accentColor: '#C49A3A', textColor: '#FFFFFF' },
  platinum: { bgPrimary: '#161C22', bgSecondary: '#3D4854', accentColor: '#E2E8F0', textColor: '#FFFFFF' },
  vip: { bgPrimary: '#090909', bgSecondary: '#4B3511', accentColor: '#F0C95A', textColor: '#FFFFFF' },
};

export const STATUS_COLORS = {
  Active: '#22C55E',
  'Expiring Soon': '#F59E0B',
  Draft: '#94A3B8',
  'Pending Approval': '#EAB308',
  Expired: '#EF4444',
  Suspended: '#F97316',
  Lost: '#EF4444',
  Stolen: '#DC2626',
  Replaced: '#64748B',
  Revoked: '#991B1B',
};

/**
 * Unified House of Tailors Luxury Membership Card Component.
 * Supports Front/Back, Landscape/Portrait, Physical/Digital/Print modes,
 * opaque token QR code, and barcode. Zero customer PII embedded in QR.
 */
export default function CardVisual({
  card = {},
  design = {},
  side = 'front',
  mode = 'physical', // physical | digital | print
}) {
  const bg1 = design.bgPrimary || design.bg_primary || '#171717';
  const bg2 = design.bgSecondary || design.bg_secondary || '#3E2F15';
  const accent = design.accentColor || design.accent_color || '#C49A3A';
  const textCol = design.textColor || design.text_color || '#FFFFFF';
  const font = design.fontFamily || design.font_family || 'Montserrat, sans-serif';
  const orientation = design.orientation || 'landscape';
  const isPortrait = orientation === 'portrait' || mode === 'digital';
  const showPhoto = Boolean(design.showPhoto ?? design.show_photo);
  const showQr = design.showQr !== undefined ? Boolean(design.showQr) : design.show_qr !== 0;
  const showBarcode = design.showBarcode !== undefined ? Boolean(design.showBarcode) : design.show_barcode !== 0;
  const showExpiry = design.showExpiry !== undefined ? Boolean(design.showExpiry) : design.show_expiry !== 0;
  const showBenefits = design.showBenefits !== undefined ? Boolean(design.showBenefits) : design.show_benefits !== 0;
  const tagline = design.frontTagline || design.front_tagline || 'ESTABLISHED SINCE 1977';
  const terms = design.backTerms || design.back_terms || 'Property of House of Tailors (Pvt) Ltd, Sri Lanka. Non-transferable. Verify securely via opaque token.';
  const logoUrl = design.logoDataUrl || design.logo_data_url || '';
  const bgImg = design.bgImageUrl || design.bg_image_url || '';

  const holderName = card.holder_name || card.holderName || 'Example Customer';
  const memberNo = card.member_no || card.memberNo || 'HOT-MB-000101';
  const cardNo = card.card_no || card.cardNo || 'CRD-1001';
  const tierName = card.tier_name || card.tierName || 'Gold';
  const cardTypeName = card.card_type_name || card.cardTypeName || 'Premium Physical Card';
  const validUntil = card.valid_until || card.validUntil || '2027-12-31';
  const issuedDate = card.issued_date || card.issuedDate || '2026-12-30';
  const status = card.status || 'Active';
  const token = card.verification_token || card.verificationToken || 'hot_preview_opaque_token';
  const barcode = card.barcode_value || card.barcodeValue || 'HOT00001001';
  const statusColor = STATUS_COLORS[status] || '#22C55E';

  const cardWidth = mode === 'digital' ? 310 : isPortrait ? 270 : 410;
  const minHeight = mode === 'digital' ? 470 : isPortrait ? 410 : 246;

  const baseStyle = {
    width: '100%',
    maxWidth: cardWidth,
    minHeight,
    borderRadius: mode === 'print' ? 10 : 18,
    background: bgImg ? `linear-gradient(135deg, rgba(15,15,15,0.82), rgba(15,15,15,0.68)), url(${bgImg}) center/cover` : `linear-gradient(135deg, ${bg1} 0%, ${bg2} 60%, ${bg1} 100%)`,
    color: textCol,
    fontFamily: font,
    border: `1.5px solid ${accent}`,
    boxShadow: mode === 'print' ? 'none' : '0 18px 38px rgba(0,0,0,0.28)',
    padding: isPortrait ? '1.35rem 1.25rem' : '1.25rem 1.45rem',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
    margin: '0 auto',
    boxSizing: 'border-box',
  };

  if (side === 'back') {
    return (
      <div style={{ ...baseStyle, padding: 0 }}>
        {/* Gold curved decorative wave bottom */}
        <svg viewBox="0 0 420 75" preserveAspectRatio="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, width: '100%', height: 56, pointerEvents: 'none' }}>
          <path d="M0,45 Q130,5 250,38 T420,18 L420,75 L0,75 Z" fill={accent} opacity="0.28" />
          <path d="M0,56 Q160,18 300,48 T420,30 L420,75 L0,75 Z" fill={accent} opacity="0.92" />
        </svg>

        <div style={{ display: 'grid', gridTemplateColumns: isPortrait ? '1fr' : '1.1fr 0.9fr', gap: '0.75rem', padding: '1.1rem 1.2rem 0.5rem', flex: 1, position: 'relative', zIndex: 1, alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '0.8rem', fontWeight: 800, color: accent, marginBottom: '0.45rem' }}>Member Benefits</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.26rem', fontSize: '0.64rem', opacity: 0.92, lineHeight: 1.3 }}>
              <div><span style={{ color: accent, fontWeight: 800 }}>✓</span> Member Pricing & Exclusive Offers</div>
              <div><span style={{ color: accent, fontWeight: 800 }}>✓</span> Priority Fitting Appointments</div>
              <div><span style={{ color: accent, fontWeight: 800 }}>✓</span> Loyalty Points Multiplier</div>
              <div><span style={{ color: accent, fontWeight: 800 }}>✓</span> Complimentary Minor Alterations</div>
              <div><span style={{ color: accent, fontWeight: 800 }}>✓</span> Special Collection Previews</div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.45rem', borderLeft: isPortrait ? 'none' : `1px solid ${accent}33`, paddingLeft: isPortrait ? 0 : '0.7rem' }}>
            {showQr && <TokenQrSvg token={token} size={isPortrait ? 86 : 74} fg="#171717" bg="#FFFFFF" />}
            {showBarcode && (
              <div style={{ background: '#FFFFFF', padding: '0.22rem 0.4rem', borderRadius: 5, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <TokenBarcodeSvg value={barcode} width={118} height={24} color="#171717" />
              </div>
            )}
            <div style={{ fontFamily: "'Courier New', monospace", fontSize: '0.62rem', letterSpacing: '0.1em', opacity: 0.9 }}>{memberNo}</div>
          </div>
        </div>

        <div style={{ position: 'relative', zIndex: 1, padding: '0.38rem 1.15rem 0.55rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.58rem', fontWeight: 800, color: '#171717' }}>
          <span>☎ +94 11 269 1977</span>
          <span>🌐 www.houseoftailors.lk</span>
        </div>
      </div>
    );
  }

  // FRONT FACE
  return (
    <div style={baseStyle}>
      {/* Luxury curved gold wave bottom-right accent */}
      <svg viewBox="0 0 420 90" preserveAspectRatio="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, width: '100%', height: 68, pointerEvents: 'none' }}>
        <path d="M0,78 Q170,68 290,34 T420,8 L420,90 L0,90 Z" fill={accent} opacity="0.22" />
        <path d="M80,90 Q240,56 360,24 T420,18 L420,90 Z" fill={accent} opacity="0.55" />
      </svg>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.6rem', position: 'relative', zIndex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          {logoUrl ? (
            <img src={logoUrl} alt="Logo" style={{ width: 34, height: 34, objectFit: 'contain', borderRadius: 6 }} />
          ) : (
            <BrandLogo size={36} />
          )}
          <div>
            <div style={{ fontSize: '0.82rem', fontWeight: 800, letterSpacing: '0.12em', color: accent, lineHeight: 1.15 }}>HOUSE OF TAILORS</div>
            <div style={{ fontSize: '0.56rem', letterSpacing: '0.16em', opacity: 0.82 }}>{tagline}</div>
          </div>
        </div>
        <span style={{ fontSize: '0.62rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.09em', background: accent, color: '#171717', padding: '0.2rem 0.55rem', borderRadius: 999 }}>
          {tierName}
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', margin: isPortrait ? '1.1rem 0' : '0.85rem 0 0.65rem', position: 'relative', zIndex: 1 }}>
        {showPhoto && (
          <div style={{ width: 52, height: 60, borderRadius: 8, border: `1px solid ${accent}`, background: 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.78rem', fontWeight: 800, color: accent, flexShrink: 0 }}>
            {holderName.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase()}
          </div>
        )}
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: '0.58rem', letterSpacing: '0.12em', opacity: 0.72, textTransform: 'uppercase' }}>{cardTypeName}</div>
          <div style={{ fontFamily: "'Courier New', monospace", fontSize: isPortrait ? '1.05rem' : '1.16rem', fontWeight: 800, letterSpacing: '0.13em', color: accent, marginTop: 2 }}>
            {memberNo}
          </div>
        </div>
        {showQr && isPortrait && (
          <TokenQrSvg token={token} size={56} fg="#171717" bg="#FFFFFF" />
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '0.6rem', position: 'relative', zIndex: 1 }}>
        <div>
          <div style={{ fontSize: '0.55rem', letterSpacing: '0.12em', opacity: 0.7, textTransform: 'uppercase' }}>Member Name</div>
          <div style={{ fontSize: '0.96rem', fontWeight: 700, letterSpacing: '0.02em' }}>{holderName}</div>
          <div style={{ fontSize: '0.6rem', fontWeight: 700, color: statusColor, marginTop: 2 }}>● {status}</div>
        </div>

        <div style={{ textAlign: 'right' }}>
          {showExpiry && (
            <>
              <div style={{ fontSize: '0.52rem', letterSpacing: '0.1em', opacity: 0.68, textTransform: 'uppercase' }}>Issued / Valid Thru</div>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: accent }}>{issuedDate} → {validUntil}</div>
            </>
          )}
          <div style={{ fontSize: '0.56rem', opacity: 0.7, marginTop: 2 }}>Card: {cardNo}</div>
        </div>
      </div>
    </div>
  );
}
