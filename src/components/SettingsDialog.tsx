import { useEffect, useRef, useState } from 'react';
import type { useNotifications } from '../hooks/useNotifications';
import { BACKGROUNDS, THEMES } from '../theme/themes';
import { shrinkImage } from '../utils/image';
import { Choice } from './Choice';
import { GAP_CHOICES } from './SessionSheet';

interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
  watched: string | null;
  notifications: ReturnType<typeof useNotifications>;
  soundEnabled: boolean;
  onSoundChange: (value: boolean) => void;
  gapMinutes: number;
  onGapChange: (minutes: number) => void;
  themeId: string;
  onThemeChange: (id: string) => void;
  backgroundId: string;
  onBackgroundChange: (id: string) => void;
  customBackground: string | null;
  onCustomBackground: (value: string | null) => void;
}

export function SettingsDialog(props: SettingsDialogProps) {
  const { open, onClose, watched, soundEnabled, customBackground, backgroundId } = props;
  const { permission, requestPermission, testNotification } = props.notifications;
  const ref = useRef<HTMLDialogElement>(null);
  const [uploadError, setUploadError] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const upload = (file: File | undefined) => {
    if (!file) return;
    shrinkImage(file)
      .then((url) => {
        setUploadError(false);
        props.onCustomBackground(url);
        props.onBackgroundChange('custom');
      })
      .catch(() => setUploadError(true));
  };

  const backgrounds = customBackground ? [...BACKGROUNDS, { id: 'custom', name: 'Your photo' }] : BACKGROUNDS;

  return (
    <dialog
      ref={ref}
      className="settings square square--light"
      aria-labelledby="h-settings"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="settings__body">
        <div className="settings__head">
          <h2 id="h-settings">Settings</h2>
          <button className="btn" onClick={onClose}>
            Done
          </button>
        </div>

        <section>
          <h3>Alerts</h3>
          <p>
            A notification when {watched ?? 'the player you are watching'} starts a game. It works while this page or the
            installed app is open.
          </p>
          <div className="settings__row">
            {permission === 'unsupported' && <p>This browser cannot show notifications.</p>}
            {permission === 'denied' && <p>Notifications are blocked. Allow them for this site in the browser settings.</p>}
            {permission === 'default' && (
              <button className="btn" onClick={requestPermission}>
                Turn on alerts
              </button>
            )}
            {permission === 'granted' && (
              <>
                <p>Alerts are on.</p>
                <button className="link" onClick={() => testNotification(watched ?? undefined)}>
                  Send a test alert
                </button>
              </>
            )}
          </div>
          <label className="check">
            <input type="checkbox" checked={soundEnabled} onChange={(e) => props.onSoundChange(e.target.checked)} />
            Play a sound too
          </label>
        </section>

        <section>
          <h3>Colours</h3>
          <div className="themes" role="radiogroup" aria-label="Colours">
            {THEMES.map((t) => (
              <label key={t.id} className="theme">
                <input
                  type="radio"
                  name="theme"
                  className="visually-hidden"
                  checked={props.themeId === t.id}
                  onChange={() => props.onThemeChange(t.id)}
                />
                <svg viewBox="0 0 4 4" aria-hidden="true">
                  <path d="M0 0h4v4H0z" fill={t.ground} />
                  <path d="M1 1h1v1H1zM2 2h1v1H2z" fill={t.light} />
                  <path d="M2 1h1v1H2zM1 2h1v1H1z" fill={t.dark} />
                </svg>
                <span>{t.name}</span>
              </label>
            ))}
          </div>
        </section>

        <section>
          <h3>Background</h3>
          <Choice
            label="Background"
            value={backgroundId}
            onChange={props.onBackgroundChange}
            options={backgrounds.map((b) => ({ id: b.id, label: b.name }))}
          />
          <div className="settings__row">
            <label className="link link--file">
              {customBackground ? 'Use another photo' : 'Use your own photo'}
              <input
                type="file"
                accept="image/*"
                className="visually-hidden"
                onChange={(e) => {
                  upload(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
            {customBackground && (
              <button
                className="link"
                onClick={() => {
                  props.onCustomBackground(null);
                  if (backgroundId === 'custom') props.onBackgroundChange('plain');
                }}
              >
                Remove photo
              </button>
            )}
          </div>
          <p>{uploadError ? 'That file did not open as an image.' : 'Photos stay on this device and take on the theme colour.'}</p>
        </section>

        <section>
          <h3>Sessions</h3>
          <label className="inline-select">
            Start a new session after a break of
            <select value={props.gapMinutes} onChange={(e) => props.onGapChange(Number(e.target.value))}>
              {GAP_CHOICES.map((m) => (
                <option key={m} value={m}>
                  {m} minutes
                </option>
              ))}
            </select>
          </label>
        </section>
      </div>
    </dialog>
  );
}
