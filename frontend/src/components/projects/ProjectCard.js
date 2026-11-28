'use client';

import Link from 'next/link';
import { Film, Calendar, Globe, Trash2, ArrowRight } from 'lucide-react';
import Badge from '../ui/Badge';
import Button from '../ui/Button';

export default function ProjectCard({ project, onDelete }) {
  const formattedDate = project.created_at
    ? new Date(project.created_at).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : '';

  return (
    <div className="glass-card rounded-2xl p-5 flex flex-col justify-between hover:border-[#3b82f6]/40 transition-all duration-200 group">
      <div>
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#3b82f6]/20 to-[#8b5cf6]/20 border border-[#3b82f6]/30 flex items-center justify-center shrink-0">
            <Film className="w-5 h-5 text-[#3b82f6]" />
          </div>
          <Badge status={project.status} />
        </div>

        <Link href={`/studio/projects/${project.id}`}>
          <h3 className="text-base font-semibold text-[#f1f5f9] group-hover:text-[#3b82f6] transition-colors line-clamp-1">
            {project.name}
          </h3>
        </Link>
        <p className="text-xs text-[#94a3b8] mt-1.5 line-clamp-2 min-h-[2rem]">
          {project.description || 'No description'}
        </p>

        <div className="mt-4 pt-3 border-t border-white/[0.06] flex flex-wrap items-center gap-3 text-xs text-[#94a3b8]">
          <span className="inline-flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-[#06b6d4]" />
            {project.source_language || 'auto'} → Khmer
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#8b5cf6]" />
            {formattedDate}
          </span>
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2">
        <Link href={`/studio/projects/${project.id}`} className="flex-1">
          <Button variant="secondary" size="sm" className="w-full justify-between">
            <span>View Project</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </Link>
        {onDelete && (
          <Button
            variant="danger"
            size="sm"
            onClick={() => onDelete(project)}
            aria-label="Delete Project"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
}
