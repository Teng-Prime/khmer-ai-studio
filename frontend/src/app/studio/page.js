'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import {
  Film,
  Video,
  Clock,
  Type,
  Plus,
  Upload,
  Activity,
  ArrowRight,
} from 'lucide-react';
import StatsCard from '../../components/dashboard/StatsCard';
import ProjectCard from '../../components/projects/ProjectCard';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Progress from '../../components/ui/Progress';
import { useProjects } from '../../hooks/useProjects';
import { useAuth } from '../../hooks/useAuth';

export default function StudioDashboardPage() {
  const { user } = useAuth();
  const {
    projects,
    stats,
    activeJobs,
    loading,
    fetchProjects,
    fetchStats,
    deleteProject,
  } = useProjects();

  useEffect(() => {
    fetchStats();
    fetchProjects({ page: 1, limit: 6 });
  }, [fetchProjects, fetchStats]);

  const hoursDubbed = ((Number(stats.total_duration_seconds) || 0) / 3600).toFixed(1);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#f1f5f9]">
            សួស្តី, {user?.name || 'អ្នកដឹកនាំ'} 👋
          </h1>
          <p className="text-sm text-[#94a3b8] mt-1">
            សូមស្វាគមន៍មកកាន់ផ្ទាំងគ្រប់គ្រងស្ទូឌីយោបញ្ចូលសំឡេងភាពយន្ត AI ខ្មែរ
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link href="/studio/new-project">
            <Button>
              <Plus className="w-4 h-4" />
              <span>បង្កើតគម្រោងថ្មី</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatsCard
          title="គម្រោងសរុប"
          value={loading ? '...' : stats.total_projects || 0}
          subtitle={`បានបញ្ចប់ ${stats.completed_projects || 0} គម្រោង`}
          icon={Film}
          accent="blue"
        />
        <StatsCard
          title="ភាពយន្តបានផ្ទុកឡើង"
          value={loading ? '...' : stats.total_movies || 0}
          subtitle={`កំពុងដំណើរការ ${stats.processing_projects || 0}`}
          icon={Video}
          accent="purple"
        />
        <StatsCard
          title="ម៉ោងបញ្ចូលសំឡេង"
          value={loading ? '...' : `${hoursDubbed} ម៉ោង`}
          subtitle="រយៈពេលវីដេអូសរុប"
          icon={Clock}
          accent="cyan"
        />
        <StatsCard
          title="បន្ទាត់សន្ទនាខ្មែរ"
          value={loading ? '...' : stats.total_khmer_lines || 0}
          subtitle="បានបកប្រែជាភាសាខ្មែរ"
          icon={Type}
          accent="green"
        />
      </div>

      {/* Quick Actions & Processing Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card
          className="lg:col-span-1"
          header={
            <span className="text-sm font-semibold text-[#f1f5f9]">
              សកម្មភាពរហ័ស
            </span>
          }
        >
          <div className="space-y-3">
            <Link href="/studio/new-project" className="block">
              <div className="p-4 rounded-xl bg-gradient-to-r from-[#3b82f6]/15 to-[#8b5cf6]/15 border border-[#3b82f6]/30 hover:border-[#3b82f6]/60 transition-all flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#3b82f6]/20 flex items-center justify-center text-[#3b82f6]">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#f1f5f9]">
                    បង្កើតគម្រោងថ្មី
                  </p>
                  <p className="text-xs text-[#94a3b8]">
                    ចាប់ផ្តើមគម្រោងបញ្ចូលសំឡេងខ្មែរថ្មី
                  </p>
                </div>
              </div>
            </Link>

            <Link href="/studio/new-project?step=2" className="block">
              <div className="p-4 rounded-xl bg-white/[0.02] border border-[#1e2d4a] hover:border-[#06b6d4]/50 transition-all flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#06b6d4]/15 flex items-center justify-center text-[#06b6d4]">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#f1f5f9]">
                    ផ្ទុកឡើងភាពយន្ត
                  </p>
                  <p className="text-xs text-[#94a3b8]">
                    MP4, MKV, MOV, WEBM រហូតដល់ 5GB
                  </p>
                </div>
              </div>
            </Link>
          </div>
        </Card>

        <Card
          className="lg:col-span-2"
          header={
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#3b82f6]" />
              <span className="text-sm font-semibold text-[#f1f5f9]">
                ជួររង់ចាំដំណើរការ (Processing Queue)
              </span>
            </div>
          }
        >
          {activeJobs.length === 0 ? (
            <div className="py-8 text-center text-sm text-[#94a3b8]">
              មិនមានកិច្ចការកំពុងដំណើរការនៅពេលនេះទេ
            </div>
          ) : (
            <div className="space-y-3">
              {activeJobs.map((job) => (
                <div
                  key={job.id}
                  className="p-3.5 rounded-xl bg-[#0d1225] border border-[#1e2d4a] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-[#f1f5f9]">
                        {job.project_name} — {job.original_filename}
                      </p>
                      <p className="text-xs text-[#94a3b8]">
                        ដំណាក់កាល: {job.job_type}
                      </p>
                    </div>
                    <Badge status="processing" />
                  </div>
                  <Progress value={job.progress} />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Recent Projects */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#f1f5f9]">
            គម្រោងភាពយន្តថ្មីៗ
          </h2>
          <Link
            href="/studio/projects"
            className="inline-flex items-center gap-1.5 text-sm text-[#3b82f6] hover:text-[#60a5fa] font-medium"
          >
            <span>មើលទាំងអស់</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="glass-card rounded-2xl p-5 h-48 animate-pulse"
              />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <Card className="text-center py-12">
            <Film className="w-12 h-12 text-[#3b82f6] mx-auto mb-3 opacity-80" />
            <h3 className="text-base font-semibold text-[#f1f5f9]">
              មិនទាន់មានគម្រោងនៅឡើយទេ
            </h3>
            <p className="text-sm text-[#94a3b8] mt-1 mb-5">
              ចាប់ផ្តើមបង្កើតគម្រោងភាពយន្តដំបូងរបស់អ្នកដើម្បីបកប្រែ និងបញ្ចូលសំឡេងខ្មែរ
            </p>
            <Link href="/studio/new-project">
              <Button>
                <Plus className="w-4 h-4" />
                <span>បង្កើតគម្រោងដំបូង</span>
              </Button>
            </Link>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                onDelete={(p) => deleteProject(p.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
