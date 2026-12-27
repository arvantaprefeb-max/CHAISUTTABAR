import React, { useEffect, useRef, useState } from 'react';
import { signInWithPopup, type User } from 'firebase/auth';
import type { UploadTask } from 'firebase/storage';
import {
  Check,
  Music2,
  Pause,
  Play,
  Plus,
  Power,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AmbientCafeSynth } from '../../lib/ambientAudio';
import { auth, googleProvider, isSafeMediaUrl, OWNER_ADMIN_EMAIL, slugifyId } from '../../lib/firebase';
import { removeMusicTrack, saveMusicTrack, saveSiteSettings } from '../../lib/menuService';
import { removeStorageFileByUrl, uploadCafeAudio } from '../../lib/storage';
import type { MusicTrack, SiteSettings } from '../../types/menu';

interface AdminMusicTabProps {
  sessionToken: string | null;
  user?: User | null;
  isAuthorizedAdmin?: boolean;
  settings: SiteSettings;
  tracks: MusicTrack[];
  onDataChanged: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export const AdminMusicTab: React.FC<AdminMusicTabProps> = ({
  sessionToken,
  user,
  isAuthorizedAdmin,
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
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [connectingGoogle, setConnectingGoogle] = useState(false);
  const [busy, setBusy] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const synthRef = useRef<AmbientCafeSynth | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const uploadTaskRef = useRef<UploadTask | null>(null);
  const cancelUploadRef = useRef<(() => void) | null>(null);

  const stopPreview = () => {
    synthRef.current?.stop();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPreviewId(null);
  };

  useEffect(() => {
    const audioEl = audioRef.current;
    return () => {
      synthRef.current?.stop();
      audioEl?.pause();
      cancelUploadRef.current?.();
      uploadTaskRef.current?.cancel();
    };
  }, []);

  const handleConnectGoogleForStorage = async () => {
    setUploadError('');
    setConnectingGoogle(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onNotify('Google admin connected. Direct Firebase Storage uploads are now enabled.');
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Google sign-in was canceled or blocked.'
      );
    } finally {
      setConnectingGoogle(false);
    }
  };

  const handleCancelUpload = () => {
    if (cancelUploadRef.current) {
      cancelUploadRef.current();
    } else {
      uploadTaskRef.current?.cancel();
    }
    cancelUploadRef.current = null;
    uploadTaskRef.current = null;
    setUploading(false);
    setUploadPercent(0);
  };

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
      const target = tracks.find((t) => t.id === trackId);
      if (target && !target.active) {
        await saveMusicTrack({ ...target, active: true }, sessionToken);
      }
      await saveSiteSettings({ ...settings, activeTrackId: trackId }, sessionToken);
      await onDataChanged();
      onNotify('Active café track updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not set active track.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleTrackEnabled = async (track: MusicTrack) => {
    setBusy(true);
    try {
      const nextActive = !track.active;
      await saveMusicTrack({ ...track, active: nextActive }, sessionToken);
      if (!nextActive && settings.activeTrackId === track.id) {
        const fallback = tracks.find((t) => t.id !== track.id && t.active);
        await saveSiteSettings({ ...settings, activeTrackId: fallback?.id || '' }, sessionToken);
      }
      await onDataChanged();
      onNotify(`${track.title} ${nextActive ? 'enabled' : 'disabled'}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update track status.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploading(true);
    setUploadPercent(0);
    try {
      const url = await uploadCafeAudio(file, sessionToken, {
        onProgress: setUploadPercent,
        onTask: (task) => {
          uploadTaskRef.current = task;
        },
        onCancelHandler: (cancelFn) => {
          cancelUploadRef.current = cancelFn;
        },
      });

      const resolvedTitle =
        title.trim() ||
        file.name
          .replace(/\.[^.]+$/, '')
          .replace(/[-_]+/g, ' ')
          .trim() ||
        'Café Song';

      const id = `track-${slugifyId(resolvedTitle)}-${Date.now().toString(36)}`;
      await saveMusicTrack(
        {
          id,
          title: resolvedTitle,
          artist: artist.trim() || 'Café Selection',
          mood: mood.trim() || 'Lo-Fi Café',
          audioUrl: url,
          durationLabel: 'Loop',
          isBuiltin: false,
          active: true,
          sortOrder: tracks.length + 1,
        },
        sessionToken
      );
      await saveSiteSettings({ ...settings, activeTrackId: id, musicEnabled: true }, sessionToken);
      await onDataChanged();
      setTitle('');
      setArtist('');
      setAudioUrl('');
      setUploadPercent(0);
      onNotify(`"${resolvedTitle}" uploaded and set as your active café song.`);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not upload audio file. Please try again.';
      setUploadError(msg);
      onNotify(msg, 'error');
    } finally {
      cancelUploadRef.current = null;
      uploadTaskRef.current = null;
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAddTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedUrl = audioUrl.trim();
    if (!trimmedTitle || !trimmedUrl) return;
    if (!isSafeMediaUrl(trimmedUrl)) {
      onNotify('Please enter a valid audio URL (https://, /uploads/, or upload a file).', 'error');
      return;
    }

    setBusy(true);
    setUploadError('');
    try {
      const id = `track-${slugifyId(trimmedTitle)}-${Date.now().toString(36)}`;
      await saveMusicTrack(
        {
          id,
          title: trimmedTitle,
          artist: artist.trim() || 'Café Selection',
          mood: mood.trim() || 'Lo-Fi Café',
          audioUrl: trimmedUrl,
          durationLabel: 'Loop',
          isBuiltin: false,
          active: true,
          sortOrder: tracks.length + 1,
        },
        sessionToken
      );
      await saveSiteSettings({ ...settings, activeTrackId: id }, sessionToken);
      await onDataChanged();
      setTitle('');
      setArtist('');
      setAudioUrl('');
      setUploadPercent(0);
      onNotify('New café track saved and set active.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not add music track.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTrack = async (track: MusicTrack) => {
    if (previewId === track.id) {
      stopPreview();
    }
    setBusy(true);
    try {
      await removeMusicTrack(track.id, sessionToken);
      if (!track.isBuiltin && track.audioUrl && !track.audioUrl.startsWith('/uploads/')) {
        await removeStorageFileByUrl(track.audioUrl);
      }
      if (settings.activeTrackId === track.id) {
        const remaining = tracks.find((t) => t.id !== track.id && t.active);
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
      <div className="bg-white rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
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
          className={`px-4 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto ${
            settings.musicEnabled
              ? 'bg-[#315C43] text-[#F6EEDC]'
              : 'bg-[#EDE2C9] text-[#594638]'
          }`}
        >
          {settings.musicEnabled ? 'Music Enabled' : 'Music Off'}
        </button>
      </div>

      {/* Firebase Storage Authorization Banner (non-blocking) */}
      {!isAuthorizedAdmin && (
        <div className="bg-[#D8B96C]/25 rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-[#594638]">
            <ShieldCheck className="w-4 h-4 text-[#315C43] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-medium text-[#315C43]">
                Connect Google admin for large Firebase Storage uploads (up to 15 MB)
              </p>
              <p>
                {user && !isAuthorizedAdmin
                  ? `Signed in as ${user.email}. Use ${OWNER_ADMIN_EMAIL} to authorize Firebase Storage uploads.`
                  : 'Upload MP3, WAV, OGG, or M4A directly (up to 15 MB here, or 4 MB on Vercel serverless). Sign in with Google admin once Firebase Storage is enabled for permanent cloud hosting.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={connectingGoogle}
            onClick={handleConnectGoogleForStorage}
            className="px-4 py-2 rounded-full bg-[#315C43] text-[#F6EEDC] text-xs font-medium hover:bg-[#244532] disabled:opacity-50 whitespace-nowrap cursor-pointer shrink-0 self-start sm:self-auto"
          >
            {connectingGoogle ? 'Connecting...' : 'Connect Google'}
          </button>
        </div>
      )}

      {/* Add / Upload Track Form */}
      <form onSubmit={handleAddTrack} className="bg-white rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-semibold text-[#315C43]">
            Add or Upload Track
          </h3>
          <span className="text-[11px] text-[#594638]">
            MP3, WAV, OGG, or M4A · max 15 MB
          </span>
        </div>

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
            placeholder="Category / Mood (e.g. Lo-Fi Jazz)"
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
          <label
            className={`px-4 h-11 rounded-xl bg-[#A6B58A]/40 text-[#315C43] text-xs font-medium inline-flex items-center justify-center gap-1.5 shrink-0 ${
              uploading ? 'opacity-60 pointer-events-none' : 'cursor-pointer hover:bg-[#A6B58A]/60'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            {uploading ? `Uploading ${uploadPercent}%` : 'Upload Audio'}
            <input
              type="file"
              accept=".mp3,.wav,.ogg,.m4a,.aac,audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/ogg,audio/mp4,audio/x-m4a,audio/aac"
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

        {/* Upload Progress Bar */}
        {uploading && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#315C43]">
              <span className="tabular-nums">Uploading audio… {uploadPercent}%</span>
              <button
                type="button"
                onClick={handleCancelUpload}
                className="inline-flex items-center gap-1 text-[#594638] hover:text-red-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
            </div>
            <div className="h-2 rounded-full bg-[#F6EEDC] overflow-hidden">
              <div
                className="h-full bg-[#315C43] transition-all duration-200"
                style={{ width: `${Math.min(100, Math.max(4, uploadPercent))}%` }}
              />
            </div>
          </div>
        )}

        {uploadError && (
          <p className="text-xs text-red-800 bg-red-50 rounded-xl px-4 py-2.5" role="alert">
            {uploadError}
          </p>
        )}
      </form>

      {/* Track Library */}
      <div className="bg-white rounded-3xl overflow-hidden shadow-sm divide-y divide-[#315C43]/10">
        {tracks.map((track) => {
          const isActive = settings.activeTrackId === track.id;
          return (
            <div
              key={track.id}
              className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                !track.active ? 'bg-[#F6EEDC]/50 opacity-75' : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-[#D8B96C]/30 text-[#315C43] flex items-center justify-center shrink-0">
                  <Music2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-sm text-[#315C43] truncate">
                    {track.title}
                    {!track.active && (
                      <span className="text-[11px] font-normal text-[#594638]"> · Disabled</span>
                    )}
                  </p>
                  <p className="text-xs text-[#594638] truncate">
                    {track.artist} · {track.mood}
                    {track.isBuiltin ? ' · Built-in Ambient' : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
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
                  disabled={busy}
                  onClick={() => handleToggleTrackEnabled(track)}
                  className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                    track.active
                      ? 'bg-[#A6B58A]/35 text-[#315C43] hover:bg-[#A6B58A]/55'
                      : 'bg-[#EDE2C9] text-[#594638] hover:bg-[#D8B96C]/45'
                  }`}
                  aria-label={track.active ? `Disable ${track.title}` : `Enable ${track.title}`}
                  title={track.active ? 'Disable track' : 'Enable track'}
                >
                  <Power className="w-3.5 h-3.5" />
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
