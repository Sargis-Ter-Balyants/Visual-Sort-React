import { useState, type FormEvent } from 'react';
import {
  ALGORITHM_IDS,
  getAlgorithm,
  type AlgorithmId,
} from '../algorithms/registry.ts';
import {
  MAX_SIZE,
  MAX_VALUE,
  MIN_VALUE,
  parseValues,
  PRESETS,
  type Dataset,
  type Preset,
} from '../datasets.ts';
import { SPEEDS } from '../engine/playback.ts';
import { Icon } from './Icon.tsx';

type Props = {
  algorithm: AlgorithmId;
  preset: Preset;
  dataset: Dataset;
  customValues: string;
  size: number;
  speed: number;
  onAlgorithm: (algorithm: AlgorithmId) => void;
  onPreset: (preset: Preset) => void;
  onSize: (size: number) => void;
  onSpeed: (speed: number) => void;
  onGenerate: (seed?: string) => void;
  onCustom: (values: number[]) => string | undefined;
  onCustomValues: (values: string) => void;
};

const number = new Intl.NumberFormat('en-US');

export function Configuration({
  algorithm,
  preset,
  dataset,
  customValues,
  size,
  speed,
  onAlgorithm,
  onPreset,
  onSize,
  onSpeed,
  onGenerate,
  onCustom,
  onCustomValues,
}: Props) {
  const [customError, setCustomError] = useState<string>();
  const [seed, setSeed] = useState('');

  function applyCustom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = parseValues(customValues);
    setCustomError('error' in result ? result.error : onCustom(result.values));
  }

  return (
    <section className="panel configuration" aria-label="Playground controls">
      <div className="configuration-grid">
        <label className="field" htmlFor="algorithm">
          <span className="field-label" id="algorithm-label">
            Algorithm
          </span>
          <span className="select-wrap">
            <select
              id="algorithm"
              aria-labelledby="algorithm-label"
              value={algorithm}
              onChange={(event) => {
                setCustomError(undefined);
                onAlgorithm(event.currentTarget.value as AlgorithmId);
              }}
            >
              {ALGORITHM_IDS.map((id) => (
                <option key={id} value={id}>
                  {getAlgorithm(id).label}
                </option>
              ))}
            </select>
            <Icon name="chevron" size={15} />
          </span>
        </label>
        <label className="field" htmlFor="preset">
          <span className="field-label">Dataset</span>
          <span className="select-wrap">
            <select
              id="preset"
              aria-label="Dataset preset"
              value={preset}
              onChange={(event) =>
                onPreset(event.currentTarget.value as Preset)
              }
            >
              {Object.entries(PRESETS).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
            <Icon name="chevron" size={15} />
          </span>
        </label>
        <label className="field range-field" htmlFor="size">
          <span className="field-label">
            Array size{' '}
            <output htmlFor="size">
              {preset === 'custom' ? dataset.values.length : size}
            </output>
          </span>
          <input
            id="size"
            aria-label="Array size"
            type="range"
            min="1"
            max={MAX_SIZE}
            value={preset === 'custom' ? dataset.values.length : size}
            disabled={preset === 'custom'}
            style={
              {
                '--fill': `${((size - 1) / (MAX_SIZE - 1)) * 100}%`,
              } as React.CSSProperties
            }
            onChange={(event) => onSize(event.currentTarget.valueAsNumber)}
          />
        </label>
        <label className="field range-field" htmlFor="speed">
          <span className="field-label">
            Playback speed{' '}
            <output htmlFor="speed">
              {number.format(SPEEDS[speed])}
              <span className="unit">/s</span>
            </output>
          </span>
          <input
            id="speed"
            aria-label="Playback speed"
            aria-valuetext={`${number.format(SPEEDS[speed])} events per second`}
            type="range"
            min="0"
            max={SPEEDS.length - 1}
            value={speed}
            style={
              {
                '--fill': `${(speed / (SPEEDS.length - 1)) * 100}%`,
              } as React.CSSProperties
            }
            onChange={(event) => onSpeed(event.currentTarget.valueAsNumber)}
          />
        </label>
        {preset === 'custom' ? (
          <button
            type="submit"
            form="custom-values-form"
            className="button generate-button"
          >
            <Icon name="check" />
            Apply values
          </button>
        ) : (
          <button
            type="button"
            className="button generate-button"
            onClick={() => onGenerate()}
          >
            <Icon name="shuffle" />
            Generate
          </button>
        )}
      </div>
      {preset === 'custom' ? (
        <form
          id="custom-values-form"
          className="custom-form"
          onSubmit={applyCustom}
        >
          <label className="field-label" htmlFor="custom-values">
            Custom values
          </label>
          <textarea
            id="custom-values"
            rows={3}
            value={customValues}
            placeholder="18, 4, -3, 25, 4"
            maxLength={4000}
            aria-invalid={Boolean(customError)}
            aria-describedby={
              customError ? 'custom-help custom-error' : 'custom-help'
            }
            onChange={(event) => {
              onCustomValues(event.currentTarget.value);
              setCustomError(undefined);
            }}
          />
          <p id="custom-help">
            Use 1–{MAX_SIZE} whole numbers from {MIN_VALUE} to {MAX_VALUE},
            separated by commas or spaces.
          </p>
          {customError && (
            <p id="custom-error" className="form-error" role="alert">
              {customError}
            </p>
          )}
        </form>
      ) : (
        <details className="seed-details">
          <summary>
            <Icon name="sliders" size={15} />
            Dataset seed
            <Icon name="chevron" size={13} />
          </summary>
          <form
            className="seed-form"
            onSubmit={(event) => {
              event.preventDefault();
              onGenerate(seed.trim() || dataset.seed);
            }}
          >
            <label className="field" htmlFor="seed">
              <span className="field-label">Seed</span>
              <input
                id="seed"
                type="text"
                maxLength={64}
                placeholder={dataset.seed}
                value={seed}
                onChange={(event) => setSeed(event.currentTarget.value)}
              />
            </label>
            <button type="submit" className="button">
              Apply seed
            </button>
            <p>
              Current seed <code>{dataset.seed}</code>
            </p>
          </form>
        </details>
      )}
    </section>
  );
}
