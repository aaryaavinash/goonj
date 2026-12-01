import {
  AlertCircle,
  Heart,
  ListMusic,
  Loader2,
  Maximize2,
  Mic2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Speaker,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { memo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { usePlayer, usePlayerProgress } from '../../services/player/PlayerContext';
import { formatDuration } from '../../utils/format';
import { AmbientLightLayer } from '../ambient/AmbientLightLayer';
import { Artwork } from '../common/Artwork';

export const BottomPlayer = memo(function BottomPlayer() {
  const location = useLocation();
  const {
    currentTrack,
    isPlaying,
    isBuffering,
    volume,
    isMuted,
    isShuffled,
    repeatMode,
    playbackError,
    likedIds,
    outputDevices,
    selectedOutputId,
    supportsOutputRouting,
    togglePlayPause,
    nextTrack,
    prevTrack,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    toggleLike,
    clearError,
    selectOutputDevice,
  } = usePlayer();
  const { currentTime, duration } = usePlayerProgress();

  if (location.pathname === '/now-playing') {
    return null;
  }

  const totalDur = duration || currentTrack?.durationSec || 0;
  const progressPct = totalDur > 0 ? Math.min(100, (currentTime / totalDur) * 100) : 0;
  const isLiked = currentTrack ? likedIds.has(currentTrack.id) : false;

  const artistLink = currentTrack?.artistId
    ? `/artist/${currentTrack.artistId.split(':')[0]}/${currentTrack.artistId.split(':')[1]}`
    : null;

  return (
    <div className="fixed bottom-[60px] md:bottom-0 inset-x-0 z-40">
      <AnimatePresence>
        {playbackError && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.16 }}
            role="alert"
            className="bg-red-950/95 border-t border-red-800 text-red-100 px-4 py-2 text-xs flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle size={15} className="text-red-400 shrink-0" />
              <span className="truncate">{playbackError}</span>
            </div>
            <button
              type="button"
              onClick={clearError}
              aria-label="Dismiss error"
              className="p-1 rounded hover:bg-red-900 shrink-0"
            >
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <footer
        aria-label="Persistent music player"
        className="relative overflow-hidden border-t border-zinc-200 dark:border-[#282E33] bg-white/90 dark:bg-[#0B0E11]/88 backdrop-blur-xl"
      >
        <AmbientLightLayer variant="bottom-player" />

        {/* Mobile ultra-thin progress indicator */}
        <div className="relative z-10 md:hidden h-0.5 w-full bg-zinc-200 dark:bg-[#282E33]">
          <div
            className="h-full bg-[#B7FF3C] transition-[width] duration-150"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="relative z-10 px-3 sm:px-5 h-[68px] md:h-[82px] grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(220px,1fr)_minmax(340px,1.5fr)_minmax(220px,1fr)] items-center gap-3 md:gap-4">
          {/* Left: Track artwork, title, artist, like */}
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/now-playing" className="shrink-0">
              <Artwork
                src={currentTrack?.artworkUrl}
                alt={currentTrack?.title || 'No track loaded'}
                className="w-11 h-11 md:w-12 md:h-12 rounded-lg"
                iconSize={18}
              />
            </Link>

            <div className="min-w-0 flex-1">
              <Link
                to="/now-playing"
                className="block text-sm font-semibold text-zinc-900 dark:text-white truncate hover:underline"
              >
                {currentTrack ? currentTrack.title : 'Ready to Play'}
              </Link>
              <div className="text-xs text-zinc-500 dark:text-[#A4A9B0] truncate">
                {currentTrack ? (
                  artistLink ? (
                    <Link to={artistLink} className="hover:underline">
                      {currentTrack.artist}
                    </Link>
                  ) : (
                    currentTrack.artist
                  )
                ) : (
                  'Choose a track from Home or Search'
                )}
              </div>
            </div>

            {currentTrack && (
              <div className="flex items-center gap-0.5 shrink-0">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.85 }}
                  onClick={() => void toggleLike(currentTrack)}
                  aria-label={isLiked ? 'Unlike song' : 'Like song'}
                  className={`p-2 rounded-lg transition-colors shrink-0 ${
                    isLiked
                      ? 'text-[#B7FF3C]'
                      : 'text-zinc-400 dark:text-[#A4A9B0] hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  <Heart size={16} fill={isLiked ? 'currentColor' : 'none'} />
                </motion.button>

                <Link
                  to="/now-playing"
                  aria-label="Open fullscreen lyrics"
                  title="Fullscreen Lyrics"
                  className="md:hidden p-2 rounded-lg text-zinc-500 dark:text-[#A4A9B0] hover:text-[#B7FF3C] transition-colors shrink-0"
                >
                  <Mic2 size={16} />
                </Link>
              </div>
            )}
          </div>

          {/* Center: Transport + Progress Bar */}
          <div className="flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-2 md:gap-4">
              <button
                type="button"
                onClick={toggleShuffle}
                aria-label="Toggle shuffle"
                className={`hidden sm:inline-flex p-2 rounded-lg transition-colors ${
                  isShuffled
                    ? 'text-[#B7FF3C]'
                    : 'text-zinc-500 dark:text-[#A4A9B0] hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                <Shuffle size={16} />
              </button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={prevTrack}
                disabled={!currentTrack}
                aria-label="Previous track"
                className="p-2 rounded-lg text-zinc-600 dark:text-zinc-200 hover:text-zinc-900 dark:hover:text-white disabled:opacity-40 transition-colors"
              >
                <SkipBack size={18} fill="currentColor" />
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={togglePlayPause}
                disabled={!currentTrack}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-10 h-10 rounded-full bg-[#B7FF3C] text-[#080A0C] hover:brightness-95 disabled:opacity-40 flex items-center justify-center transition-colors"
              >
                {isBuffering ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : isPlaying ? (
                  <Pause size={18} fill="currentColor" />
                ) : (
                  <Play size={18} fill="currentColor" className="ml-0.5" />
                )}
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={nextTrack}
                disabled={!currentTrack}
                aria-label="Next track"
                className="p-2 rounded-lg text-zinc-600 dark:text-zinc-200 hover:text-zinc-900 dark:hover:text-white disabled:opacity-40 transition-colors"
              >
                <SkipForward size={18} fill="currentColor" />
              </motion.button>

              <button
                type="button"
                onClick={cycleRepeat}
                aria-label={`Repeat: ${repeatMode}`}
                title={`Repeat: ${repeatMode}`}
                className={`hidden sm:inline-flex p-2 rounded-lg transition-colors ${
                  repeatMode !== 'off'
                    ? 'text-[#B7FF3C]'
                    : 'text-zinc-500 dark:text-[#A4A9B0] hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {repeatMode === 'one' ? <Repeat1 size={16} /> : <Repeat size={16} />}
              </button>
            </div>

            <div className="hidden md:flex items-center gap-2.5 w-full max-w-lg">
              <span className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-[#A4A9B0] w-10 text-right">
                {formatDuration(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={totalDur || 100}
                step={0.5}
                value={Math.min(currentTime, totalDur || 100)}
                disabled={!currentTrack}
                aria-label="Playback progress"
                onChange={(e) => seek(parseFloat(e.target.value))}
                style={{
                  background: `linear-gradient(to right, #B7FF3C ${progressPct}%, rgba(164, 169, 176, 0.25) ${progressPct}%)`,
                }}
                className="mx-range flex-1 h-1 rounded-full"
              />
              <span className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-[#A4A9B0] w-10">
                {formatDuration(totalDur)}
              </span>
            </div>
          </div>

          {/* Right: Output Device, Volume, Queue, Full-screen */}
          <div className="hidden md:flex items-center justify-end gap-1.5">
            {supportsOutputRouting && outputDevices.length > 0 && (
              <div className="relative flex items-center mr-1" title="Audio Output Device">
                <Speaker size={14} className="text-zinc-400 mr-1" />
                <select
                  aria-label="Audio output device"
                  value={selectedOutputId}
                  onChange={(e) => void selectOutputDevice(e.target.value)}
                  className="max-w-[110px] text-[11px] bg-zinc-100 dark:bg-[#15191D] border border-zinc-200 dark:border-[#282E33] rounded-md px-1.5 py-1 text-zinc-700 dark:text-[#A4A9B0] truncate focus:outline-none focus:ring-1 focus:ring-[#B7FF3C]"
                >
                  {outputDevices.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className="p-2 rounded-lg text-zinc-500 dark:text-[#A4A9B0] hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              {isMuted || volume === 0 ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>

            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={isMuted ? 0 : volume}
              aria-label="Volume"
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              style={{
                background: `linear-gradient(to right, #B7FF3C ${(isMuted ? 0 : volume) * 100}%, rgba(164, 169, 176, 0.25) ${(isMuted ? 0 : volume) * 100}%)`,
              }}
              className="mx-range w-20 lg:w-24 h-1 rounded-full"
            />

            <Link
              to="/now-playing"
              aria-label="Open fullscreen lyrics"
              title="Fullscreen Lyrics"
              className="p-2 rounded-lg text-zinc-500 dark:text-[#A4A9B0] hover:text-[#B7FF3C] transition-colors"
            >
              <Mic2 size={17} />
            </Link>

            <Link
              to="/queue"
              aria-label="Open listening queue"
              title="Listening Queue"
              className={`p-2 rounded-lg transition-colors ${
                location.pathname === '/queue'
                  ? 'text-[#B7FF3C]'
                  : 'text-zinc-500 dark:text-[#A4A9B0] hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <ListMusic size={17} />
            </Link>

            <Link
              to="/now-playing"
              aria-label="Full-screen player"
              title="Full-screen player"
              className="p-2 rounded-lg text-zinc-500 dark:text-[#A4A9B0] hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              <Maximize2 size={16} />
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
});
