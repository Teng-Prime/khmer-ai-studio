'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Film,
  Sparkles,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Progress from '../../../components/ui/Progress';
import MovieUploader from '../../../components/upload/MovieUploader';
import { useProjects } from '../../../hooks/useProjects';
import { useUpload } from '../../../hooks/useUpload';
import { SOURCE_LANGUAGES } from '../../../lib/constants';

const STEPS = [
  { id: 1, title: 'ព័ត៌មានគម្រោង', icon: FileText },
  { id: 2, title: 'ផ្ទុកឡើងភាពយន្ត', icon: Film },
  { id: 3, title: 'ពិនិត្យ និងបង្កើត', icon: Sparkles },
];

export default function NewProjectPage() {
  const router = useRouter();
  const { createProject } = useProjects();
  const { uploadFile, progress, uploading } = useUpload();

  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sourceLanguage, setSourceLanguage] = useState('auto');
  const [selectedFile, setSelectedFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleNext = () => {
    if (step === 1 && !name.trim()) {
      toast.error('សូមបញ្ចូលឈ្មោះគម្រោង');
      return;
    }
    setStep((s) => Math.min(3, s + 1));
  };

  const handleCreate = async () => {
    if (!name.trim()) {
      toast.error('សូមបញ្ចូលឈ្មោះគម្រោង');
      setStep(1);
      return;
    }

    setSubmitting(true);
    try {
      const project = await createProject({
        name: name.trim(),
        description: description.trim(),
        source_language: sourceLanguage,
      });

      if (selectedFile) {
        await uploadFile(selectedFile, project.id);
      }

      toast.success('បង្កើតគម្រោងជោគជ័យ!');
      router.push(`/studio/projects/${project.id}`);
    } catch (err) {
      toast.error(
        err.response?.data?.message || err.message || 'មានបញ្ហាក្នុងការបង្កើតគម្រោង'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[#f1f5f9]">បង្កើតគម្រោងថ្មី</h1>
        <p className="text-sm text-[#94a3b8] mt-1">
          បំពេញព័ត៌មាន និងផ្ទុកឡើងភាពយន្តដើម្បីចាប់ផ្តើមបកប្រែជាភាសាខ្មែរ
        </p>
      </div>

      {/* Stepper */}
      <div className="glass-card rounded-2xl p-5">
        <div className="flex items-center justify-between">
          {STEPS.map((s, idx) => {
            const Icon = s.icon;
            const done = step > s.id;
            const current = step === s.id;
            return (
              <div key={s.id} className="flex items-center flex-1 last:flex-none">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-all ${
                      done
                        ? 'bg-[#10b981]/20 border-[#10b981] text-[#10b981]'
                        : current
                        ? 'bg-gradient-to-br from-[#3b82f6] to-[#8b5cf6] border-transparent text-white shadow-glow'
                        : 'bg-[#0d1225] border-[#1e2d4a] text-[#64748b]'
                    }`}
                  >
                    {done ? <Check className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                  </div>
                  <div className="hidden sm:block">
                    <p className="text-xs text-[#64748b]">ជំហាន {s.id}</p>
                    <p
                      className={`text-sm font-semibold ${
                        current || done ? 'text-[#f1f5f9]' : 'text-[#64748b]'
                      }`}
                    >
                      {s.title}
                    </p>
                  </div>
                </div>
                {idx < STEPS.length - 1 && (
                  <div
                    className={`flex-1 h-0.5 mx-4 rounded-full ${
                      step > s.id ? 'bg-[#10b981]' : 'bg-[#1e2d4a]'
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Step Content */}
      <Card>
        {step === 1 && (
          <div className="space-y-5">
            <Input
              id="projectName"
              label="ឈ្មោះគម្រោងភាពយន្ត *"
              placeholder="ឧទាហរណ៍៖ Avatar - បកប្រែខ្មែរ"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />

            <div>
              <label
                htmlFor="projectDesc"
                className="block text-sm font-medium text-[#cbd5e1] mb-1.5"
              >
                ការពិពណ៌នា
              </label>
              <textarea
                id="projectDesc"
                rows={4}
                placeholder="ព័ត៌មានបន្ថែមអំពីភាពយន្ត ឬកំណត់សម្គាល់..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] focus:border-[#3b82f6] text-[#f1f5f9] placeholder-[#64748b] p-3.5 text-sm outline-none transition-colors focus:ring-2 focus:ring-[#3b82f6]/20"
              />
            </div>

            <div>
              <label
                htmlFor="sourceLang"
                className="block text-sm font-medium text-[#cbd5e1] mb-1.5"
              >
                ភាសាដើមនៃភាពយន្ត (គោលដៅ៖ ភាសាខ្មែរ)
              </label>
              <select
                id="sourceLang"
                value={sourceLanguage}
                onChange={(e) => setSourceLanguage(e.target.value)}
                className="w-full rounded-xl bg-[#0d1225] border border-[#1e2d4a] focus:border-[#3b82f6] text-[#f1f5f9] px-4 py-2.5 text-sm outline-none"
              >
                {SOURCE_LANGUAGES.map((lang) => (
                  <option key={lang.id} value={lang.id}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#f1f5f9]">
                ផ្ទុកឡើងឯកសារភាពយន្ត
              </h2>
              <p className="text-xs text-[#94a3b8] mt-1">
                អ្នកអាចជ្រើសរើសភាពយន្តឥឡូវនេះ ឬរំលងដើម្បីផ្ទុកឡើងពេលក្រោយ។
              </p>
            </div>
            <MovieUploader
              selectedFile={selectedFile}
              onFileSelect={(file) => setSelectedFile(file)}
            />
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <h2 className="text-base font-semibold text-[#f1f5f9]">
              ពិនិត្យព័ត៌មានគម្រោង
            </h2>
            <div className="rounded-xl bg-[#0d1225] border border-[#1e2d4a] p-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-[#94a3b8]">ឈ្មោះគម្រោង៖</span>
                <span className="text-[#f1f5f9] font-semibold">{name}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#94a3b8]">ភាសាដើម → គោលដៅ៖</span>
                <span className="text-[#06b6d4] font-medium">
                  {sourceLanguage} → ភាសាខ្មែរ (km-KH)
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#94a3b8]">ឯកសារភាពយន្ត៖</span>
                <span className="text-[#f1f5f9]">
                  {selectedFile
                    ? `${selectedFile.name} (${(
                        selectedFile.size /
                        (1024 * 1024)
                      ).toFixed(2)} MB)`
                    : 'មិនទាន់ជ្រើសរើស (អាចផ្ទុកឡើងពេលក្រោយ)'}
                </span>
              </div>
              {description && (
                <div className="pt-2 border-t border-[#1e2d4a]">
                  <span className="text-[#94a3b8] block mb-1">ការពិពណ៌នា៖</span>
                  <p className="text-[#cbd5e1] text-xs">{description}</p>
                </div>
              )}
            </div>

            {uploading && (
              <Progress
                value={progress}
                label="កំពុងបង្កើត និងផ្ទុកឡើងភាពយន្ត..."
              />
            )}
          </div>
        )}

        {/* Footer Buttons */}
        <div className="mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
          <Button
            variant="secondary"
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            disabled={step === 1 || submitting}
          >
            <ChevronLeft className="w-4 h-4" />
            <span>ថយក្រោយ</span>
          </Button>

          {step < 3 ? (
            <Button onClick={handleNext}>
              <span>បន្ទាប់</span>
              <ChevronRight className="w-4 h-4" />
            </Button>
          ) : (
            <Button loading={submitting} onClick={handleCreate}>
              <Sparkles className="w-4 h-4" />
              <span>បង្កើតគម្រោងឥឡូវនេះ</span>
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
