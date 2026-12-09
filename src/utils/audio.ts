// Audio Player & Web Audio API Synthesizer for Emergency Evacuation Alarm & Tsunami Siren

export type AlarmToneType = 'uploaded-siren' | 'bmkg-inatews' | 'eas-warning' | 'custom-file';

const STORAGE_CUSTOM_AUDIO = 'sigap_custom_alarm_audio';
const STORAGE_CUSTOM_NAME = 'sigap_custom_alarm_name';
const STORAGE_ACTIVE_TONE = 'sigap_active_alarm_tone';
const STORAGE_VOLUME = 'sigap_alarm_volume';

class SirenPlayer {
  private audioCtx: AudioContext | null = null;
  private isRunning = false;
  private timerId: number | null = null;
  private audioElement: HTMLAudioElement | null = null;
  private oscillator1: OscillatorNode | null = null;
  private oscillator2: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;

  private currentTone: AlarmToneType = 'uploaded-siren';
  private volume: number = 0.9; // 0.0 - 1.0

  constructor() {
    // Load persisted preferences
    if (typeof window !== 'undefined') {
      const savedTone = localStorage.getItem(STORAGE_ACTIVE_TONE) as AlarmToneType | null;
      if (savedTone) {
        this.currentTone = savedTone;
      }
      const savedVol = localStorage.getItem(STORAGE_VOLUME);
      if (savedVol) {
        const parsed = parseFloat(savedVol);
        if (!isNaN(parsed) && parsed >= 0 && parsed <= 1) {
          this.volume = parsed;
        }
      }
    }
  }

  public getTone(): AlarmToneType {
    return this.currentTone;
  }

  public setTone(tone: AlarmToneType) {
    this.currentTone = tone;
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_ACTIVE_TONE, tone);
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.audioElement) {
      this.audioElement.volume = this.volume;
    }
    if (this.gainNode && this.audioCtx) {
      this.gainNode.gain.setValueAtTime(this.volume * 0.4, this.audioCtx.currentTime);
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_VOLUME, this.volume.toString());
    }
  }

  public getCustomAudioInfo(): { hasCustom: boolean; fileName: string | null; dataUrl: string | null } {
    if (typeof window === 'undefined') return { hasCustom: false, fileName: null, dataUrl: null };
    const dataUrl = localStorage.getItem(STORAGE_CUSTOM_AUDIO);
    const fileName = localStorage.getItem(STORAGE_CUSTOM_NAME);
    return {
      hasCustom: !!dataUrl,
      fileName: fileName || null,
      dataUrl: dataUrl || null,
    };
  }

  public setCustomAudio(dataUrl: string, fileName: string) {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_CUSTOM_AUDIO, dataUrl);
        localStorage.setItem(STORAGE_CUSTOM_NAME, fileName);
        this.setTone('custom-file');
      } catch (err) {
        console.warn('Gagal menyimpan custom audio ke localStorage:', err);
      }
    }
  }

  public clearCustomAudio() {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_CUSTOM_AUDIO);
      localStorage.removeItem(STORAGE_CUSTOM_NAME);
      if (this.currentTone === 'custom-file') {
        this.setTone('uploaded-siren');
      }
    }
  }

  private scheduleStop(durationSeconds: number, onEnd?: () => void) {
    if (this.timerId) clearTimeout(this.timerId);
    this.timerId = null;
    // setTimeout would treat Infinity as zero.
    if (!Number.isFinite(durationSeconds)) return;
    this.timerId = window.setTimeout(() => {
      this.stop();
      if (onEnd) onEnd();
    }, durationSeconds * 1000);
  }

  /** Repeats until stop() is called unless a duration is given. */
  public start(durationSeconds = Infinity, onEnd?: () => void) {
    if (this.isRunning) return;
    this.isRunning = true;

    // Haptic vibration feedback
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([800, 300, 800, 300, 1000]);
      } catch {
        // ignore
      }
    }

    const customInfo = this.getCustomAudioInfo();
    const shouldPlayCustom = this.currentTone === 'custom-file' && customInfo.hasCustom && customInfo.dataUrl;

    if (this.currentTone === 'uploaded-siren' || shouldPlayCustom) {
      const audioSrc = shouldPlayCustom ? customInfo.dataUrl! : '/alarm.mp3';
      this.playViaAudioElement(audioSrc, durationSeconds, onEnd);
    } else if (this.currentTone === 'eas-warning') {
      this.playSynthesizedEAS(durationSeconds, onEnd);
    } else {
      // Default: 'bmkg-inatews' or fallback synthesis
      this.playSynthesizedWail(durationSeconds, onEnd);
    }
  }

  private playViaAudioElement(src: string, durationSeconds: number, onEnd?: () => void) {
    try {
      const element = new Audio(src);
      this.audioElement = element;
      element.loop = true;
      element.volume = this.volume;

      const playPromise = element.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          // Stopping before playback began also rejects; a fallback then could never be stopped.
          if (this.audioElement !== element) return;
          console.warn('HTMLAudioElement play prevented, falling back to WebAudio synthesis:', err);
          this.playSynthesizedWail(durationSeconds, onEnd);
        });
      }

      this.scheduleStop(durationSeconds, onEnd);

    } catch (e) {
      console.warn('Audio tag failed, fallback to WebAudio:', e);
      this.playSynthesizedWail(durationSeconds, onEnd);
    }
  }

  private playSynthesizedWail(durationSeconds: number, onEnd?: () => void) {
    try {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioContextClass();

      this.gainNode = this.audioCtx.createGain();
      this.gainNode.gain.setValueAtTime(this.volume * 0.4, this.audioCtx.currentTime);
      this.gainNode.connect(this.audioCtx.destination);

      this.oscillator1 = this.audioCtx.createOscillator();
      this.oscillator1.type = 'sawtooth';

      this.oscillator2 = this.audioCtx.createOscillator();
      this.oscillator2.type = 'sine';

      const now = this.audioCtx.currentTime;
      // Real mechanical tsunami siren cycle: rise to ~820 Hz then fall to ~420 Hz every 4 seconds
      for (let i = 0; i < Math.min(durationSeconds, 3600); i += 4) {
        this.oscillator1.frequency.setValueAtTime(420, now + i);
        this.oscillator1.frequency.exponentialRampToValueAtTime(820, now + i + 2);
        this.oscillator1.frequency.exponentialRampToValueAtTime(420, now + i + 4);

        this.oscillator2.frequency.setValueAtTime(210, now + i);
        this.oscillator2.frequency.exponentialRampToValueAtTime(410, now + i + 2);
        this.oscillator2.frequency.exponentialRampToValueAtTime(210, now + i + 4);
      }

      this.oscillator1.connect(this.gainNode);
      this.oscillator2.connect(this.gainNode);

      this.oscillator1.start();
      this.oscillator2.start();

      this.scheduleStop(durationSeconds, onEnd);
    } catch (e) {
      console.warn('WebAudio failed:', e);
    }
  }

  private playSynthesizedEAS(durationSeconds: number, onEnd?: () => void) {
    try {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioContextClass();

      this.gainNode = this.audioCtx.createGain();
      this.gainNode.gain.setValueAtTime(this.volume * 0.35, this.audioCtx.currentTime);
      this.gainNode.connect(this.audioCtx.destination);

      // EAS Broadcast Dual Tone: 853 Hz and 960 Hz
      this.oscillator1 = this.audioCtx.createOscillator();
      this.oscillator1.type = 'sine';
      this.oscillator1.frequency.setValueAtTime(853, this.audioCtx.currentTime);

      this.oscillator2 = this.audioCtx.createOscillator();
      this.oscillator2.type = 'sine';
      this.oscillator2.frequency.setValueAtTime(960, this.audioCtx.currentTime);

      this.oscillator1.connect(this.gainNode);
      this.oscillator2.connect(this.gainNode);

      this.oscillator1.start();
      this.oscillator2.start();

      this.scheduleStop(durationSeconds, onEnd);
    } catch (e) {
      console.warn('EAS synthesis failed:', e);
    }
  }

  public stop() {
    if (!this.isRunning) return;

    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }

    // Stop HTML Audio Element
    if (this.audioElement) {
      try {
        this.audioElement.pause();
        this.audioElement.currentTime = 0;
      } catch {
        // ignore
      }
      this.audioElement = null;
    }

    // Stop Web Audio API
    try {
      if (this.oscillator1) {
        this.oscillator1.stop();
        this.oscillator1.disconnect();
        this.oscillator1 = null;
      }
      if (this.oscillator2) {
        this.oscillator2.stop();
        this.oscillator2.disconnect();
        this.oscillator2 = null;
      }
      if (this.audioCtx) {
        this.audioCtx.close();
        this.audioCtx = null;
      }
    } catch {
      // ignore
    }

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(0);
      } catch {
        // ignore
      }
    }

    this.isRunning = false;
  }

  public getStatus() {
    return this.isRunning;
  }
}

export const sirenPlayer = new SirenPlayer();
