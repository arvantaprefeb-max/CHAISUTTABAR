import React, { useEffect, useRef, useState } from 'react';
import { Check, Music2, Pause, Play, Plus, Trash2, Upload } from 'lucide-react';
import { AmbientCafeSynth } from '../../lib/ambientAudio';
import { slugifyId } from '../../lib/firebase';
import { removeMusicTrack, saveMusicTrack, saveSiteSettings } from '../../lib/menuService';
import { removeStorageFileByUrl, uploadCafeAudio } from '../../lib/storage';
import type { MusicTrack, SiteSettings } from '../../types/menu';

interface AdminMusicTabProps {
  sessionToken: string | null;
  settings: SiteSettings;
  tracks: MusicTrack[];
  onDataChanged: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export const AdminMusicTab: React.FC<AdminMusicTabProps> = ({
  sessionToken,
  settings,
  tracks,
  onDataChanged,
  onNotify,
}) => {
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [mood, setMood] = useState('Soft Café Instrumental');
  const [audioUrl, setAudioUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const synthRef = useRef<AmbientCafeSynth | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopPreview = () => {
    synthRef.current?.stop();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPreviewId(null);
  };

  useEffect(() => {
    return () => {
      synthRef.current?.stop();
    };
  }, []);

  const handleTogglePreview = (track: MusicTrack) => {
    if (previewId === track.id) {
      stopPreview();
      return;
    }
    stopPreview();
    if (track.audioUrl.startsWith('synth://')) {
      if (!synthRef.current) {
        synthRef.current = new AmbientCafeSynth();
      }
      synthRef.current.setMuted(false);
      synthRef.current.start(track.audioUrl);
      setPreviewId(track.id);
    } else if (audioRef.current) {
      audioRef.current.src = track.audioUrl;
      audioRef.current.loop = true;
      audioRef.current.volume = 0.55;
      audioRef.current
        .play()
        .then(() => setPreviewId(track.id))
        .catch(() => onNotify('Could not play this audio URL.', 'error'));
    }
  };

  const handleToggleMusicEnabled = async () => {
    setBusy(true);
    try {
      await saveSiteSettings(
        { ...settings, musicEnabled: !settings.musicEnabled },
        sessionToken
      );
      await onDataChanged();
      onNotify(`Background café music ${!settings.musicEnabled ? 'enabled' : 'turned off'}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update setting.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSelectActive = async (trackId: string) => {
    setBusy(true);
    try {
      await saveSiteSettings({ ...settings, activeTrackId: trackId }, sessionToken);
      await onDataChanged();
      onNotify('Active café track updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not set active track.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadCafeAudio(file, sessionToken);
      setAudioUrl(url);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '));
      }
      onNotify('Audio file uploaded. Click Add Track to save.');
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Audio upload failed. Please try MP3, WAV, M4A, or OGG (under 15 MB), or paste a direct audio URL.',
        'error'
      );
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAddTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !audioUrl.trim()) return;
    setBusy(true);
    try {
      const id = `track-${slugifyId(title)}-${Date.now().toString(36)}`;
      await saveMusicTrack({
        id,
        title: title.trim(),
        artist: artist.trim() || 'Café Selection',
        mood: mood.trim() || 'Lo-Fi Café',
        audioUrl: audioUrl.trim(),
        durationLabel: 'Loop',
        isBuiltin: false,
        active: true,
        sortOrder: tracks.length + 1,
      }, sessionToken);
      await saveSiteSettings({ ...settings, activeTrackId: id }, sessionToken);
      await onDataChanged();
      setTitle('');
      setArtist('');
      setAudioUrl('');
      onNotify('New café track added and set active.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not add music track.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTrack = async (track: MusicTrack) => {
    setBusy(true);
    try {
      await removeMusicTrack(track.id, sessionToken);
      if (!track.isBuiltin && track.audioUrl && !track.audioUrl.startsWith('/uploads/')) {
        await removeStorageFileByUrl(track.audioUrl);
      }
      if (settings.activeTrackId === track.id) {
        const remaining = tracks.find((t) => t.id !== track.id);
        await saveSiteSettings({ ...settings, activeTrackId: remaining?.id || '' }, sessionToken);
      }
      await onDataChanged();
      onNotify(`Removed ${track.title}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete track.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <audio ref={audioRef} preload="none" className="hidden" />
      {/* Music Playback Card */}
      <div className="bg-white rounded-3xl p-5 flex items-center justify-between gap-4 shadow-sm">
        <div className="space-y-0.5">
          <h3 className="font-display text-lg font-semibold text-[#315C43]">
            Background Café Music
          </h3>
          <p className="text-xs text-[#594638]">
            Starts softly on load (or on the customer’s first tap on phones that block autoplay). Customers can mute via the header speaker icon.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={handleToggleMusicEnabled}
          className={`px-4 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            settings.musicEnabled
              ? 'bg-[#315C43] text-[#F6EEDC]'
              : 'bg-[#EDE2C9] text-[#594638]'
          }`}
        >
          {settings.musicEnabled ? 'Music Enabled' : 'Music Off'}
        </button>
      </div>

      {/* Add / Upload Track Form */}
      <form onSubmit={handleAddTrack} className="bg-white rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm">
        <h3 className="font-display text-lg font-semibold text-[#315C43]">
          Add or Upload Track
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Track title"
            className="h-11 px-4 rounded-xl bg-[#F6EEDC]/70 text-sm text-[#315C43] outline-none"
          />
          <input
            value={artist}
            onChange={(e) => setArtist(e.target.value)}
            placeholder="Artist / Source"
            className="h-11 px-4 rounded-xl bg-[#F6EEDC]/70 text-sm text-[#315C43] outline-none"
          />
          <input
            value={mood}
            onChange={(e) => setMood(e.target.value)}
            placeholder="Mood (e.g. Lo-Fi Jazz)"
            className="h-11 px-4 rounded-xl bg-[#F6EEDC]/70 text-sm text-[#315C43] outline-none"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            required
            value={audioUrl}
            onChange={(e) => setAudioUrl(e.target.value)}
            placeholder="Upload an MP3/WAV/OGG file or paste a licensed audio URL"
            className="flex-1 h-11 px-4 rounded-xl bg-[#F6EEDC]/70 text-sm text-[#315C43] outline-none"
          />
          <label className="px-4 h-11 rounded-xl bg-[#A6B58A]/40 text-[#315C43] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#A6B58A]/60 shrink-0">
            <Upload className="w-3.5 h-3.5" />
            {uploading ? 'Uploading...' : 'Upload Audio'}
            <input
              type="file"
              accept="audio/*"
              onChange={handleUploadFile}
              className="hidden"
            />
          </label>
          <button
            type="submit"
            disabled={busy || uploading}
            className="px-5 h-11 rounded-xl bg-[#315C43] text-[#F6EEDC] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#244532] disabled:opacity-50 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Track
          </button>
        </div>
      </form>

      {/* Track Library */}
      <div className="bg-white rounded-3xl overflow-hidden shadow-sm divide-y divide-[#315C43]/10">
        {tracks.map((track) => {
          const isActive = settings.activeTrackId === track.id;
          return (
            <div key={track.id} className="p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-[#D8B96C]/30 text-[#315C43] flex items-center justify-center shrink-0">
                  <Music2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-sm text-[#315C43] truncate">
                    {track.title}
                  </p>
                  <p className="text-xs text-[#594638] truncate">
                    {track.artist} · {track.mood}
                    {track.isBuiltin ? ' · Built-in Ambient' : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleTogglePreview(track)}
                  className="w-9 h-9 rounded-full bg-[#F6EEDC] text-[#315C43] flex items-center justify-center hover:bg-[#D8B96C]/50 cursor-pointer"
                  aria-label={previewId === track.id ? `Stop ${track.title}` : `Preview ${track.title}`}
                  title={previewId === track.id ? 'Stop preview' : 'Test play'}
                >
                  {previewId === track.id ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5 ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  disabled={busy || isActive}
                  onClick={() => handleSelectActive(track.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                    isActive
                      ? 'bg-[#315C43] text-[#F6EEDC]'
                      : 'bg-[#F6EEDC] text-[#315C43] hover:bg-[#EDE2C9]'
                  }`}
                >
                  {isActive && <Check className="w-3.5 h-3.5" />}
                  {isActive ? 'Active' : 'Set Active'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDeleteTrack(track)}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[#594638] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                  aria-label={`Delete ${track.title}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
        {tracks.length === 0 && (
          <p className="p-8 text-center text-sm text-[#594638]">No music tracks added yet.</p>
        )}
      </div>
    </div>
  );
};
