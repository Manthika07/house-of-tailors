import logoFull from '../assets/hot-logo-full.png';
import logoMark from '../assets/hot-logo-mark.png';

export default function BrandLogo({ size = 68, variant = 'mark', className = '', alt = 'House of Tailors' }) {
  if (variant === 'full') {
    return (
      <img
        src={logoFull}
        alt={alt}
        className={className}
        style={{
          height: size,
          width: 'auto',
          maxWidth: '100%',
          objectFit: 'contain',
          display: 'block',
        }}
      />
    );
  }

  return (
    <img
      src={logoMark}
      alt={alt}
      width={size}
      height={size}
      className={className}
      style={{
        width: size,
        height: size,
        objectFit: 'contain',
        display: 'block',
      }}
    />
  );
}
