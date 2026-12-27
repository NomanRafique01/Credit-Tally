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
    </section>
  );
}
