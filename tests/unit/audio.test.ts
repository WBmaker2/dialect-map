import { describe, expect, it } from "vitest";
import {
  AudioController,
  assetUrl,
  audioLicenseLabel,
  type AudioElementLike,
  type AudioSnapshot,
} from "../../src/audio/player";
import { makeAudioMeta, makeEntry } from "./helpers";

class FakeAudio extends EventTarget implements AudioElementLike {
  src = "";
  preload = "";
  currentTime = 0;
  paused = true;
  playCalls = 0;
  pauseCalls = 0;
  loadCalls = 0;
  playImpl: () => Promise<void> | void = () => {
    this.paused = false;
    this.dispatchEvent(new Event("playing"));
  };

  load(): void {
    this.loadCalls += 1;
  }

  play(): Promise<void> | void {
    this.playCalls += 1;
    return this.playImpl();
  }

  pause(): void {
    this.pauseCalls += 1;
    this.paused = true;
  }
}

const entryOne = makeEntry({ id: "jeju-01", word: "혼저 옵서예", audio: makeAudioMeta({ src: "audio/dialect/jeju-01.mp3" }) });
const entryTwo = makeEntry({ id: "jeju-02", word: "수고허우다", audio: makeAudioMeta({ src: "/audio/dialect/jeju-02.ogg", durationSec: 3 }) });
const entryWithoutAudio = makeEntry({ id: "jeju-03" });
delete entryWithoutAudio.audio;

describe("assetUrl", () => {
  it("하위 경로 배포에서도 페이지 기준으로 음원 주소를 만든다", () => {
    expect(assetUrl("audio/dialect/jeju-01.mp3", "https://example.test/dialect-map/")).toBe(
      "https://example.test/dialect-map/audio/dialect/jeju-01.mp3",
    );
    expect(assetUrl("/audio/dialect/jeju-01.mp3", "https://example.test/dialect-map/")).toBe(
      "https://example.test/dialect-map/audio/dialect/jeju-01.mp3",
    );
  });

  it("라이선스 이름을 사람이 읽는 말로 바꾼다", () => {
    expect(audioLicenseLabel("CC0-1.0")).toBe("CC0 1.0");
    expect(audioLicenseLabel("CC-BY-4.0")).toBe("CC BY 4.0");
    expect(audioLicenseLabel("written-consent")).toBe("서면 동의");
  });

  it("교사 팩에 붙인 data URL 음원은 페이지 기준 주소로 바꾸지 않고 그대로 쓴다", async () => {
    const dataUrl = "data:audio/mpeg;base64,SUQzBAAAAAAA";
    expect(assetUrl(dataUrl, "https://example.test/dialect-map/")).toBe(dataUrl);

    const audio = new FakeAudio();
    const controller = new AudioController(() => audio);
    const entry = makeEntry({
      id: "custom-audio-01",
      audio: makeAudioMeta({ src: dataUrl, durationSec: 1.5, license: "CC-BY-4.0" }),
    });
    await controller.toggle(entry);
    expect(audio.src).toBe(dataUrl);
    expect(controller.getSnapshot()).toEqual({ entryId: "custom-audio-01", status: "playing", durationSec: 1.5 });
  });
});

describe("AudioController", () => {
  it("클릭하기 전에는 아무것도 재생하지 않는다", () => {
    const audio = new FakeAudio();
    const controller = new AudioController(() => audio);
    expect(controller.isSupported()).toBe(true);
    expect(audio.playCalls).toBe(0);
    expect(controller.getSnapshot()).toEqual({ entryId: null, status: "idle", durationSec: null });
  });

  it("toggle하면 재생하고, 재생 중 다시 누르면 멈춘다", async () => {
    const audio = new FakeAudio();
    const controller = new AudioController(() => audio);
    const snapshots: AudioSnapshot[] = [];
    controller.subscribe((snapshot) => snapshots.push({ ...snapshot }));

    await controller.toggle(entryOne);
    expect(audio.src).toBe("http://localhost/audio/dialect/jeju-01.mp3");
    expect(audio.playCalls).toBe(1);
    expect(audio.loadCalls).toBe(1);
    expect(controller.getSnapshot()).toEqual({ entryId: "jeju-01", status: "playing", durationSec: 2 });
    expect(snapshots.some((snapshot) => snapshot.status === "loading")).toBe(true);

    audio.currentTime = 1.2;
    await controller.toggle(entryOne);
    expect(audio.pauseCalls).toBe(1);
    expect(audio.currentTime).toBe(0);
    expect(controller.getSnapshot()).toEqual({ entryId: null, status: "idle", durationSec: null });
  });

  it("새 음원을 재생하면 이전 음원을 멈추고 하나만 재생한다", async () => {
    const audio = new FakeAudio();
    const controller = new AudioController(() => audio);
    await controller.toggle(entryOne);
    await controller.toggle(entryTwo);
    expect(audio.pauseCalls).toBe(1);
    expect(audio.playCalls).toBe(2);
    expect(audio.src).toBe("http://localhost/audio/dialect/jeju-02.ogg");
    expect(controller.getSnapshot()).toEqual({ entryId: "jeju-02", status: "playing", durationSec: 3 });
  });

  it("재생이 끝나면 버튼 상태를 처음으로 돌린다", async () => {
    const audio = new FakeAudio();
    const controller = new AudioController(() => audio);
    await controller.toggle(entryOne);
    audio.dispatchEvent(new Event("ended"));
    expect(controller.getSnapshot()).toEqual({ entryId: null, status: "idle", durationSec: null });
  });

  it("재생이 거부되면 오류 상태가 된다", async () => {
    const audio = new FakeAudio();
    audio.playImpl = () => Promise.reject(new Error("not allowed"));
    const controller = new AudioController(() => audio);
    await controller.toggle(entryOne);
    expect(controller.getSnapshot()).toEqual({ entryId: "jeju-01", status: "error", durationSec: 2 });

    // 오류 뒤 다시 누르면 재시도한다.
    audio.playImpl = () => {
      audio.paused = false;
      audio.dispatchEvent(new Event("playing"));
    };
    await controller.toggle(entryOne);
    expect(controller.getSnapshot().status).toBe("playing");
  });

  it("로드 오류 이벤트를 받으면 오류 상태가 된다", async () => {
    const audio = new FakeAudio();
    const controller = new AudioController(() => audio);
    await controller.toggle(entryOne);
    audio.dispatchEvent(new Event("error"));
    expect(controller.getSnapshot()).toEqual({ entryId: "jeju-01", status: "error", durationSec: 2 });
  });

  it("음원이 없는 표현은 toggle해도 상태가 바뀌지 않는다", async () => {
    const audio = new FakeAudio();
    const controller = new AudioController(() => audio);
    await controller.toggle(entryWithoutAudio);
    expect(audio.playCalls).toBe(0);
    expect(controller.getSnapshot().status).toBe("idle");
  });

  it("브라우저 오디오를 쓸 수 없으면 미지원으로 알린다", async () => {
    const controller = new AudioController();
    expect(controller.isSupported()).toBe(false);
    await controller.toggle(entryOne);
    expect(controller.getSnapshot()).toEqual({ entryId: "jeju-01", status: "error", durationSec: 2 });
  });
});
