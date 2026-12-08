import type { MouseEventHandler } from 'react';
import type { AudioPreferences } from '../engine/audio.ts';
import type { Theme } from '../preferences.ts';
import { Icon } from './Icon.tsx';

const REPOSITORY = 'https://github.com/Sargis-Ter-Balyants/Visual-Sort-React';

type Props = {
  theme: Theme;
  audio: AudioPreferences;
  onTheme: () => void;
  onAudio: (preferences: AudioPreferences) => void;
  onBack: MouseEventHandler<HTMLAnchorElement>;
};

export function Header({ theme, audio, onTheme, onAudio, onBack }: Props) {
  return (
    <header className="topbar">
      <div className="shell topbar-inner">
        <a className="brand" href="./">
          <img
            src={`${import.meta.env.BASE_URL}logo.svg`}
            width="36"
            height="36"
            alt=""
          />
          <span>Visual Sort</span>
        </a>
        <div className="header-actions">
          <a
            className="allmighties-back"
            href="https://www.allmighties.com/"
            aria-label="Back to AllMighties"
            title="Back to AllMighties"
            onClick={onBack}
          ></a>
          <details className="audio-menu">
            <summary
              className="icon-button"
              aria-label="Sound settings"
              title="Sound settings"
            >
              <Icon name={audio.enabled ? 'volume' : 'muted'} />
            </summary>
            <div className="audio-panel">
              <div className="audio-toggle">
                <strong id="sound-label">Sound</strong>
                <button
                  type="button"
                  className="sound-toggle"
                  role="switch"
                  aria-labelledby="sound-label"
                  aria-checked={audio.enabled}
                  onClick={() => onAudio({ ...audio, enabled: !audio.enabled })}
                >
                  <span />
                </button>
              </div>
              <label className="field" htmlFor="volume">
                <span className="field-label">
                  Volume{' '}
                  <output htmlFor="volume">
                    {Math.round(audio.volume * 100)}%
                  </output>
                </span>
                <input
                  id="volume"
                  aria-label="Volume"
                  type="range"
                  min="0"
                  max="100"
                  value={Math.round(audio.volume * 100)}
                  style={
                    {
                      '--fill': `${audio.volume * 100}%`,
                    } as React.CSSProperties
                  }
                  onChange={(event) =>
                    onAudio({
                      ...audio,
                      volume: event.currentTarget.valueAsNumber / 100,
                    })
                  }
                />
              </label>
            </div>
          </details>
          <button
            type="button"
            className="icon-button"
            aria-label={
              theme === 'dark'
                ? 'Switch to light theme'
                : 'Switch to dark theme'
            }
            title={
              theme === 'dark'
                ? 'Switch to light theme'
                : 'Switch to dark theme'
            }
            onClick={onTheme}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
          <a
            className="repository-link"
            href={REPOSITORY}
            target="_blank"
            rel="noreferrer"
            aria-label="GitHub repository (opens in a new tab)"
          >
            <Icon name="github" size={17} />
            <span>GitHub</span>
            <Icon name="diagonal" size={13} />
          </a>
        </div>
      </div>
    </header>
  );
}
