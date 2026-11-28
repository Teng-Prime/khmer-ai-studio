'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Film, Plus, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import ProjectCard from '../../../components/projects/ProjectCard';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Card from '../../../components/ui/Card';
import Modal from '../../../components/ui/Modal';
import { useProjects } from '../../../hooks/useProjects';

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'processing', label: 'Processing' },
  { id: 'completed', label: 'Completed' },
  { id: 'error', label: 'Error' },
];

export default function ProjectsPage() {
  const { projects, pagination, loading, fetchProjects, deleteProject } =
    useProjects();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProjects({
        page,
        limit: 9,
        status: statusFilter,
        search: search.trim() || undefined,
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [page, statusFilter, search, fetchProjects]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteProject(deleteTarget.id);
      toast.success('Project deleted successfully');
      setDeleteTarget(null);
    } catch {
      toast.error('Failed to delete project');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#f1f5f9]">Movie Projects</h1>
          <p className="text-sm text-[#94a3b8] mt-1">
            Manage all your Khmer translation and AI dubbing projects
          </p>
        </div>
        <Link href="/studio/new-project">
          <Button>
            <Plus className="w-4 h-4" />
            <span>Create New Project</span>
          </Button>
        </Link>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setStatusFilter(tab.id);
                setPage(1);
              }}
              className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${
                statusFilter === tab.id
                  ? 'bg-[#3b82f6] text-white shadow-glow'
                  : 'bg-[#111827] text-[#94a3b8] border border-[#1e2d4a] hover:text-[#f1f5f9]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="w-full md:w-72">
          <Input
            placeholder="Search projects..."
            icon={Search}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="glass-card rounded-2xl p-5 h-52 animate-pulse"
            />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <Card className="text-center py-14">
          <Film className="w-12 h-12 text-[#3b82f6] mx-auto mb-3 opacity-80" />
          <h3 className="text-base font-semibold text-[#f1f5f9]">
            No projects found
          </h3>
          <p className="text-sm text-[#94a3b8] mt-1 mb-5">
            Create your first project or adjust your search filters
          </p>
          <Link href="/studio/new-project">
            <Button>
              <Plus className="w-4 h-4" />
              <span>Create First Project</span>
            </Button>
          </Link>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                onDelete={(p) => setDeleteTarget(p)}
              />
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </Button>
              <span className="text-sm text-[#94a3b8]">
                Page {page} / {pagination.totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          )}
        </>
      )}

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Confirm Delete Project"
      >
        <p className="text-sm text-[#94a3b8] mb-6">
          Are you sure you want to delete{' '}
          <span className="text-[#f1f5f9] font-semibold">
            {deleteTarget?.name}
          </span>
          ? This action cannot be undone.
        </p>
        <div className="flex items-center justify-end gap-3">
          <Button
            variant="secondary"
            onClick={() => setDeleteTarget(null)}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={deleting}
            onClick={handleConfirmDelete}
          >
            Delete Project
          </Button>
        </div>
      </Modal>
    </div>
  );
}
