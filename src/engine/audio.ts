export type AudioPreferences = { enabled: boolean; volume: number };

export class SortAudio {
  private context?: AudioContext;
  private active?: OscillatorNode;
  private lastTone = -Infinity;
  private preferences: AudioPreferences;

  constructor(preferences: AudioPreferences) {
    this.preferences = preferences;
  }

  configure(preferences: AudioPreferences) {
    this.preferences = preferences;
    if (!preferences.enabled || preferences.volume === 0) this.silence();
  }

  unlock = () => {
    if (!this.preferences.enabled) return;
    try {
      this.context ??= new AudioContext();
      if (this.context.state !== 'running')
        void this.context.resume().catch(() => {});
    } catch {
      // Sound is optional on browsers without Web Audio.
    }
  };

  tone = (value: number) => {
    const context = this.context;
    if (
      !this.preferences.enabled ||
      !this.preferences.volume ||
      context?.state !== 'running'
    )
      return;
    const now = context.currentTime;
    if (this.active || now - this.lastTone < 0.055) return;
    this.lastTone = now;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const pitch =
      (Math.sign(value) * Math.log1p(Math.abs(value))) / Math.log(10000);
    oscillator.frequency.value = 380 * 2 ** (pitch * 2);
    oscillator.type = 'sine';
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(
      this.preferences.volume * 0.095,
      now + 0.005,
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    oscillator.connect(gain).connect(context.destination);
    this.active = oscillator;
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
      if (this.active === oscillator) this.active = undefined;
    };
    oscillator.start(now);
    oscillator.stop(now + 0.048);
  };

  silence = () => {
    this.active?.stop();
    this.active = undefined;
  };

  dispose = () => {
    this.silence();
    if (this.context && this.context.state !== 'closed')
      void this.context.close().catch(() => {});
    this.context = undefined;
    this.lastTone = -Infinity;
  };
}
