import { useQuery } from '@tanstack/react-query';
import { ListMusic, Plus } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { EmptyState } from '../components/common/EmptyState';
import { PlaylistCard } from '../components/music/PlaylistCard';
import {
  createUserPlaylist,
  getUserPlaylists,
} from '../database/repositories/libraryRepository';
import { fetchHomeFeed } from '../services/music/musicApi';
import type { Playlist } from '../types/music';

export function Playlists() {
  const [userPlaylists, setUserPlaylists] = useState<Playlist[]>([]);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const { data: homeFeed } = useQuery({
    queryKey: ['home-feed'],
    queryFn: ({ signal }) => fetchHomeFeed(signal),
    staleTime: 4 * 60 * 1000,
  });

  const refresh = () => {
    getUserPlaylists().then(setUserPlaylists).catch(() => {});
  };

  useEffect(() => {
    refresh();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await createUserPlaylist(name, description);
    setName('');
    setDescription('');
    setCreating(false);
    refresh();
  };

  return (
    <div className="space-y-8 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white">
            Your Playlists
          </h1>
          <p className="text-sm text-zinc-500 dark:text-[#A4A9B0] mt-1">
            Create and manage playlists locally in your browser — no account required.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#B7FF3C] text-[#080A0C] text-xs font-semibold hover:brightness-95"
        >
          <Plus size={15} />
          <span>New Playlist</span>
        </button>
      </div>

      {creating && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] p-5 space-y-3 max-w-lg"
        >
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
            Create Playlist
          </h2>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Playlist name"
            autoFocus
            className="w-full px-3.5 py-2 text-sm rounded-lg border border-zinc-300 dark:border-[#282E33] bg-zinc-50 dark:bg-[#101316] text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#B7FF3C]"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optional)"
            className="w-full px-3.5 py-2 text-sm rounded-lg border border-zinc-300 dark:border-[#282E33] bg-zinc-50 dark:bg-[#101316] text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#B7FF3C]"
          />
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#B7FF3C] text-[#080A0C] text-xs font-semibold"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-[#282E33] text-xs font-medium text-zinc-600 dark:text-[#A4A9B0]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {userPlaylists.length === 0 ? (
        <EmptyState
          icon={ListMusic}
          title="No custom playlists yet"
          description="Create a playlist to collect tracks from any provider."
          action={
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="px-4 py-2 rounded-full bg-[#B7FF3C] text-[#080A0C] text-xs font-semibold"
            >
              Create First Playlist
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
          {userPlaylists.map((pl) => (
            <PlaylistCard key={pl.id} playlist={pl} />
          ))}
        </div>
      )}

      {(homeFeed?.popularPlaylists.length ?? 0) > 0 && (
        <section className="space-y-4 pt-4">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">
            Curated Provider Playlists
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
            {(homeFeed?.popularPlaylists ?? []).map((pl) => (
              <PlaylistCard key={pl.id} playlist={pl} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
