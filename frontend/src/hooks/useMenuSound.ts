import { useCallback, useEffect, useRef, useState } from 'react';

const mobileMenu = '(max-width: 899px), (hover: none) and (pointer: coarse)';
const soundAvailable = () => !window.matchMedia(mobileMenu).matches;

export function useMenuSound() {
  const [available, setAvailable] = useState(soundAvailable);
  const audio = useRef<AudioContext | null>(null);
  const lastPlayed = useRef(-Infinity);
  const pending = useRef(false);
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem('gamevault-menu-muted') === 'true';
    } catch {
      return false;
    }
  });
  const mutedRef = useRef(muted);
  useEffect(() => {
    const media = window.matchMedia(mobileMenu);
    const update = () => {
      setAvailable(!media.matches);
      if (media.matches) {
        const context = audio.current;
        audio.current = null;
        if (context && context.state !== 'closed') void context.close().catch(() => {});
      }
    };
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(
    () => () => {
      const context = audio.current;
      audio.current = null;
      if (context && context.state !== 'closed') void context.close().catch(() => {});
    },
    [],
  );

  const activate = useCallback(() => {
    if (!soundAvailable() || mutedRef.current || typeof AudioContext === 'undefined') return;
    try {
      audio.current ??= new AudioContext();
      if (audio.current.state === 'suspended') void audio.current.resume().catch(() => {});
    } catch {
      /* Ses desteği yoksa menü yine kullanılabilir. */
    }
  }, []);

  const play = useCallback(() => {
    activate();
    const context = audio.current;
    if (mutedRef.current || !context || pending.current) return;
    const emit = () => {
      if (
        !soundAvailable() ||
        audio.current !== context ||
        mutedRef.current ||
        context.state !== 'running'
      )
        return;
      if (performance.now() - lastPlayed.current < 70) return;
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
    };
    if (context.state === 'running') emit();
    else if (context.state === 'suspended') {
      pending.current = true;
      // İlk ok tuşu, tarayıcının istediği ses etkileşimini de sağlar.
      void context
        .resume()
        .then(emit)
        .catch(() => {})
        .finally(() => {
          pending.current = false;
        });
    }
  }, [activate]);

  function toggle() {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    if (!next) activate();
    try {
      localStorage.setItem('gamevault-menu-muted', String(next));
    } catch {
      /* Oturum tercihi. */
    }
  }
  return { available, muted, activate, play, toggle };
}
