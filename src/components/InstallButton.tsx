import { useState } from 'react';
import { useInstallPrompt } from '../hooks/useInstallPrompt';

/**
 * Small "Install app" button. When the browser exposes a native
 * install prompt we trigger it directly; otherwise (iOS Safari, or browsers
 * that haven't offered the prompt yet) we show a short how-to instead.
 */
export function InstallButton() {
  const { canInstall, installed, iosSafari, install } = useInstallPrompt();
  const [showHelp, setShowHelp] = useState(false);

  // Nothing to do once it's already installed / running standalone.
  if (installed) return null;

  const handleClick = () => {
    if (canInstall) {
      install();
    } else {
      setShowHelp((v) => !v);
    }
  };

  return (
    <div className="install">
      <button className="link" onClick={handleClick} aria-expanded={canInstall ? undefined : showHelp}>
        Install app
      </button>
      {showHelp && !canInstall && (
        <div className="install__help square square--light">
          {iosSafari ? (
            <p>
              Tap the <strong>Share</strong> icon, then <strong>Add to Home Screen</strong>.
            </p>
          ) : (
            <p>
              Use the install icon in the address bar, or <strong>Install app</strong> in the browser menu.
            </p>
          )}
          <button className="btn" onClick={() => setShowHelp(false)}>
            Got it
          </button>
        </div>
      )}
    </div>
  );
}
