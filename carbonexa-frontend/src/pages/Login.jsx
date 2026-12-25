import { useEffect, useState } from 'react';
import { ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import carbonexaLogo from '../assets/carbonexa-logo.png';
import analysisFieldImage from '../assets/section-analysis-field.jpg';
import { signInDemoUser } from '../services/authService';
import useActiveRole, { WORK_MAP_ROLE_LABELS, toRbacRoleId } from '../hooks/useActiveRole';
import RoleSelect from '../components/RoleSelect';
import './Login.css';

const loadPreferredTheme = () => {
  try {
    const settings = JSON.parse(localStorage.getItem('carbonexa-settings') || '{}');
    return settings?.theme === 'Dark' ? 'Dark' : 'Light';
  } catch {
    return 'Light';
  }
};

function Login() {
  const navigate = useNavigate();
  const { switchRole } = useActiveRole('mine_manager');
  const [theme, setTheme] = useState(loadPreferredTheme);
  const [mode, setMode] = useState('login');
  const [role, setRole] = useState('mine_manager');
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState('');
  const isRegistering = mode === 'register';

  useEffect(() => {
    const handleStorageChange = (event) => {
      if (event.key !== 'carbonexa-settings') return;
      try {
        const settings = JSON.parse(event.newValue || '{}');
        setTheme(settings?.theme === 'Dark' ? 'Dark' : 'Light');
      } catch {
        setTheme('Light');
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  useEffect(() => {
    document.documentElement.style.colorScheme = theme === 'Dark' ? 'dark' : 'light';
    document.body.style.backgroundColor = theme === 'Dark' ? '#12191d' : '#f8fafc';
  }, [theme]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    try {
      // TODO: BACKEND INTEGRATION - load the authenticated user's assigned role from GET /api/auth/me after sign-in.
      const rbacRole = toRbacRoleId(role);
      const signedIn = await signInDemoUser(
        String(formData.get('email') || ''),
        String(formData.get('password') || ''),
        isRegistering ? false : formData.get('remember') === 'on',
        {
          name: isRegistering ? String(formData.get('name') || '') : undefined,
          role: rbacRole,
          organization_name: isRegistering ? String(formData.get('organization_name') || '') : undefined,
        },
      );
      if (!signedIn) {
        setMessage(isRegistering
          ? 'Demo onboarding uses the displayed demo email and password. Check both fields and try again.'
          : 'Email or password is incorrect.');
        return;
      }

      switchRole(role);
      navigate('/role-dashboard', { replace: true });
    } catch (error) {
      setMessage(error.message || 'Sign-in could not be saved in this browser. Check your browser storage and try again.');
    }
  };

  const changeMode = (nextMode) => {
    setMode(nextMode);
    setMessage('');
    setShowPassword(false);
  };

  return (
    <main
      className={`login-page${theme === 'Dark' ? ' dark-mode' : ''}`}
      data-theme={theme.toLowerCase()}
      style={{ '--login-story-image': `url("${analysisFieldImage}")` }}
    >
      <section
        className="login-story"
        aria-label="Carbonexa research workspace"
      >
        <div className="login-story-content">
          <a className="login-brand login-brand-light" href="/" aria-label="Carbonexa home">
            <img src={carbonexaLogo} alt="" />
            <span>CARBONEXA</span>
          </a>
          <div className="login-story-copy">
            <span className="login-eyebrow">INTELLIGENCE FOR A CHANGING PLANET</span>
            <h1>Turn field data into a clearer picture.</h1>
            <p>
              One secure workspace for the people studying our resources and
              shaping what comes next.
            </p>
          </div>
          <div className="login-story-footer">
            <span><ShieldCheck size={16} aria-hidden="true" /> Trusted research workspace</span>
            <span>CARBONEXA · RESEARCH &amp; OPERATIONS</span>
          </div>
        </div>
      </section>

      <section className="login-panel">
        <a className="login-brand login-brand-dark" href="/" aria-label="Carbonexa home">
          <img src={carbonexaLogo} alt="" />
          <span>CARBONEXA</span>
        </a>

        <div className="login-card">
          <div className="login-heading">
            <span className="login-eyebrow">{isRegistering ? 'JOIN CARBONEXA' : 'WELCOME BACK'}</span>
            <h2>{isRegistering ? 'Create your account' : 'Sign in to your workspace'}</h2>
            <p>{isRegistering
              ? 'Choose a role and organization for this browser-based demo profile. Use the demo credentials to continue.'
              : 'Enter your work email and password to continue.'}</p>
          </div>

          <form className="login-form" onSubmit={handleSubmit}>
            {isRegistering && (
              <>
                <label htmlFor="login-name">Full name</label>
                <input
                  id="login-name"
                  name="name"
                  type="text"
                  placeholder="Your full name"
                  autoComplete="name"
                  required
                />
                <label htmlFor="login-organization">Organization name</label>
                <input
                  id="login-organization"
                  name="organization_name"
                  type="text"
                  placeholder="Your mining organization"
                  autoComplete="organization"
                  required
                />
              </>
            )}

            <label htmlFor="login-role">Assigned workspace role</label>
            <RoleSelect
              id="login-role"
              value={role}
              ariaLabel="Workspace role"
              onChange={(event) => {
                setRole(event.target.value);
                setMessage('');
              }}
              className="login-role-select"
            />

            <label htmlFor="login-email">Work email</label>
            <input
              id="login-email"
              name="email"
              type="email"
              placeholder="you@organization.com"
              autoComplete="email"
              required
            />

            <div className="login-password-label">
              <label htmlFor="login-password">Password</label>
              {!isRegistering && (
                <button
                  type="button"
                  className="login-text-button"
                  onClick={() => setMessage('Please contact your Carbonexa administrator to reset your password.')}
                >
                  Forgot password?
                </button>
              )}
            </div>
            <div className="login-password-wrap">
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                autoComplete={isRegistering ? 'new-password' : 'current-password'}
                minLength={isRegistering ? 8 : undefined}
                required
              />
              <button
                type="button"
                className="login-password-toggle"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {!isRegistering && (
              <label className="login-remember">
                <input type="checkbox" name="remember" />
                <span>Keep me signed in</span>
              </label>
            )}

            {message && <p className="login-message" role="status">{message}</p>}

            <button type="submit" className="login-submit">
              {isRegistering
                ? `Continue as ${WORK_MAP_ROLE_LABELS[role]?.shortLabel || 'Mine Manager'}`
                : `Sign in as ${WORK_MAP_ROLE_LABELS[role]?.shortLabel || 'Mine Manager'}`}
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </form>

          <p className="login-access-note">
            {isRegistering ? 'Already have an account?' : 'New to Carbonexa?'}{' '}
            <button
              type="button"
              className="login-mode-switch"
              onClick={() => changeMode(isRegistering ? 'login' : 'register')}
            >
              {isRegistering ? 'Sign in' : 'Create an account'}
            </button>
          </p>
          {!isRegistering && (
            <p className="login-access-note login-admin-note">
              Need access? <a href="mailto:support@carbonexa.com">Contact your workspace administrator</a>
            </p>
          )}
        </div>

        <p className="login-legal">© {new Date().getFullYear()} Carbonexa. All rights reserved.</p>
      </section>
    </main>
  );
}

export default Login;
