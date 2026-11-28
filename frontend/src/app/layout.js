import { Toaster } from 'react-hot-toast';
import './globals.css';

export const metadata = {
  title: 'ស្ទូឌីយោភាពយន្ត AI ខ្មែរ | AI Khmer Movie Studio',
  description:
    'កម្មវិធីបកប្រែ និងបញ្ចូលសំឡេងភាពយន្តពីគ្រប់ភាសាទៅជាភាសាខ្មែរដោយប្រើ AI',
};

export default function RootLayout({ children }) {
  return (
    <html lang="km" className="dark">
      <body className="bg-[#0a0e1a] text-[#f1f5f9] antialiased selection:bg-[#3b82f6]/30 selection:text-white">
        {children}
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#111827',
              color: '#f1f5f9',
              border: '1px solid #1e2d4a',
              borderRadius: '12px',
              fontSize: '14px',
            },
          }}
        />
      </body>
    </html>
  );
}
