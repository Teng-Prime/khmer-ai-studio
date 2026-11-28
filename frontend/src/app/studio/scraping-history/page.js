'use client';

import { useEffect, useState } from 'react';
import { Clock, Search, Download } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../../lib/api';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';
import Spinner from '../../../components/ui/Spinner';

export default function ScrapingHistoryPage() {
  const [tab, setTab] = useState('scraping');
  const [scrapingJobs, setScrapingJobs] = useState([]);
  const [downloadJobs, setDownloadJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const { data } = await api.get('/discovery/history');
        const payload = data.data || data;
        if (!active) return;
        setScrapingJobs(payload.scrapingJobs || payload.scraping || []);
        setDownloadJobs(payload.downloadJobs || payload.downloads || []);
      } catch {
        toast.error('មិនអាចទាញយកប្រវត្តិស្វែងរកបានទេ');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const list = tab === 'scraping' ? scrapingJobs : downloadJobs;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f1f5f9] flex items-center gap-2.5">
          <Clock className="w-6 h-6 text-[#06b6d4]" />
          <span>ប្រវត្តិស្វែងរក និងនាំចូល (Scraping History)</span>
        </h1>
        <p className="text-sm text-[#94a3b8] mt-1">
          តាមដានប្រវត្តិស្វែងរកភាពយន្ត ការទាញយក និងព័ត៌មានអាជ្ញាប័ណ្ណ (License / Attribution)
        </p>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={() => setTab('scraping')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
            tab === 'scraping'
              ? 'bg-[#3b82f6] text-white shadow-glow'
              : 'bg-[#111827] text-[#94a3b8] border border-[#1e2d4a]'
          }`}
        >
          <Search className="w-4 h-4" />
          <span>ប្រវត្តិស្វែងរក ({scrapingJobs.length})</span>
        </button>
        <button
          onClick={() => setTab('downloads')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
            tab === 'downloads'
              ? 'bg-[#3b82f6] text-white shadow-glow'
              : 'bg-[#111827] text-[#94a3b8] border border-[#1e2d4a]'
          }`}
        >
          <Download className="w-4 h-4" />
          <span>ប្រវត្តិទាញយក/នាំចូល ({downloadJobs.length})</span>
        </button>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Spinner size="lg" />
        </div>
      ) : list.length === 0 ? (
        <Card className="py-12 text-center">
          <Clock className="w-12 h-12 text-[#3b82f6] mx-auto mb-3 opacity-80" />
          <p className="text-sm text-[#94a3b8]">មិនទាន់មានប្រវត្តិនៅឡើយទេ</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {list.map((job) => (
            <Card key={job.id} bodyClassName="p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#f1f5f9]">
                      {job.query || job.target_url || job.source_url || `Job #${job.id}`}
                    </span>
                    <Badge
                      status={
                        job.status === 'completed'
                          ? 'completed'
                          : job.status === 'failed'
                          ? 'error'
                          : 'processing'
                      }
                      label={job.status}
                    />
                  </div>
                  <p className="text-xs text-[#94a3b8]">
                    ប្រភព៖ {job.source_name || job.source || '—'} •{' '}
                    {new Date(job.created_at).toLocaleString('km-KH')}
                  </p>
                  {(job.license || job.attribution) && (
                    <p className="text-[11px] text-[#06b6d4]">
                      {job.license || ''} {job.attribution ? `• ${job.attribution}` : ''}
                    </p>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
