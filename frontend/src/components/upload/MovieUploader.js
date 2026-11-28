'use client';

import { useCallback, useEffect, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { UploadCloud, FileVideo, X, CheckCircle2, AlertCircle } from 'lucide-react';
import Button from '../ui/Button';
import Progress from '../ui/Progress';
import { useUpload } from '../../hooks/useUpload';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
}

export default function MovieUploader({
  projectId,
  onUploadSuccess,
  selectedFile: externalFile,
  onFileSelect,
  autoUpload = false,
}) {
  const [file, setFile] = useState(externalFile || null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const {
    progress,
    uploading,
    error,
    uploadedMovie,
    uploadFile,
    cancelUpload,
    resetUpload,
  } = useUpload();

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const onDrop = useCallback(
    (acceptedFiles) => {
      if (acceptedFiles && acceptedFiles.length > 0) {
        const chosen = acceptedFiles[0];
        setFile(chosen);
        resetUpload();
        if (onFileSelect) onFileSelect(chosen);
        if (autoUpload && projectId) {
          uploadFile(chosen, projectId)
            .then((movie) => onUploadSuccess && onUploadSuccess(movie))
            .catch(() => {});
        }
      }
    },
    [autoUpload, projectId, onFileSelect, onUploadSuccess, resetUpload, uploadFile]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    accept: {
      'video/mp4': ['.mp4'],
      'video/x-matroska': ['.mkv'],
      'video/quicktime': ['.mov'],
      'video/webm': ['.webm'],
    },
  });

  const handleStartUpload = async () => {
    if (!file || !projectId) return;
    try {
      const movie = await uploadFile(file, projectId);
      if (onUploadSuccess) onUploadSuccess(movie);
    } catch {
      // handled in hook state
    }
  };

  const handleClear = () => {
    if (uploading) cancelUpload();
    setFile(null);
    resetUpload();
    if (onFileSelect) onFileSelect(null);
  };

  return (
    <div className="space-y-4">
      {!file ? (
        <div
          {...getRootProps()}
          className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-200 ${
            isDragActive
              ? 'border-[#3b82f6] bg-[#3b82f6]/10'
              : 'border-[#1e2d4a] bg-[#0d1225]/60 hover:border-[#3b82f6]/60 hover:bg-white/[0.02]'
          }`}
        >
          <input {...getInputProps()} />
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#3b82f6]/15 border border-[#3b82f6]/30 flex items-center justify-center">
            <UploadCloud className="w-7 h-7 text-[#3b82f6]" />
          </div>
          <p className="text-base font-semibold text-[#f1f5f9]">
            {isDragActive
              ? 'ទម្លាក់ឯកសារវីដេអូនៅទីនេះ...'
              : 'អូស និងទម្លាក់ឯកសារភាពយន្តនៅទីនេះ ឬចុចដើម្បីជ្រើសរើស'}
          </p>
          <p className="text-xs text-[#94a3b8] mt-2">
            គាំទ្រទម្រង់: MP4, MKV, MOV, WEBM (ទំហំអតិបរមា 5GB)
          </p>
        </div>
      ) : (
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[#8b5cf6]/15 border border-[#8b5cf6]/30 flex items-center justify-center shrink-0">
                <FileVideo className="w-6 h-6 text-[#8b5cf6]" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#f1f5f9] truncate">
                  {file.name}
                </p>
                <p className="text-xs text-[#94a3b8] mt-0.5">
                  {formatBytes(file.size)} • {file.type || 'Video'}
                </p>
              </div>
            </div>

            {!uploadedMovie && (
              <button
                onClick={handleClear}
                className="p-1.5 rounded-lg text-[#94a3b8] hover:text-[#ef4444] hover:bg-red-500/10 transition-colors"
                title="ដកចេញ"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          {previewUrl && (
            <div className="rounded-xl overflow-hidden bg-black border border-[#1e2d4a]">
              <video
                src={previewUrl}
                controls
                className="w-full max-h-64 object-contain"
              />
            </div>
          )}

          {(uploading || progress > 0) && (
            <Progress
              value={progress}
              label={
                uploadedMovie
                  ? 'ផ្ទុកឡើងបានជោគជ័យ'
                  : 'កំពុងផ្ទុកឡើងទៅម៉ាស៊ីនមេ...'
              }
            />
          )}

          {error && (
            <div className="flex items-center gap-2 text-xs text-[#ef4444] bg-red-500/10 border border-red-500/20 rounded-xl px-3.5 py-2.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {uploadedMovie && (
            <div className="flex items-center gap-2 text-xs text-[#10b981] bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-3.5 py-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>ភាពយន្តត្រូវបានផ្ទុកឡើងដោយជោគជ័យ!</span>
            </div>
          )}

          {projectId && !uploadedMovie && (
            <div className="flex items-center justify-end gap-2">
              {uploading ? (
                <Button variant="danger" size="sm" onClick={cancelUpload}>
                  បោះបង់ការផ្ទុកឡើង
                </Button>
              ) : (
                <Button size="sm" onClick={handleStartUpload}>
                  ចាប់ផ្តើមផ្ទុកឡើង
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
