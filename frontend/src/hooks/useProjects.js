'use client';

import { useStore } from '../store';

export function useProjects() {
  const projects = useStore((s) => s.projects);
  const pagination = useStore((s) => s.pagination);
  const stats = useStore((s) => s.stats);
  const activeJobs = useStore((s) => s.activeJobs);
  const loading = useStore((s) => s.projectsLoading);
  const error = useStore((s) => s.projectsError);
  const fetchProjects = useStore((s) => s.fetchProjects);
  const fetchStats = useStore((s) => s.fetchStats);
  const createProject = useStore((s) => s.createProject);
  const deleteProject = useStore((s) => s.deleteProject);

  return {
    projects,
    pagination,
    stats,
    activeJobs,
    loading,
    error,
    fetchProjects,
    fetchStats,
    createProject,
    deleteProject,
  };
}
