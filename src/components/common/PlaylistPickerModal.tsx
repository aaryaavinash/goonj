import { Check, Plus, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import {
  addTrackToUserPlaylist,
  createUserPlaylist,
  getUserPlaylists,
} from '../../database/repositories/libraryRepository';
import type { Playlist, Track } from '../../types/music';
import { Artwork } from './Artwork';

interface PlaylistPickerModalProps {
  track: Track | null;
  onClose: () => void;
  onAdded?: (playlistName: string) => void;
}

export function PlaylistPickerModal({ track, onClose, onAdded }: PlaylistPickerModalProps) {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!track) return;
    getUserPlaylists().then(setPlaylists).catch(() => {});
  }, [track]);

  const handleAdd = async (pl: Playlist) => {
    if (!track) return;
    await addTrackToUserPlaylist(pl.id, track);
    onAdded?.(pl.name);
    onClose();
  };

  const handleCreate = async () => {
    if (!track) return;
    const trimmed = newName.trim();
    if (!trimmed) return;
    const created = await createUserPlaylist(trimmed, '', [track]);
    setNewName('');
    setCreating(false);
    onAdded?.(created.name);
    onClose();
  };

  return (
    <AnimatePresence>
      {track && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Add to playlist"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-md rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#101316] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-[#282E33]">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
                Add to Playlist
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-zinc-500 dark:text-[#A4A9B0] hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-[#1B2025]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-[#282E33] flex items-center gap-3 bg-zinc-50 dark:bg-[#15191D]">
              <Artwork src={track.artworkUrl} alt={track.title} className="w-10 h-10 rounded-lg" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-zinc-900 dark:text-white truncate">
                  {track.title}
                </p>
                <p className="text-xs text-zinc-500 dark:text-[#A4A9B0] truncate">{track.artist}</p>
              </div>
            </div>

            <div
              data-lenis-prevent
              className="p-4 space-y-2 max-h-64 overflow-y-auto custom-scroll"
            >
              {playlists.length === 0 && !creating ? (
                <p className="text-xs text-zinc-500 dark:text-[#A4A9B0] py-4 text-center">
                  You have no playlists yet. Create your first playlist below.
                </p>
              ) : (
                playlists.map((pl) => {
                  const alreadyIn = pl.tracks?.some((t) => t.id === track.id);
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      disabled={alreadyIn}
                      onClick={() => void handleAdd(pl)}
                      className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-[#282E33] bg-zinc-50 dark:bg-[#15191D] hover:bg-zinc-100 dark:hover:bg-[#1B2025] disabled:opacity-60 text-left transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-zinc-900 dark:text-white truncate">
                          {pl.name}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-[#A4A9B0]">
                          {pl.trackCount} {pl.trackCount === 1 ? 'track' : 'tracks'}
                        </p>
                      </div>
                      {alreadyIn ? (
                        <Check size={16} className="text-[#54E68A] shrink-0" />
                      ) : (
                        <Plus size={16} className="text-zinc-400 shrink-0" />
                      )}
                    </button>
                  );
                })
              )}
            </div>

            <div className="px-5 py-4 border-t border-zinc-200 dark:border-[#282E33]">
              {creating ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleCreate();
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Playlist name..."
                    autoFocus
                    className="flex-1 px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-[#282E33] bg-white dark:bg-[#15191D] text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#B7FF3C]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#B7FF3C] text-[#080A0C] text-xs font-semibold hover:brightness-95 whitespace-nowrap"
                  >
                    Create &amp; Add
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setCreating(true)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-zinc-300 dark:border-[#282E33] text-xs font-semibold text-zinc-800 dark:text-white hover:bg-zinc-100 dark:hover:bg-[#1B2025] transition-colors"
                >
                  <Plus size={15} />
                  <span>Create New Playlist</span>
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
