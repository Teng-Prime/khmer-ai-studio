'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Compass,
  Search,
  Download,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  Clock,
  Globe,
  Sparkles,
  Film,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../../lib/api';
import { DISCOVERY_CATEGORIES } from '../../../lib/constants';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Spinner from '../../../components/ui/Spinner';

export default function MovieDiscoveryPage() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('popular');
  const [language, setLanguage] = useState('');
  const [country, setCountry] = useState('');
  const [year, setYear] = useState('');
  const [genre, setGenre] = useState('');
  const [person, setPerson] = useState('');

  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [importingId, setImportingId] = useState(null);
  const [importedMap, setImportedMap] = useState({});
  const [dubbingId, setDubbingId] = useState(null);

  const handleSearch = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/discovery/search', {
        params: {
          q: query.trim() || undefined,
          category,
          language: language || undefined,
          country: country.trim() || undefined,
          year: year.trim() || undefined,
          genre: genre.trim() || undefined,
          person: person.trim() || undefined,
        },
      });
      const list = data.data?.results || data.results || data.data || [];
      setResults(Array.isArray(list) ? list : []);
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'មិនអាចស្វែងរកភាពយន្តបានទេ'
      );
    } finally {
      setLoading(false);
    }
  }, [query, category, language, country, year, genre, person]);

  useEffect(() => {
    handleSearch();
  }, [category]); // trigger on category change

  const handleImport = async (movie) => {
    const key = `${movie.sourceName || movie.source}-${movie.externalId || movie.id}`;
    setImportingId(key);
    try {
      const { data } = await api.post('/library/import', {
        sourceName: movie.sourceName || movie.source,
        externalId: movie.externalId || movie.id,
        title: movie.title,
        url: movie.downloadUrl || movie.originalUrl || movie.url,
        posterUrl: movie.posterUrl || movie.thumbnail,
        description: movie.description,
        originalLanguage: movie.originalLanguage || movie.language || 'en',
        licenseInfo: movie.licenseInfo || movie.license,
        attribution: movie.attribution,
        duration: movie.duration,
        releaseYear: movie.releaseYear || movie.year,
      });
      const imported = data.data || data.libraryItem || data;
      setImportedMap((prev) => ({ ...prev, [key]: imported }));
      toast.success('នាំចូលភាពយន្តទៅបណ្ណាល័យជោគជ័យ!');
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'មិនអាចនាំចូលភាពយន្តបានទេ'
      );
    } finally {
      setImportingId(null);
    }
  };

  const handleStartKhmerDubbing = async (libraryId) => {
    setDubbingId(libraryId);
    try {
      const { data } = await api.post(`/library/${libraryId}/start-khmer-dubbing`);
      const projectId = data.data?.projectId || data.projectId;
      toast.success('បានចាប់ផ្តើមដំណើរការបកប្រែជាភាសាខ្មែរ!');
      if (projectId) {
        router.push(`/studio/projects/${projectId}`);
      } else {
        router.push('/studio/library');
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'មិនអាចចាប់ផ្តើមបកប្រែបានទេ'
      );
    } finally {
      setDubbingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f1f5f9] flex items-center gap-2.5">
          <Compass className="w-6 h-6 text-[#06b6d4]" />
          <span>ស្វែងរកភាពយន្ត (Movie Discovery)</span>
        </h1>
        <p className="text-sm text-[#94a3b8] mt-1">
          ស្វែងរកភាពយន្តសាធារណៈ និងទិន្នន័យភាពយន្តពីប្រភពផ្លូវការ ដើម្បីនាំចូលមកបកប្រែជាភាសាខ្មែរ
        </p>
      </div>

      {/* Search & Filters */}
      <Card>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSearch();
          }}
          className="space-y-4"
        >
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <Input
                icon={Search}
                placeholder="ស្វែងរកចំណងជើងភាពយន្ត តួសម្តែង ឬអ្នកដឹកនាំ..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <Button type="submit" loading={loading}>
              <Search className="w-4 h-4" />
              <span>ស្វែងរក</span>
            </Button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] px-3 py-2 text-xs outline-none"
            >
              <option value="">ភាសាដើម៖ ទាំងអស់</option>
              <option value="en">អង់គ្លេស (English)</option>
              <option value="zh">ចិន (Chinese)</option>
              <option value="ko">កូរ៉េ (Korean)</option>
              <option value="ja">ជប៉ុន (Japanese)</option>
              <option value="th">ថៃ (Thai)</option>
            </select>

            <input
              type="text"
              placeholder="ប្រទេស (ឧ. US, CN, KR)"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] placeholder-[#64748b] px-3 py-2 text-xs outline-none"
            />

            <input
              type="text"
              placeholder="ឆ្នាំផលិត (ឧ. 2024)"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] placeholder-[#64748b] px-3 py-2 text-xs outline-none"
            />

            <input
              type="text"
              placeholder="ប្រភេទ (Genre)"
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] placeholder-[#64748b] px-3 py-2 text-xs outline-none"
            />

            <input
              type="text"
              placeholder="តួសម្តែង / អ្នកដឹកនាំ"
              value={person}
              onChange={(e) => setPerson(e.target.value)}
              className="rounded-xl bg-[#0d1225] border border-[#1e2d4a] text-[#f1f5f9] placeholder-[#64748b] px-3 py-2 text-xs outline-none"
            />
          </div>
        </form>
      </Card>

      {/* Category Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {DISCOVERY_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setCategory(cat.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all ${
              category === cat.id
                ? 'bg-gradient-to-r from-[#06b6d4] to-[#3b82f6] text-white shadow-glow'
                : 'bg-[#111827] text-[#94a3b8] border border-[#1e2d4a] hover:text-[#f1f5f9]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <Spinner size="lg" />
          <p className="text-sm text-[#94a3b8]">កំពុងស្វែងរកភាពយន្ត...</p>
        </div>
      ) : results.length === 0 ? (
        <Card className="py-14 text-center">
          <Film className="w-12 h-12 text-[#3b82f6] mx-auto mb-3 opacity-80" />
          <p className="text-sm text-[#94a3b8]">
            រកមិនឃើញភាពយន្តទេ សូមសាកល្បងពាក្យគន្លឹះ ឬប្រភេទផ្សេងទៀត។
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {results.map((movie) => {
            const key = `${movie.sourceName || movie.source}-${movie.externalId || movie.id}`;
            const imported = importedMap[key];
            const permitsImport = Boolean(movie.permitsImport);

            return (
              <div
                key={key}
                className="glass-card rounded-2xl overflow-hidden flex flex-col justify-between border border-[#1e2d4a] hover:border-[#3b82f6]/50 transition-all"
              >
                <div>
                  <div className="relative h-44 bg-[#0d1225] overflow-hidden">
                    {movie.posterUrl || movie.thumbnail ? (
                      <img
                        src={movie.posterUrl || movie.thumbnail}
                        alt={movie.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#334155]">
                        <Film className="w-12 h-12" />
                      </div>
                    )}
                    <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-black/70 backdrop-blur text-[10px] font-medium text-[#f1f5f9]">
                        {movie.sourceLabel || movie.sourceName || movie.source}
                      </span>
                    </div>
                    <div className="absolute top-2.5 right-2.5">
                      {permitsImport ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/85 text-[10px] font-medium text-white">
                          <ShieldCheck className="w-3 h-3" />
                          អនុញ្ញាតនាំចូល
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/85 text-[10px] font-medium text-white">
                          <ShieldAlert className="w-3 h-3" />
                          ទិន្នន័យ/ផ្លូវការ
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-4 space-y-2">
                    <h3 className="text-sm font-semibold text-[#f1f5f9] line-clamp-1">
                      {movie.title}
                    </h3>
                    <p className="text-xs text-[#94a3b8] line-clamp-2 min-h-[2rem]">
                      {movie.description || 'គ្មានការពិពណ៌នា'}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#64748b] pt-1">
                      <span className="inline-flex items-center gap-1">
                        <Globe className="w-3 h-3 text-[#06b6d4]" />
                        {movie.originalLanguage || movie.language || 'en'}
                      </span>
                      {movie.duration && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#8b5cf6]" />
                          {Math.round(Number(movie.duration) / 60)} នាទី
                        </span>
                      )}
                      {(movie.releaseYear || movie.year) && (
                        <span>{movie.releaseYear || movie.year}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-4 pt-0 space-y-2">
                  {permitsImport ? (
                    imported ? (
                      <Button
                        size="sm"
                        className="w-full"
                        loading={dubbingId === imported.id}
                        onClick={() => handleStartKhmerDubbing(imported.id)}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>ចាប់ផ្ដើមបកប្រែជាភាសាខ្មែរ</span>
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        className="w-full"
                        loading={importingId === key}
                        onClick={() => handleImport(movie)}
                      >
                        <Download className="w-3.5 h-3.5 text-[#06b6d4]" />
                        <span>នាំចូលភាពយន្ត (Import)</span>
                      </Button>
                    )
                  ) : (
                    <a
                      href={movie.originalUrl || movie.officialUrl || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block"
                    >
                      <Button size="sm" variant="secondary" className="w-full">
                        <ExternalLink className="w-3.5 h-3.5 text-[#f59e0b]" />
                        <span>មើលតំណផ្លូវការ</span>
                      </Button>
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
