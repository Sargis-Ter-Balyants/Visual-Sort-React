import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import { validateAlgorithm, type AlgorithmId } from './algorithms/registry.ts';
import {
  generateDataset,
  newSeed,
  type Dataset,
  type Preset,
} from './datasets.ts';
import { SortAudio } from './engine/audio.ts';
import {
  DEFAULT_SPEED,
  PlaybackController,
  SPEEDS,
} from './engine/playback.ts';
import {
  initialVolume,
  readPreference,
  savePreference,
  type Theme,
} from './preferences.ts';
import { AlgorithmGuide } from './ui/AlgorithmGuide.tsx';
import { Configuration } from './ui/Configuration.tsx';
import { Header } from './ui/Header.tsx';
import {
  LiveStatistics,
  makeAxis,
  Visualization,
} from './ui/Visualization.tsx';

const initialDataset = generateDataset('random', 24, 'visual-sort');
const initialAlgorithm = 'bubble';

export default function App() {
  const [theme, setTheme] = useState<Theme>(() =>
    readPreference('theme') === 'light' ? 'light' : 'dark',
  );
  const [audio, setAudio] = useState(() => ({
    enabled: readPreference('sound') === 'true',
    volume: initialVolume(),
  }));
  const [algorithm, setAlgorithm] = useState<AlgorithmId>(initialAlgorithm);
  const [preset, setPreset] = useState<Preset>('random');
  const [size, setSize] = useState(initialDataset.values.length);
  const [speed, setSpeed] = useState(DEFAULT_SPEED);
  const [dataset, setDataset] = useState(initialDataset);
  const [customValues, setCustomValues] = useState('');
  const [sound] = useState(() => new SortAudio(audio));
  const [controller] = useState(
    () =>
      new PlaybackController(
        initialDataset.values,
        initialAlgorithm,
        undefined,
        sound.tone,
      ),
  );
  const axis = useMemo(() => makeAxis(dataset.values), [dataset]);
  const blocked =
    preset === 'custom' && dataset.preset !== 'custom'
      ? 'Apply your custom values to start.'
      : validateAlgorithm(algorithm, dataset.values);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#0d1018' : '#f3f5fa');
  }, [theme]);

  useEffect(() => {
    function pauseHidden() {
      if (document.hidden) {
        controller.pause();
        sound.silence();
      }
    }
    document.addEventListener('visibilitychange', pauseHidden);
    return () => {
      document.removeEventListener('visibilitychange', pauseHidden);
      controller.dispose();
      sound.dispose();
    };
  }, [controller, sound]);

  function apply(next: Dataset) {
    sound.silence();
    controller.load(next.values, algorithm);
    setDataset(next);
  }

  function confirmBack(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    const { status } = controller.getSnapshot();
    if (
      (customValues.trim() || status === 'running' || status === 'paused') &&
      !window.confirm(
        'Your current sorting work will be lost. Return to AllMighties?',
      )
    ) {
      event.preventDefault();
    }
  }

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to playground
      </a>
      <Header
        theme={theme}
        audio={audio}
        onBack={confirmBack}
        onTheme={() => {
          const next = theme === 'dark' ? 'light' : 'dark';
          savePreference('theme', next);
          setTheme(next);
        }}
        onAudio={(preferences) => {
          sound.configure(preferences);
          sound.unlock();
          savePreference('sound', String(preferences.enabled));
          savePreference('volume', String(preferences.volume));
          setAudio(preferences);
        }}
      />
      <main id="main" className="shell page" tabIndex={-1}>
        <div className="intro">
          <h1>
            Sorting Algorithm <span>Playground</span>
          </h1>
          <p>Explore how 15 sorting algorithms work, one step at a time.</p>
        </div>
        <Configuration
          algorithm={algorithm}
          preset={preset}
          dataset={dataset}
          customValues={customValues}
          onCustomValues={setCustomValues}
          size={size}
          speed={speed}
          onAlgorithm={(next) => {
            sound.silence();
            controller.load(dataset.values, next);
            setAlgorithm(next);
          }}
          onPreset={(next) => {
            setPreset(next);
            if (next !== 'custom')
              apply(generateDataset(next, size, dataset.seed ?? newSeed()));
            else {
              sound.silence();
              controller.reset();
            }
          }}
          onSize={(next) => {
            setSize(next);
            if (preset !== 'custom')
              apply(generateDataset(preset, next, dataset.seed ?? newSeed()));
          }}
          onSpeed={(next) => {
            controller.setSpeed(SPEEDS[next]);
            setSpeed(next);
          }}
          onGenerate={(seed) => {
            if (preset !== 'custom')
              apply(generateDataset(preset, size, seed ?? newSeed()));
          }}
          onCustom={(values) => {
            const error = validateAlgorithm(algorithm, values);
            if (!error) apply({ values, preset: 'custom' });
            return error;
          }}
        />
        <div className="workspace">
          <div className="visual-column">
            <Visualization
              controller={controller}
              axis={axis}
              preset={dataset.preset}
              smooth={speed <= DEFAULT_SPEED}
              blocked={blocked}
              onPlay={() => {
                sound.unlock();
                controller.play();
              }}
              onPause={() => {
                controller.pause();
                sound.silence();
              }}
              onStop={() => {
                controller.stop();
                sound.silence();
              }}
              onReset={() => {
                controller.reset();
                sound.silence();
              }}
              onStep={() => {
                sound.unlock();
                controller.step();
              }}
            />
            <LiveStatistics controller={controller} />
          </div>
          <AlgorithmGuide id={algorithm} controller={controller} />
        </div>
      </main>
    </>
  );
}
