export interface AudioEngineCallbacks {
  onTimeUpdate: (currentTime: number, duration: number) => void;
  onBufferingChange: (buffering: boolean) => void;
  onPlayStateChange: (playing: boolean) => void;
  onEnded: () => void;
  onError: (message: string) => void;
}

export class AudioEngine {
  private audio: HTMLAudioElement;
  private callbacks: AudioEngineCallbacks;

  constructor(callbacks: AudioEngineCallbacks) {
    this.callbacks = callbacks;
    this.audio = new Audio();
    this.audio.preload = 'metadata';

    this.audio.addEventListener('timeupdate', () => {
      this.callbacks.onTimeUpdate(
        this.audio.currentTime || 0,
        Number.isFinite(this.audio.duration) ? this.audio.duration : 0
      );
    });

    this.audio.addEventListener('loadedmetadata', () => {
      this.callbacks.onTimeUpdate(
        this.audio.currentTime || 0,
        Number.isFinite(this.audio.duration) ? this.audio.duration : 0
      );
    });

    this.audio.addEventListener('waiting', () => {
      this.callbacks.onBufferingChange(true);
    });

    this.audio.addEventListener('canplay', () => {
      this.callbacks.onBufferingChange(false);
    });

    this.audio.addEventListener('playing', () => {
      this.callbacks.onBufferingChange(false);
      this.callbacks.onPlayStateChange(true);
    });

    this.audio.addEventListener('pause', () => {
      this.callbacks.onPlayStateChange(false);
    });

    this.audio.addEventListener('ended', () => {
      this.callbacks.onPlayStateChange(false);
      this.callbacks.onEnded();
    });

    this.audio.addEventListener('error', () => {
      this.callbacks.onBufferingChange(false);
      this.callbacks.onPlayStateChange(false);
      const code = this.audio.error?.code;
      let msg = 'Unable to play this audio stream.';
      if (code === MediaError.MEDIA_ERR_NETWORK) {
        msg = 'Network error while loading audio stream.';
      } else if (code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED) {
        msg = 'Audio format or stream source is not supported by your browser.';
      } else if (code === MediaError.MEDIA_ERR_DECODE) {
        msg = 'Audio stream could not be decoded.';
      }
      this.callbacks.onError(msg);
    });
  }

  public async loadAndPlay(url: string, startAtSec = 0): Promise<void> {
    this.callbacks.onBufferingChange(true);
    this.audio.src = url;
    this.audio.load();
    if (startAtSec > 0) {
      this.audio.currentTime = startAtSec;
    }
    try {
      await this.audio.play();
    } catch (err) {
      this.callbacks.onBufferingChange(false);
      // Autoplay policy or aborted play errors are handled cleanly
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        this.callbacks.onError('Browser blocked playback before interaction. Click Play to start.');
      } else if (err instanceof DOMException && err.name === 'AbortError') {
        // Track switched rapidly; ignore abort
      } else {
        this.callbacks.onError('Failed to start audio playback.');
      }
    }
  }

  public loadOnly(url: string, startAtSec = 0): void {
    this.audio.src = url;
    if (startAtSec > 0) {
      this.audio.currentTime = startAtSec;
    }
  }

  public async play(): Promise<void> {
    if (!this.audio.src) return;
    try {
      await this.audio.play();
    } catch {
      this.callbacks.onError('Unable to resume playback for this track.');
    }
  }

  public pause(): void {
    this.audio.pause();
  }

  public seek(seconds: number): void {
    if (!Number.isFinite(seconds)) return;
    const max = Number.isFinite(this.audio.duration) ? this.audio.duration : seconds;
    this.audio.currentTime = Math.max(0, Math.min(seconds, max));
  }

  public setVolume(vol: number): void {
    this.audio.volume = Math.max(0, Math.min(1, vol));
  }

  public setMuted(muted: boolean): void {
    this.audio.muted = muted;
  }

  public getExactTimeSec(): number {
    return Number.isFinite(this.audio.currentTime) ? this.audio.currentTime : 0;
  }

  public setPlaybackRate(rate: number): void {
    const clamped = Math.max(0.5, Math.min(2, rate));
    this.audio.defaultPlaybackRate = clamped;
    this.audio.playbackRate = clamped;
  }

  public getPlaybackRate(): number {
    return Number.isFinite(this.audio.playbackRate) ? this.audio.playbackRate : 1;
  }

  public async setOutputDevice(sinkId: string): Promise<boolean> {
    const mediaEl = this.audio as HTMLAudioElement & {
      setSinkId?: (id: string) => Promise<void>;
    };
    if (typeof mediaEl.setSinkId !== 'function') {
      return false;
    }
    await mediaEl.setSinkId(sinkId);
    return true;
  }

  public supportsOutputSelection(): boolean {
    const mediaEl = this.audio as HTMLAudioElement & {
      setSinkId?: (id: string) => Promise<void>;
    };
    return typeof mediaEl.setSinkId === 'function';
  }

  public dispose(): void {
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.audio.load();
  }
}
