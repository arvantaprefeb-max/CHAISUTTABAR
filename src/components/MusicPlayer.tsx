import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { AmbientCafeSynth } from '../lib/ambientAudio';
import type { MusicTrack } from '../types/menu';

interface MusicPlayerProps {
  tracks: MusicTrack[];
  activeTrackId: string;
  enabled: boolean;
}

export const MusicPlayer: React.FC<MusicPlayerProps> = ({
  tracks,
  activeTrackId,
  enabled,
}) => {
  const activeTracks = tracks.filter((t) => t.active && t.audioUrl);
  const initialIndex = Math.max(
    0,
    activeTracks.findIndex((t) => t.id === activeTrackId)
  );
  const [trackIndex, setTrackIndex] = useState(initialIndex);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const synthRef = useRef<AmbientCafeSynth | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const found = activeTracks.findIndex((t) => t.id === activeTrackId);
    if (found >= 0) {
      setTrackIndex(found);
    }
  }, [activeTrackId, tracks.length]);

  const currentTrack = activeTracks[trackIndex] || activeTracks[0] || null;
  const isSynth = Boolean(currentTrack?.audioUrl?.startsWith('synth://'));

  const stopAll = () => {
    synthRef.current?.stop();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  };

  useEffect(() => {
    if (!enabled || !currentTrack || !isPlaying) {
      stopAll();
      return;
    }

    if (isSynth) {
      if (audioRef.current) audioRef.current.pause();
      if (!synthRef.current) {
        synthRef.current = new AmbientCafeSynth();
      }
      synthRef.current.setMuted(isMuted);
      synthRef.current.start(currentTrack.audioUrl);
    } else {
      synthRef.current?.stop();
      if (audioRef.current) {
        audioRef.current.src = currentTrack.audioUrl;
        audioRef.current.muted = isMuted;
        audioRef.current.loop = true;
        audioRef.current.play().catch(() => {
          setIsPlaying(false);
        });
      }
    }

    return () => {
      stopAll();
    };
  }, [isPlaying, currentTrack?.audioUrl, enabled, isSynth]);

  useEffect(() => {
    if (synthRef.current) {
      synthRef.current.setMuted(isMuted);
    }
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
    }
  }, [isMuted]);

  useEffect(() => {
    return () => stopAll();
  }, []);

  if (!enabled || !currentTrack) {
    return null;
  }

  const handleTogglePlay = () => {
    setIsPlaying((prev) => !prev);
  };

  const handleNext = () => {
    if (activeTracks.length <= 1) return;
    setTrackIndex((prev) => (prev + 1) % activeTracks.length);
  };

  return (
    <div className="fixed bottom-4 left-4 z-30 max-w-[calc(100vw-5.5rem)]">
      <audio ref={audioRef} preload="none" className="hidden" />
      <div
        className="flex items-center gap-1.5 bg-[#315C43]/95 text-[#F6EEDC] backdrop-blur-md rounded-full shadow-lg shadow-[#315C43]/20 px-2 py-1.5 transition-all duration-200"
        role="region"
        aria-label="Café background music player"
      >
        <button
          type="button"
          onClick={handleTogglePlay}
          className="w-9 h-9 min-w-[36px] rounded-full bg-[#F6EEDC] text-[#315C43] flex items-center justify-center hover:bg-[#D8B96C] transition-colors cursor-pointer shrink-0"
          aria-label={isPlaying ? 'Pause café music' : 'Play café music'}
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
        </button>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex items-center gap-2 px-1.5 text-left min-w-0 cursor-pointer"
          aria-label="Toggle music track details"
        >
          <div className="min-w-0 leading-tight">
            <p className="text-xs font-medium text-[#F6EEDC] truncate max-w-[130px] sm:max-w-[170px] whitespace-nowrap">
              {currentTrack.title}
            </p>
            <p className="text-[10px] text-[#F6EEDC]/75 truncate max-w-[130px] sm:max-w-[170px] whitespace-nowrap">
              {isPlaying ? currentTrack.mood : 'Tap play for café vibe'}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setIsMuted((prev) => !prev)}
          className="w-8 h-8 rounded-full flex items-center justify-center text-[#F6EEDC]/90 hover:bg-white/15 transition-colors cursor-pointer shrink-0"
          aria-label={isMuted ? 'Unmute music' : 'Mute music'}
        >
          {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        {expanded && activeTracks.length > 1 && (
          <button
            type="button"
            onClick={handleNext}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#F6EEDC]/90 hover:bg-white/15 transition-colors cursor-pointer shrink-0"
            aria-label="Next track"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
