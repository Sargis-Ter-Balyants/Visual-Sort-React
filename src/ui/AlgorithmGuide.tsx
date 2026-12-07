import { useState, useSyncExternalStore } from 'react';
import { getAlgorithm, type AlgorithmId } from '../algorithms/registry.ts';
import type { PlaybackController } from '../engine/playback.ts';
import { Icon } from './Icon.tsx';

function Pseudocode({
  lines,
  controller,
}: {
  lines: Readonly<Record<string, string>>;
  controller: PlaybackController;
}) {
  const { event } = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
  );
  const current = event && 'line' in event ? event.line : undefined;
  return (
    <ol className="pseudocode" aria-label="Pseudocode">
      {Object.entries(lines).map(([id, line], i) => (
        <li key={id} aria-current={id === current ? 'step' : undefined}>
          <span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
          <code>{line}</code>
        </li>
      ))}
    </ol>
  );
}

export function AlgorithmGuide({
  id,
  controller,
}: {
  id: AlgorithmId;
  controller: PlaybackController;
}) {
  const algorithm = getAlgorithm(id);
  const [showCode, setShowCode] = useState(false);
  return (
    <aside className="panel guide" aria-labelledby="guide-title">
      <div className="card-heading">
        <span className="heading-icon">
          <Icon name="book" />
        </span>
        <h2 id="guide-title">Algorithm guide</h2>
      </div>
      <div className="algorithm-intro">
        <span className="family">{algorithm.family}</span>
        <h3>{algorithm.label}</h3>
        <p>{algorithm.description}</p>
      </div>
      <div className="guide-tabs" role="group" aria-label="Guide view">
        <button
          type="button"
          aria-pressed={!showCode}
          aria-controls="guide-content"
          onClick={() => setShowCode(false)}
        >
          Overview
        </button>
        <button
          type="button"
          aria-pressed={showCode}
          aria-controls="guide-content"
          onClick={() => setShowCode(true)}
        >
          <Icon name="code" size={16} />
          Pseudocode
        </button>
      </div>
      <div id="guide-content" className="guide-content">
        {showCode ? (
          <Pseudocode lines={algorithm.pseudocode} controller={controller} />
        ) : (
          <>
            <h4>Complexity</h4>
            <dl className="complexities">
              {['Best time', 'Average time', 'Worst time', 'Extra space'].map(
                (label, i) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{algorithm.complexity[i]}</dd>
                  </div>
                ),
              )}
            </dl>
            {algorithm.costNote && (
              <p className="cost-note">{algorithm.costNote}</p>
            )}
            <dl className="properties">
              <div>
                <dt>Stable</dt>
                <dd>{algorithm.stable ? 'Yes' : 'No'}</dd>
              </div>
              <div>
                <dt>In-place</dt>
                <dd>{algorithm.inPlace ? 'Yes' : 'No'}</dd>
              </div>
            </dl>
            <div className="guide-copy">
              <h4>How it works</h4>
              <p>{algorithm.method}</p>
              <h4>Common uses</h4>
              <p>{algorithm.uses}</p>
              {algorithm.input && (
                <>
                  <h4>Input requirements</h4>
                  <p>{algorithm.input.message}</p>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
