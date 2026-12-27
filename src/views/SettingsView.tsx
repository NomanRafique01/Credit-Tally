import { useEffect, useRef, useState } from "react";
import { VolumeIcon } from "../components/Icons";
import { NOTIFICATION_TONES, playNotificationTone, type NotificationToneId } from "../lib/notificationTones";

type SettingsViewProps = {
  soundEnabled: boolean;
  selectedTone: NotificationToneId;
  onToggleSound: (enabled: boolean) => void;
  onSelectTone: (toneId: NotificationToneId) => void;
};

export function SettingsView({ soundEnabled, selectedTone, onToggleSound, onSelectTone }: SettingsViewProps) {
  const [playingId, setPlayingId] = useState<NotificationToneId | null>(null);
  const previewTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
      }
    };
  }, []);

  function handleSelectAndPreview(toneId: NotificationToneId) {
    onSelectTone(toneId);
    previewTone(toneId);
  }

  function previewTone(toneId: NotificationToneId) {
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
    }
    setPlayingId(toneId);
    playNotificationTone(toneId);
    previewTimerRef.current = window.setTimeout(() => {
      previewTimerRef.current = null;
      setPlayingId((prev) => (prev === toneId ? null : prev));
    }, 550);
  }

  return (
    <div className="accounts-view settings-view">
      <header className="view-header">
        <div>
          <h1 className="view-title">Settings</h1>
          <p className="view-subtitle">Configure lightweight renewal alert tones and sound preferences.</p>
        </div>
      </header>

      <section className="entries-panel settings-section" aria-labelledby="notification-tone-heading">
        <div className="settings-section-head">
          <div className="settings-section-title">
            <span className="settings-icon-badge" aria-hidden="true">
              <VolumeIcon />
            </span>
            <div>
              <h2 id="notification-tone-heading">Notification Sound</h2>
              <p className="profile-meta">Synthesized locally with Web Audio — zero background overhead.</p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={soundEnabled}
            className={`settings-switch${soundEnabled ? " is-on" : ""}`}
            onClick={() => {
              const next = !soundEnabled;
              onToggleSound(next);
              if (next) {
                previewTone(selectedTone);
              }
            }}
          >
            <span className="settings-switch-track" aria-hidden="true">
              <span className="settings-switch-thumb" />
            </span>
            <span>{soundEnabled ? "Sound On" : "Muted"}</span>
          </button>
        </div>

        <div
          className={`tone-list${!soundEnabled ? " is-muted" : ""}`}
          role="radiogroup"
          aria-label="Notification tone options"
        >
          {NOTIFICATION_TONES.map((tone) => {
            const isSelected = tone.id === selectedTone;
            const isPlaying = tone.id === playingId;
            return (
              <div
                key={tone.id}
                className={`tone-card${isSelected ? " is-selected" : ""}${isPlaying ? " is-playing" : ""}`}
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className="tone-select-btn"
                  onClick={() => handleSelectAndPreview(tone.id)}
                >
                  <span className="tone-radio" aria-hidden="true">
                    {isSelected ? <span className="tone-radio-dot" /> : null}
                  </span>
                  <span className="tone-copy">
                    <span className="tone-name-row">
                      <strong>{tone.name}</strong>
                      <span className="tone-duration">{tone.durationLabel}</span>
                    </span>
                    <span className="tone-desc">{tone.description}</span>
                  </span>
                </button>

                <button
                  type="button"
                  className="inline-action-btn tone-preview-btn"
                  onClick={() => previewTone(tone.id)}
                  aria-label={`Preview ${tone.name}`}
                >
                  {isPlaying ? "Playing…" : "Preview"}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
