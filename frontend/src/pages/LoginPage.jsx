import { useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, User, X } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import TailorLineArt from '../components/TailorLineArt';
import tailorBg from '../assets/tailor-bg.jpg';
import './LoginPage.css';

export default function LoginPage({ onLoginSuccess }) {
  const [identifier, setIdentifier] = useState(
    () => localStorage.getItem('hot_remembered_user') || ''
  );
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(
    () => Boolean(localStorage.getItem('hot_remembered_user'))
  );
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Forgot password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotMessage, setForgotMessage] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!identifier.trim() || !password) {
      setError('Please enter your username or email and password.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
          rememberMe,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.message || 'Unable to sign in. Please try again.');
        return;
      }

      if (rememberMe) {
        localStorage.setItem('hot_remembered_user', identifier.trim());
        localStorage.setItem('hot_token', data.token);
      } else {
        localStorage.removeItem('hot_remembered_user');
        sessionStorage.setItem('hot_token', data.token);
      }

      onLoginSuccess(data.user, data.token);
    } catch {
      setError('Cannot connect to the server. Make sure the Node.js backend is running.');
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotSubmit(e) {
    e.preventDefault();
    setForgotMessage('');
    if (!forgotIdentifier.trim()) {
      setForgotMessage('Please enter your username or email.');
      return;
    }

    setForgotLoading(true);
    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: forgotIdentifier.trim() }),
      });
      const data = await response.json();
      setForgotMessage(
        data.message || 'Password reset instructions have been sent.'
      );
    } catch {
      setForgotMessage('Unable to reach server. Please try again later.');
    } finally {
      setForgotLoading(false);
    }
  }

  return (
    <div className="login-shell">
      {/* Left Tailor Shop Photo clipped by S-curve */}
      <div className="login-photo-layer" aria-hidden="true">
        <img
          src={tailorBg}
          alt=""
          className="login-photo-img"
        />
        <div className="login-photo-vignette" />
      </div>

      {/* Gold S-curve Ribbon Divider */}
      <svg
        className="login-curve-svg"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <clipPath id="tailorPhotoClip" clipPathUnits="objectBoundingBox">
            <path d="M 0,0 L 0.515,0 C 0.445,0.28 0.452,0.58 0.525,0.78 C 0.548,0.85 0.505,0.94 0.445,1 L 0,1 Z" />
          </clipPath>
          <linearGradient id="goldCurveGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#E6C26B" />
            <stop offset="32%" stopColor="#B88725" />
            <stop offset="68%" stopColor="#DFB759" />
            <stop offset="100%" stopColor="#A67619" />
          </linearGradient>
        </defs>

        {/* Dark right panel fill */}
        <path
          d="M 741,0 C 640,252 650,522 756,702 C 789,765 727,846 641,900 L 1440,900 L 1440,0 Z"
          fill="#151619"
        />

        {/* Metallic gold ribbon along the S-curve */}
        <path
          d="M 741,0 C 640,252 650,522 756,702 C 789,765 727,846 641,900 L 620,900 C 706,846 765,765 734,702 C 632,522 624,252 726,0 Z"
          fill="url(#goldCurveGrad)"
        />
      </svg>

      {/* Right Panel: Decorative Line Art + Login Card */}
      <main className="login-right-panel">
        <TailorLineArt />

        <section className="login-card" aria-label="Sign in to House of Tailors">
          <div className="login-card-header">
            <BrandLogo size={68} className="login-logo" />
            <h1 className="login-brand-title">HOUSE OF TAILORS</h1>
            <div className="login-since-row">
              <span className="since-line" />
              <span className="since-text">SINCE 1977</span>
              <span className="since-line" />
            </div>
            <p className="login-system-subtitle">Tailoring Management System</p>
          </div>

          {error && (
            <div className="login-error-banner" role="alert">
              {error}
            </div>
          )}

          <form className="login-form" onSubmit={handleSubmit} noValidate>
            <div className="input-group">
              <label htmlFor="identifier" className="sr-only">
                Username or Email
              </label>
              <span className="input-icon-left" aria-hidden="true">
                <User size={18} strokeWidth={1.75} />
              </span>
              <input
                id="identifier"
                type="text"
                autoComplete="username"
                placeholder="Username or Email"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="input-group">
              <label htmlFor="password" className="sr-only">
                Password
              </label>
              <span className="input-icon-left" aria-hidden="true">
                <Lock size={18} strokeWidth={1.75} />
              </span>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
              />
              <button
                type="button"
                className="input-toggle-password"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                tabIndex={-1}
              >
                {showPassword ? (
                  <Eye size={18} strokeWidth={1.75} />
                ) : (
                  <EyeOff size={18} strokeWidth={1.75} />
                )}
              </button>
            </div>

            <div className="login-options-row">
              <label className="remember-label">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  disabled={loading}
                />
                <span>Remember Me</span>
              </label>

              <button
                type="button"
                className="forgot-link"
                onClick={() => {
                  setForgotIdentifier(identifier);
                  setForgotMessage('');
                  setForgotOpen(true);
                }}
              >
                Forgot Password?
              </button>
            </div>

            <button
              type="submit"
              className="login-submit-btn"
              disabled={loading}
            >
              <LogIn size={19} strokeWidth={2.2} />
              <span>{loading ? 'Signing In...' : 'Log In'}</span>
            </button>
          </form>
        </section>
      </main>

      {/* Forgot Password Modal */}
      {forgotOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="forgot-modal-title"
        >
          <div className="modal-card">
            <button
              type="button"
              className="modal-close-btn"
              onClick={() => setForgotOpen(false)}
              aria-label="Close modal"
            >
              <X size={18} />
            </button>
            <h2 id="forgot-modal-title" className="modal-title">
              Reset Password
            </h2>
            <p className="modal-desc">
              Enter your username or email address and we will send reset instructions.
            </p>
            <form onSubmit={handleForgotSubmit}>
              <div className="input-group">
                <span className="input-icon-left" aria-hidden="true">
                  <User size={18} strokeWidth={1.75} />
                </span>
                <input
                  type="text"
                  placeholder="Username or Email"
                  value={forgotIdentifier}
                  onChange={(e) => setForgotIdentifier(e.target.value)}
                  disabled={forgotLoading}
                />
              </div>
              {forgotMessage && (
                <p className="modal-feedback">{forgotMessage}</p>
              )}
              <button
                type="submit"
                className="login-submit-btn modal-submit-btn"
                disabled={forgotLoading}
              >
                {forgotLoading ? 'Sending...' : 'Send Reset Link'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
