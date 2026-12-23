export function WelcomeBanner() {
  return (
    <section className="welcome-banner" aria-labelledby="welcome-banner-title">
      <div className="welcome-banner-copy">
        <h1 id="welcome-banner-title">Welcome back!</h1>
        <p>Stay on top of your accounts and renewals.</p>
      </div>

      <svg
        className="welcome-banner-art"
        viewBox="0 0 128 88"
        width="128"
        height="88"
        fill="none"
        aria-hidden="true"
      >
        <rect x="26" y="14" width="68" height="54" rx="8" fill="#ffffff" fillOpacity="0.16" />
        <rect x="26" y="14" width="68" height="16" rx="6" fill="#ffffff" fillOpacity="0.22" />
        <line
          x1="42"
          y1="8"
          x2="42"
          y2="20"
          stroke="#ffffff"
          strokeWidth="3"
          strokeLinecap="round"
          strokeOpacity="0.7"
        />
        <line
          x1="78"
          y1="8"
          x2="78"
          y2="20"
          stroke="#ffffff"
          strokeWidth="3"
          strokeLinecap="round"
          strokeOpacity="0.7"
        />
        <rect x="38" y="38" width="12" height="10" rx="2" fill="#ffffff" fillOpacity="0.28" />
        <rect x="54" y="38" width="12" height="10" rx="2" fill="#ffffff" fillOpacity="0.28" />
        <rect x="38" y="52" width="12" height="10" rx="2" fill="#ffffff" fillOpacity="0.28" />
        <circle
          cx="92"
          cy="60"
          r="18"
          fill="#0f3f9e"
          stroke="#ffffff"
          strokeWidth="2.5"
          strokeOpacity="0.85"
        />
        <path
          d="M92 51v10l6 4"
          stroke="#ffffff"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </section>
  );
}
