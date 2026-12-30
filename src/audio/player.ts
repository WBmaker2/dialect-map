import type { AudioMeta, DialectEntry } from "../domain/types";
import { LICENSE_LABELS } from "../domain/entries";

export type AudioStatus = "idle" | "loading" | "playing" | "error";

export type AudioSnapshot = {
  entryId: string | null;
  status: AudioStatus;
  durationSec: number | null;
};

export interface AudioElementLike {
  src: string;
  preload: string;
  currentTime: number;
  paused: boolean;
  play(): Promise<void> | void;
  pause(): void;
  load?(): void;
  addEventListener(type: string, listener: EventListenerOrEventListenerObject): void;
}

type AudioFactory = () => AudioElementLike;

/**
 * 로컬 번들 경로를 현재 페이지 기준 URL로 바꾼다.
 * 하위 경로(GitHub Pages 등)에 배포해도 audio/dialect/... 가 페이지 기준으로 해석된다.
 */
export function assetUrl(src: string, base?: string): string {
  const clean = src.replace(/^\/+/, "");
  const resolvedBase =
    base ?? (typeof document !== "undefined" ? document.baseURI : "http://localhost/");
  return new URL(clean, resolvedBase).href;
}

export function audioLicenseLabel(license: AudioMeta["license"]): string {
  return LICENSE_LABELS[license];
}

/**
 * 한 번에 하나의 음원만 재생하는 컨트롤러.
 * - 사용자가 버튼을 누를 때만 재생한다(자동 재생 없음).
 * - 새 음원을 재생하면 이전 음원을 멈춘다.
 * - 재생 중 같은 버튼을 다시 누르면 멈춘다.
 * - 로드 실패 시 status: "error" 로 알린다.
 */
export class AudioController {
  private audio: AudioElementLike | null = null;
  private factory: AudioFactory | null;
  private listeners = new Set<(snapshot: AudioSnapshot) => void>();
  private currentEntryId: string | null = null;
  private token = 0;
  private snapshot: AudioSnapshot = { entryId: null, status: "idle", durationSec: null };

  constructor(factory?: AudioFactory) {
    this.factory = factory ?? null;
  }

  isSupported(): boolean {
    return this.factory !== null || typeof Audio !== "undefined";
  }

  getSnapshot(): AudioSnapshot {
    return this.snapshot;
  }

  subscribe(listener: (snapshot: AudioSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(patch: Partial<AudioSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) listener(this.snapshot);
  }

  private ensureAudio(): AudioElementLike | null {
    if (this.audio) return this.audio;
    if (!this.isSupported()) return null;
    const audio =
      this.factory !== null
        ? this.factory()
        : (new Audio() as unknown as AudioElementLike);
    audio.preload = "none";
    audio.addEventListener("playing", () => {
      if (this.currentEntryId) this.emit({ status: "playing" });
    });
    audio.addEventListener("ended", () => {
      if (!this.currentEntryId) return;
      this.currentEntryId = null;
      this.emit({ entryId: null, status: "idle", durationSec: null });
    });
    audio.addEventListener("error", () => {
      if (this.currentEntryId) this.emit({ status: "error" });
    });
    this.audio = audio;
    return audio;
  }

  async toggle(entry: DialectEntry): Promise<void> {
    const meta = entry.audio;
    if (!meta) return;

    const active =
      this.currentEntryId === entry.id &&
      (this.snapshot.status === "playing" || this.snapshot.status === "loading");
    if (active) {
      this.stop();
      return;
    }

    this.stopInternal();
    const token = ++this.token;
    this.currentEntryId = entry.id;

    const audio = this.ensureAudio();
    if (!audio) {
      this.emit({ entryId: entry.id, status: "error", durationSec: meta.durationSec });
      return;
    }

    this.emit({ entryId: entry.id, status: "loading", durationSec: meta.durationSec });
    try {
      audio.src = assetUrl(meta.src);
      audio.currentTime = 0;
      audio.load?.();
      const result = audio.play();
      if (result && typeof (result as Promise<void>).then === "function") {
        await result;
      }
      if (token !== this.token) return;
      if (this.snapshot.status !== "error") {
        this.emit({ status: "playing" });
      }
    } catch {
      if (token === this.token) this.emit({ status: "error" });
    }
  }

  stop(): void {
    this.stopInternal();
    this.emit({ entryId: null, status: "idle", durationSec: null });
  }

  private stopInternal(): void {
    this.token += 1;
    this.currentEntryId = null;
    if (this.audio) {
      try {
        this.audio.pause();
        this.audio.currentTime = 0;
      } catch {
        // 브라우저가 아직 로드하지 않은 상태에서도 정지 처리는 계속한다.
      }
    }
  }

  destroy(): void {
    this.stopInternal();
    this.listeners.clear();
  }
}

export const audioController = new AudioController();
