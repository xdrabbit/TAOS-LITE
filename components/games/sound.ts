"use client";

// The short square-wave blips both games play, on Web Audio so nothing is
// downloaded and nothing is paid for. One AudioContext per game, made on the
// first tap (iOS only lets a page start audio inside a gesture).

type Ctx = typeof AudioContext;

export function makeBeeper(): (freq: number, seconds: number, type: OscillatorType, slideTo?: number) => void {
  let ac: AudioContext | null = null;
  return (freq, seconds, type, slideTo) => {
    try {
      const w = window as unknown as { AudioContext?: Ctx; webkitAudioContext?: Ctx };
      const C = w.AudioContext ?? w.webkitAudioContext;
      if (!C) return;
      ac = ac ?? new C();
      if (ac.state === "suspended") void ac.resume();
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t);
      o.stop(t + seconds);
    } catch {
      // No audio on this browser: the game just plays silent.
    }
  };
}
