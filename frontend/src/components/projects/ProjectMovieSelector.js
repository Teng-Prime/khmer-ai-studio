'use client';

import { useEffect, useState } from 'react';
import { Film, Video } from 'lucide-react';
import api from '../../lib/api';

export default function ProjectMovieSelector({
  selectedProjectId,
  selectedMovieId,
  onSelectProject,
  onSelectMovie,
}) {
  const [projects, setProjects] = useState([]);
  const [movies, setMovies] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadingMovies, setLoadingMovies] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const { data } = await api.get('/projects', {
          params: { page: 1, limit: 100 },
        });
        if (!active) return;
        const list = data.projects || [];
        setProjects(list);
        if (!selectedProjectId && list.length > 0 && onSelectProject) {
          onSelectProject(String(list[0].id));
        }
      } catch {
        // ignore
      } finally {
        if (active) setLoadingProjects(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [selectedProjectId, onSelectProject]);

  useEffect(() => {
    if (!selectedProjectId) {
      setMovies([]);
      return;
    }
    let active = true;
    const loadMovies = async () => {
      setLoadingMovies(true);
      try {
        const { data } = await api.get('/movies', {
          params: { projectId: selectedProjectId },
        });
        if (!active) return;
        const list = data.movies || [];
        setMovies(list);
        if (list.length > 0 && onSelectMovie) {
          const exists = list.some((m) => String(m.id) === String(selectedMovieId));
          if (!exists) onSelectMovie(String(list[0].id), list[0]);
        } else if (onSelectMovie) {
          onSelectMovie('', null);
        }
      } catch {
        if (active) setMovies([]);
      } finally {
        if (active) setLoadingMovies(false);
      }
    };
    loadMovies();
  }, [selectedProjectId, selectedMovieId, onSelectMovie]);

  return (
    <div className="glass-card rounded-2xl p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
      <div>
        <label className="flex items-center gap-1.5 text-xs font-medium text-[#94a3b8] mb-1.5">
          <Film className="w-3.5 h-3.5 text-[#3b82f6]" />
          <span>ជ្រើសរើសគម្រោងភាពយន្ត</span>
        </label>
        <select
          value={selectedProjectId || ''}
          disabled={loadingProjects}
          onChange={(e) => onSelectProject && onSelectProject(e.target.value)}
          className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] focus:border-[#3b82f6] text-[#f1f5f9] px-3.5 py-2.5 text-sm outline-none"
        >
          {projects.length === 0 ? (
            <option value="">មិនមានគម្រោងទេ</option>
          ) : (
            projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))
          )}
        </select>
      </div>

      <div>
        <label className="flex items-center gap-1.5 text-xs font-medium text-[#94a3b8] mb-1.5">
          <Video className="w-3.5 h-3.5 text-[#8b5cf6]" />
          <span>ជ្រើសរើសឯកសារភាពយន្ត</span>
        </label>
        <select
          value={selectedMovieId || ''}
          disabled={loadingMovies || movies.length === 0}
          onChange={(e) => {
            const val = e.target.value;
            const found = movies.find((m) => String(m.id) === String(val)) || null;
            onSelectMovie && onSelectMovie(val, found);
          }}
          className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] focus:border-[#3b82f6] text-[#f1f5f9] px-3.5 py-2.5 text-sm outline-none"
        >
          {movies.length === 0 ? (
            <option value="">
              {loadingMovies ? 'កំពុងផ្ទុក...' : 'មិនមានភាពយន្តក្នុងគម្រោងនេះទេ'}
            </option>
          ) : (
            movies.map((m) => (
              <option key={m.id} value={m.id}>
                {m.original_filename}
              </option>
            ))
          )}
        </select>
      </div>
    </div>
  );
}
