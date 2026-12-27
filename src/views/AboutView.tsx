import appIconUrl from "../assets/app-icon.png";
import { TALLY_APP_NAME } from "../lib/appMetadata";

type AboutViewProps = {
  onBackToDashboard: () => void;
};

const APP_VERSION = "0.1.0";

const HIGHLIGHTS = [
  {
    title: "Multi-Platform Accounts",
    description:
      "Group AI & developer tools under each account and track pending or renewed status at a glance.",
  },
  {
    title: "12-Hour Renewal Scheduling",
    description:
      "Record exact dates and 12-hour times for each platform so monthly reset cycles stay accurate.",
  },
  {
    title: "Interactive Renewal Calendar",
    description:
      "Inspect upcoming and overdue resets across months with quick-jump controls and daily breakdowns.",
  },
  {
    title: "Local Alerts & Custom Tones",
    description:
      "Receive timely in-app renewal popups with synthesized Web Audio alert tones and full local history.",
  },
] as const;

export function AboutView({ onBackToDashboard }: AboutViewProps) {
  return (
    <div className="accounts-view about-view">
      <header className="view-header">
        <div>
          <h1 className="view-title">About</h1>
          <p className="view-subtitle">Application details, architecture, and core capabilities.</p>
        </div>
        <button type="button" className="btn-secondary" onClick={onBackToDashboard}>
          Back to Dashboard
        </button>
      </header>

      <section className="entries-panel about-hero-panel" aria-label="Application overview">
        <div className="about-hero-row">
          <img src={appIconUrl} alt="" className="about-app-icon" width={56} height={56} />
          <div className="about-hero-copy">
            <div className="about-title-line">
              <h2>{TALLY_APP_NAME}</h2>
              <span className="about-version-pill">v{APP_VERSION}</span>
            </div>
            <p className="profile-meta">
              Local-first credit and renewal tracker for managing developer &amp; AI platform subscriptions,
              reset dates, and renewal reminders privately on your machine.
            </p>
          </div>
        </div>

        <dl className="about-meta-grid">
          <div className="about-meta-item">
            <dt>Version</dt>
            <dd>{APP_VERSION}</dd>
          </div>
          <div className="about-meta-item">
            <dt>Storage</dt>
            <dd>Local-first (Offline)</dd>
          </div>
          <div className="about-meta-item">
            <dt>Time Format</dt>
            <dd>12-hour (AM / PM)</dd>
          </div>
          <div className="about-meta-item">
            <dt>Runtime</dt>
            <dd>Tauri Desktop</dd>
          </div>
        </dl>
      </section>

      <section className="entries-panel" aria-labelledby="about-highlights-heading">
        <div className="panel-heading">
          <h2 id="about-highlights-heading">What&apos;s Included</h2>
        </div>
        <div className="about-highlights-grid">
          {HIGHLIGHTS.map((item) => (
            <article key={item.title} className="about-highlight-card">
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
