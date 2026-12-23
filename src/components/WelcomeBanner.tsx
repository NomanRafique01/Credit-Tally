export function WelcomeBanner() {
  return (
    <section className="welcome-banner" aria-labelledby="welcome-banner-title">
      <svg
        className="welcome-banner-waves"
        viewBox="0 0 800 180"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0 130 C 180 70, 340 165, 560 95 C 670 60, 750 85, 800 50 L800 180 L0 180 Z"
          fill="#ffffff"
          fillOpacity="0.06"
        />
        <path
          d="M0 155 C 220 110, 420 175, 650 120 C 725 102, 770 115, 800 98 L800 180 L0 180 Z"
          fill="#ffffff"
          fillOpacity="0.08"
        />
      </svg>

      <div className="welcome-banner-copy">
        <h1 id="welcome-banner-title">Welcome back!</h1>
        <p>Stay on top of your accounts and renewals.</p>
      </div>

      <svg
        className="welcome-banner-art"
        viewBox="0 0 136 92"
        width="136"
        height="92"
        fill="none"
        aria-hidden="true"
      >
        <rect x="28" y="14" width="72" height="58" rx="10" fill="#eef4ff" fillOpacity="0.22" />
        <rect x="28" y="14" width="72" height="17" rx="8" fill="#eef4ff" fillOpacity="0.3" />
        <line
          x1="45"
          y1="8"
          x2="45"
          y2="20"
          stroke="#ffffff"
          strokeWidth="3"
          strokeLinecap="round"
          strokeOpacity="0.8"
        />
        <line
          x1="83"
          y1="8"
          x2="83"
          y2="20"
          stroke="#ffffff"
          strokeWidth="3"
          strokeLinecap="round"
          strokeOpacity="0.8"
        />
        <rect x="40" y="39" width="13" height="10" rx="2.5" fill="#eef4ff" fillOpacity="0.35" />
        <rect x="57" y="39" width="13" height="10" rx="2.5" fill="#eef4ff" fillOpacity="0.35" />
        <rect x="40" y="54" width="13" height="10" rx="2.5" fill="#eef4ff" fillOpacity="0.35" />
        <circle cx="98" cy="62" r="20" fill="#05287a" stroke="#eef4ff" strokeWidth="2.5" />
        <path
          d="M98 52v11l6.5 4"
          stroke="#ffffff"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </section>
  );
}
