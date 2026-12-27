import React, { useEffect, useRef } from 'react';
import { AmbientCafeSynth } from '../lib/ambientAudio';
import type { MusicTrack } from '../types/menu';

interface MusicPlayerProps {
  tracks: MusicTrack[];
  activeTrackId: string;
  enabled: boolean;
  muted: boolean;
  onPlaybackChange?: (playing: boolean) => void;
}

/**
 * Headless ambient café audio controller.
 * - Immediately starts playing on load if allowed by the browser.
 * - Uses a single reused AudioContext and an in-flight guard so rapid
 *   touchstart / pointerdown / click events on mobile NEVER cancel each other.
 * - Unlocks instantly on the very first touch/click anywhere on the screen.
 */
export const MusicPlayer: React.FC<MusicPlayerProps> = ({
  tracks,
  activeTrackId,
  enabled,
  muted,
  onPlaybackChange,
}) => {
  const synthRef = useRef<AmbientCafeSynth | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playingRef = useRef(false);
  const attemptingElRef = useRef(false);
  const mutedRef = useRef(muted);
  const onChangeRef = useRef(onPlaybackChange);

  mutedRef.current = muted;
  onChangeRef.current = onPlaybackChange;

  const activeTracks = tracks.filter((t) => t.active && t.audioUrl);
  const currentTrack =
    activeTracks.find((t) => t.id === activeTrackId) || activeTracks[0] || null;
  const trackUrl = currentTrack?.audioUrl || '';

  useEffect(() => {
    if (synthRef.current) {
      synthRef.current.setMuted(muted);
    }
    if (audioRef.current) {
      audioRef.current.muted = muted;
    }
  }, [muted]);

  useEffect(() => {
    if (!enabled || !trackUrl) {
      playingRef.current = false;
      synthRef.current?.stop();
      if (audioRef.current) {
        audioRef.current.pause();
      }
      onChangeRef.current?.(false);
      return;
    }

    let disposed = false;
    const isSynth = trackUrl.startsWith('synth://');

    if (isSynth && !synthRef.current) {
      synthRef.current = new AmbientCafeSynth();
    }

    const detachListeners = () => {
      window.removeEventListener('pointerdown', handleGesture, true);
      window.removeEventListener('touchstart', handleGesture, true);
      window.removeEventListener('click', handleGesture, true);
      window.removeEventListener('keydown', handleGesture, true);
    };

    const startSyncOrAsync = () => {
      if (disposed || playingRef.current) return;

      if (isSynth) {
        if (audioRef.current) audioRef.current.pause();
        const synth = synthRef.current!;
        synth.setMuted(mutedRef.current);
        const running = synth.start(trackUrl);
        if (running) {
          playingRef.current = true;
          detachListeners();
          onChangeRef.current?.(true);
        }
        return;
      }

      if (attemptingElRef.current) return;
      synthRef.current?.pause();
      const el = audioRef.current;
      if (!el) return;
      if (el.getAttribute('src') !== trackUrl) {
        el.src = trackUrl;
      }
      el.loop = true;
      el.muted = mutedRef.current;
      el.volume = 0.55;
      attemptingElRef.current = true;
      el.play()
        .then(() => {
          attemptingElRef.current = false;
          if (!disposed) {
            playingRef.current = true;
            detachListeners();
            onChangeRef.current?.(true);
          }
        })
        .catch(() => {
          attemptingElRef.current = false;
        });
    };

    function handleGesture() {
      startSyncOrAsync();
    }

    // Immediate attempt on scan / page load
    startSyncOrAsync();

    // Always attach gesture unlock until confirmed playing
    if (!playingRef.current) {
      window.addEventListener('pointerdown', handleGesture, { capture: true, passive: true });
      window.addEventListener('touchstart', handleGesture, { capture: true, passive: true });
      window.addEventListener('click', handleGesture, { capture: true, passive: true });
      window.addEventListener('keydown', handleGesture, { capture: true, passive: true });
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && !playingRef.current) {
        startSyncOrAsync();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      disposed = true;
      playingRef.current = false;
      detachListeners();
      document.removeEventListener('visibilitychange', handleVisibility);
      synthRef.current?.pause();
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, [enabled, trackUrl]);

  // Ensure AudioContext fully closes only on unmount
  useEffect(() => {
    return () => {
      synthRef.current?.stop();
    };
  }, []);

  return <audio ref={audioRef} preload="auto" playsInline className="hidden" />;
};
