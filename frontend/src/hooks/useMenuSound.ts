import { useEffect, useRef, useState } from 'react';

export function useMenuSound() {
  const audio = useRef<AudioContext | null>(null);
  const lastPlayed = useRef(0);
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem('gamevault-menu-muted') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(
    () => () => {
      void audio.current?.close();
    },
    [],
  );

  function activate() {
    if (muted || typeof AudioContext === 'undefined') return;
    try {
      audio.current ??= new AudioContext();
      if (audio.current.state === 'suspended') void audio.current.resume().catch(() => {});
    } catch {
      /* Ses desteği yoksa menü normal çalışır. */
    }
  }

  function play() {
    const context = audio.current;
    if (
      muted ||
      !context ||
      context.state !== 'running' ||
      performance.now() - lastPlayed.current < 70
    )
      return;
    lastPlayed.current = performance.now();
    const tone = context.createOscillator();
    const volume = context.createGain();
    const now = context.currentTime;
    tone.type = 'sine';
    tone.frequency.setValueAtTime(740, now);
    tone.frequency.exponentialRampToValueAtTime(520, now + 0.055);
    volume.gain.setValueAtTime(0.0001, now);
    volume.gain.exponentialRampToValueAtTime(0.035, now + 0.006);
    volume.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    tone.connect(volume);
    volume.connect(context.destination);
    tone.onended = () => {
      tone.disconnect();
      volume.disconnect();
    };
    tone.start(now);
    tone.stop(now + 0.07);
  }

  function toggle() {
    const next = !muted;
    setMuted(next);
    try {
      localStorage.setItem('gamevault-menu-muted', String(next));
    } catch {
      /* Tercih oturum boyunca geçerlidir. */
    }
  }

  return { muted, activate, play, toggle };
}
