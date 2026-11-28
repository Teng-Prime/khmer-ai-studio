'use client';

import { useEffect, useState } from 'react';
import { History, Download, Film } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { API_BASE_URL } from '../../../lib/api';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import Progress from '../../../components/ui/Progress';
import Spinner from '../../../components/ui/Spinner';

export default function HistoryPage() {
  const [projects, setProjects] = useState([]);
  const [exportsList, setExportsList] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadHistory = async () => {
      try {
        const { data } = await api.get('/projects', {
          params: { page: 1, limit: 50 },
        });
        const projList = data.projects || [];
        if (!active) return;
        setProjects(projList);

        const exportResults = await Promise.allSettled(
          projList.map((p) => api.get(`/export/project/${p.id}`))
        );
        const collected = [];
        exportResults.forEach((res, idx) => {
          if (res.status === 'fulfilled') {
            const jobs =
              res.value.data?.data ||
              res.value.data?.jobs ||
              res.value.data?.exports ||
              [];
            jobs.forEach((j) =>
              collected.push({ ...j, project_name: projList[idx].name })
            );
          }
        });
        if (active) setExportsList(collected);
      } catch {
        toast.error('មិនអាចទាញយកប្រវត្តិការងារបានទេ');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadHistory();
    return () => {
      active = false;
    };
  }, []);

  const handleDownload = (jobId, format = 'mp4') => {
    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem('khmer_studio_token')
        : '';
    const url = `${API_BASE_URL}/export/${jobId}/download?format=${format}${
      token ? `&token=${encodeURIComponent(token)}` : ''
    }`;
    window.open(url, '_blank');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f1f5f9]">ប្រវត្តិការងារ</h1>
        <p className="text-sm text-[#94a3b8] mt-1">
          តាមដានប្រវត្តិគម្រោង និងការនាំចេញភាពយន្តភាសាខ្មែរទាំងអស់
        </p>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Export Jobs */}
          <Card
            header={
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#10b981]" />
                <span className="text-sm font-semibold text-[#f1f5f9]">
                  ប្រវត្តិការនាំចេញ (Export Jobs)
                </span>
              </div>
            }
          >
            {exportsList.length === 0 ? (
              <p className="text-sm text-[#94a3b8] py-6 text-center">
                មិនទាន់មានប្រវត្តិការនាំចេញនៅឡើយទេ
              </p>
            ) : (
              <div className="space-y-3">
                {exportsList.map((job) => (
                  <div
                    key={job.id}
                    className="p-4 rounded-xl bg-[#0d1225] border border-[#1e2d4a] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center gap-2.5">
                        <span className="text-sm font-semibold text-[#f1f5f9]">
                          {job.project_name || `គម្រោង #${job.project_id}`}
                        </span>
                        <Badge status={job.status === 'queued' ? 'processing' : job.status} />
                      </div>
                      <p className="text-xs text-[#94a3b8]">
                        {job.output_filename || 'កំពុងរៀបចំឯកសារ...'} •{' '}
                        {new Date(job.created_at).toLocaleString('km-KH')}
                      </p>
                      {job.status === 'processing' && (
                        <Progress value={job.progress || 0} className="max-w-md pt-1" />
                      )}
                    </div>

                    {job.status === 'completed' && (
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          onClick={() => handleDownload(job.id, 'mp4')}
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>ទាញយក MP4</span>
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Project Activity */}
          <Card
            header={
              <div className="flex items-center gap-2">
                <Film className="w-4 h-4 text-[#3b82f6]" />
                <span className="text-sm font-semibold text-[#f1f5f9]">
                  សកម្មភាពគម្រោងទាំងអស់
                </span>
              </div>
            }
          >
            {projects.length === 0 ? (
              <p className="text-sm text-[#94a3b8] py-6 text-center">
                មិនទាន់មានគម្រោងទេ
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {projects.map((p) => (
                  <div
                    key={p.id}
                    className="py-3 flex items-center justify-between gap-4 text-sm"
                  >
                    <div>
                      <p className="font-medium text-[#f1f5f9]">{p.name}</p>
                      <p className="text-xs text-[#94a3b8]">
                        បានធ្វើបច្ចុប្បន្នភាព៖{' '}
                        {new Date(p.updated_at || p.created_at).toLocaleString('km-KH')}
                      </p>
                    </div>
                    <Badge status={p.status} />
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
