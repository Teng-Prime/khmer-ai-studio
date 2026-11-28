import { create } from 'zustand';
import api from '../lib/api';

const TOKEN_KEY = 'khmer_studio_token';
const USER_KEY = 'khmer_studio_user';

export const useStore = create((set, get) => ({
  // Auth state
  user:
    typeof window !== 'undefined'
      ? JSON.parse(localStorage.getItem(USER_KEY) || 'null')
      : null,
  token:
    typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null,
  isAuthenticated:
    typeof window !== 'undefined' ? Boolean(localStorage.getItem(TOKEN_KEY)) : false,
  authLoading: false,

  // Projects state
  projects: [],
  pagination: { page: 1, limit: 12, total: 0, totalPages: 1 },
  stats: {
    total_projects: 0,
    completed_projects: 0,
    processing_projects: 0,
    total_movies: 0,
    total_duration_seconds: 0,
    total_khmer_lines: 0,
  },
  activeJobs: [],
  projectsLoading: false,
  projectsError: null,

  // Auth actions
  setAuth: (token, user) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    }
    set({ token, user, isAuthenticated: true });
  },

  clearAuth: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }
    set({ token: null, user: null, isAuthenticated: false });
  },

  login: async (email, password) => {
    set({ authLoading: true });
    try {
      const { data } = await api.post('/auth/login', { email, password });
      get().setAuth(data.token, data.user);
      return data;
    } finally {
      set({ authLoading: false });
    }
  },

  register: async (name, email, password) => {
    set({ authLoading: true });
    try {
      const { data } = await api.post('/auth/register', {
        name,
        email,
        password,
      });
      get().setAuth(data.token, data.user);
      return data;
    } finally {
      set({ authLoading: false });
    }
  },

  getMe: async () => {
    set({ authLoading: true });
    try {
      const { data } = await api.get('/auth/me');
      if (typeof window !== 'undefined') {
        localStorage.setItem(USER_KEY, JSON.stringify(data.user));
      }
      set({ user: data.user, isAuthenticated: true });
      return data.user;
    } catch (err) {
      get().clearAuth();
      throw err;
    } finally {
      set({ authLoading: false });
    }
  },

  logout: () => {
    get().clearAuth();
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  },

  // Project actions
  fetchProjects: async (params = {}) => {
    set({ projectsLoading: true, projectsError: null });
    try {
      const { data } = await api.get('/projects', { params });
      set({
        projects: data.projects || [],
        pagination: data.pagination || {
          page: 1,
          limit: 12,
          total: 0,
          totalPages: 1,
        },
      });
      return data;
    } catch (err) {
      const msg = err.response?.data?.message || 'មិនអាចទាញយកបញ្ជីគម្រោងបានទេ';
      set({ projectsError: msg });
      throw err;
    } finally {
      set({ projectsLoading: false });
    }
  },

  fetchStats: async () => {
    try {
      const { data } = await api.get('/projects/stats');
      set({
        stats: data.stats || get().stats,
        activeJobs: data.activeJobs || [],
      });
      return data;
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    }
  },

  createProject: async (payload) => {
    const { data } = await api.post('/projects', payload);
    set((state) => ({
      projects: [data.project, ...state.projects],
    }));
    return data.project;
  },

  deleteProject: async (id) => {
    await api.delete(`/projects/${id}`);
    set((state) => ({
      projects: state.projects.filter((p) => p.id !== Number(id)),
    }));
  },
}));
