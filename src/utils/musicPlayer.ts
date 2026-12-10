// Singleton de música de fondo inmune a React.StrictMode
// SIEMPRE arranca encendida (enabled = true) al abrir la app (no persiste OFF en localStorage).
// Soporta audio ducking suave (~15% mientras habla la voz, ~35% de fondo normal).

const MUSIC_SRC = '/musica-fondo.mp3';
const NORMAL_VOLUME = 0.35;
const DUCKED_VOLUME = 0.14;

export interface MusicState {
  enabled: boolean;
  isPlaying: boolean;
}

type Listener = (state: MusicState) => void;

class BackgroundMusicPlayer {
  private audio: HTMLAudioElement | null = null;
  private enabled: boolean = true;
  private isPlaying: boolean = false;
  private ducked: boolean = false;
  private unlockAttached: boolean = false;
  private fadeTimer: number | null = null;
  private listeners = new Set<Listener>();

  private targetVolume(): number {
    return this.ducked ? DUCKED_VOLUME : NORMAL_VOLUME;
  }

  private fadeToVolume(target: number) {
    const audio = this.audio;
    if (!audio) return;
    if (this.fadeTimer) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
    const step = () => {
      if (!this.audio) {
        if (this.fadeTimer) window.clearInterval(this.fadeTimer);
        this.fadeTimer = null;
        return;
      }
      const diff = target - this.audio.volume;
      if (Math.abs(diff) <= 0.025) {
        this.audio.volume = Math.max(0, Math.min(1, target));
        if (this.fadeTimer) window.clearInterval(this.fadeTimer);
        this.fadeTimer = null;
      } else {
        this.audio.volume = Math.max(0, Math.min(1, this.audio.volume + Math.sign(diff) * 0.025));
      }
    };
    this.fadeTimer = window.setInterval(step, 35);
  }

  public duck(): void {
    this.ducked = true;
    this.fadeToVolume(DUCKED_VOLUME);
  }

  public unduck(): void {
    this.ducked = false;
    this.fadeToVolume(NORMAL_VOLUME);
  }

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.audio) {
      const audio = new Audio(MUSIC_SRC);
      audio.loop = true;
      audio.volume = this.targetVolume();
      audio.muted = false;
      audio.preload = 'auto';

      audio.addEventListener('playing', () => {
        this.isPlaying = true;
        this.detachUnlockListeners();
        this.emit();
      });

      audio.addEventListener('pause', () => {
        this.isPlaying = false;
        this.emit();
      });

      audio.addEventListener('ended', () => {
        this.isPlaying = false;
        if (this.enabled) {
          audio.currentTime = 0;
          audio.play().catch(() => {});
        }
        this.emit();
      });

      audio.addEventListener('error', (e) => {
        console.warn('Error cargando música de fondo:', e);
        this.isPlaying = false;
        this.emit();
      });

      this.audio = audio;
    }
    return this.audio;
  }

  private emit() {
    const snapshot = this.getState();
    this.listeners.forEach((fn) => fn(snapshot));
  }

  public getState(): MusicState {
    const actuallyPlaying = Boolean(this.audio && !this.audio.paused && !this.audio.ended);
    return {
      enabled: this.enabled,
      isPlaying: this.isPlaying || actuallyPlaying,
    };
  }

  public subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.getState());
    return () => {
      this.listeners.delete(fn);
    };
  }

  private handleGlobalUnlock = (event: Event) => {
    const target = event.target as HTMLElement | null;
    if (target?.closest?.('[data-music-toggle="true"]')) {
      return;
    }

    if (!this.enabled) {
      this.detachUnlockListeners();
      return;
    }

    const audio = this.ensureAudio();
    if (!audio) return;

    if (!audio.paused) {
      this.isPlaying = true;
      this.detachUnlockListeners();
      this.emit();
      return;
    }

    audio.volume = this.targetVolume();
    audio.muted = false;
    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          if (!audio.paused) {
            this.isPlaying = true;
            this.detachUnlockListeners();
            this.emit();
          }
        })
        .catch(() => {
          // Mantener listeners activos hasta confirmar !audio.paused
        });
    }
  };

  private attachUnlockListeners() {
    if (typeof window === 'undefined' || this.unlockAttached || !this.enabled) return;
    this.unlockAttached = true;
    // Sin { once: true }: activos hasta confirmar !audio.paused
    window.addEventListener('click', this.handleGlobalUnlock, { capture: true });
    window.addEventListener('touchend', this.handleGlobalUnlock, { capture: true });
    window.addEventListener('keydown', this.handleGlobalUnlock, { capture: true });
  }

  private detachUnlockListeners() {
    if (typeof window === 'undefined' || !this.unlockAttached) return;
    this.unlockAttached = false;
    window.removeEventListener('click', this.handleGlobalUnlock, { capture: true });
    window.removeEventListener('touchend', this.handleGlobalUnlock, { capture: true });
    window.removeEventListener('keydown', this.handleGlobalUnlock, { capture: true });
  }

  /**
   * Arranca la música directamente (para usar en Iniciar sesión / Explorar Modo Demo).
   */
  public startMusic(): void {
    this.enabled = true;
    this.ensurePlaying();
  }

  /**
   * Intenta reproducir si el usuario no la apagó manualmente en esta sesión.
   */
  public ensurePlaying(): void {
    if (!this.enabled) return;
    const audio = this.ensureAudio();
    if (!audio) return;

    if (!audio.paused) {
      this.isPlaying = true;
      this.detachUnlockListeners();
      this.emit();
      return;
    }

    audio.volume = this.targetVolume();
    audio.muted = false;

    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          if (!audio.paused) {
            this.isPlaying = true;
            this.detachUnlockListeners();
            this.emit();
          } else {
            this.attachUnlockListeners();
          }
        })
        .catch(() => {
          this.isPlaying = false;
          this.attachUnlockListeners();
          this.emit();
        });
    }
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    const audio = this.ensureAudio();
    if (!next) {
      this.detachUnlockListeners();
      if (audio) {
        audio.pause();
      }
      this.isPlaying = false;
      this.emit();
    } else {
      this.ensurePlaying();
      this.emit();
    }
  }

  public toggle(): boolean {
    if (this.enabled && (!this.audio || this.audio.paused)) {
      this.ensurePlaying();
      return true;
    }
    const next = !this.enabled;
    this.setEnabled(next);
    return next;
  }
}

export const musicPlayer = new BackgroundMusicPlayer();
export const startMusic = () => musicPlayer.startMusic();
