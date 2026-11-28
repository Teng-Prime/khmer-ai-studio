'use client';

import { useRef, useState } from 'react';
import { API_BASE_URL } from '../lib/api';

export function useUpload() {
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const [uploadedMovie, setUploadedMovie] = useState(null);
  const xhrRef = useRef(null);

  const uploadFile = (file, projectId) => {
    return new Promise((resolve, reject) => {
      setUploading(true);
      setProgress(0);
      setError(null);
      setUploadedMovie(null);

      const formData = new FormData();
      formData.append('projectId', String(projectId));
      formData.append('movie', file);

      const xhr = new XMLHttpRequest();
      xhrRef.current = xhr;

      xhr.open('POST', `${API_BASE_URL}/movies/upload`, true);

      const token =
        typeof window !== 'undefined'
          ? localStorage.getItem('khmer_studio_token')
          : null;
      if (token) {
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      }

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const percent = Math.round((event.loaded / event.total) * 100);
          setProgress(percent);
        }
      };

      xhr.onload = () => {
        setUploading(false);
        try {
          const data = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300 && data.success) {
            setProgress(100);
            setUploadedMovie(data.movie);
            resolve(data.movie);
          } else {
            const msg = data.message || 'ការផ្ទុកឡើងបរាជ័យ';
            setError(msg);
            reject(new Error(msg));
          }
        } catch {
          const msg = 'មិនអាចអានចម្លើយពីម៉ាស៊ីនមេបានទេ';
          setError(msg);
          reject(new Error(msg));
        }
      };

      xhr.onerror = () => {
        setUploading(false);
        const msg = 'មានបញ្ហាតភ្ជាប់បណ្តាញពេលផ្ទុកឡើង';
        setError(msg);
        reject(new Error(msg));
      };

      xhr.onabort = () => {
        setUploading(false);
        const msg = 'ការផ្ទុកឡើងត្រូវបានបោះបង់';
        setError(msg);
        reject(new Error(msg));
      };

      xhr.send(formData);
    });
  };

  const cancelUpload = () => {
    if (xhrRef.current && uploading) {
      xhrRef.current.abort();
      xhrRef.current = null;
    }
  };

  const resetUpload = () => {
    setProgress(0);
    setUploading(false);
    setError(null);
    setUploadedMovie(null);
  };

  return {
    progress,
    uploading,
    error,
    uploadedMovie,
    uploadFile,
    cancelUpload,
    resetUpload,
  };
}
