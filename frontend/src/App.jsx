import { useEffect, useState } from 'react';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    const token =
      localStorage.getItem('hot_token') || sessionStorage.getItem('hot_token');

    if (!token) {
      setCheckingSession(false);
      return;
    }

    fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          setUser(data.user);
        } else {
          localStorage.removeItem('hot_token');
          sessionStorage.removeItem('hot_token');
        }
      })
      .catch(() => {
        // Ignore network errors during initial session check
      })
      .finally(() => setCheckingSession(false));
  }, []);

  function handleLogout() {
    localStorage.removeItem('hot_token');
    sessionStorage.removeItem('hot_token');
    setUser(null);
  }

  if (checkingSession) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#151619',
          color: '#d7b15b',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: "'Montserrat', sans-serif",
          letterSpacing: '0.08em',
        }}
      >
        HOUSE OF TAILORS...
      </div>
    );
  }

  if (user) {
    return <DashboardPage user={user} onLogout={handleLogout} />;
  }

  return <LoginPage onLoginSuccess={(loggedInUser) => setUser(loggedInUser)} />;
}
