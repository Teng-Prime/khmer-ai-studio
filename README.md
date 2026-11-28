# ស្ទូឌីយោភាពយន្ត AI ខ្មែរ (AI Khmer Movie Studio)

A professional web application for translating and dubbing movies from any language into **Khmer (ភាសាខ្មែរ)** using AI transcription, translation, character voice cloning/synthesis, and audio-video mixing.

កម្មវិធីគេហទំព័រអាជីពសម្រាប់បកប្រែ និងបញ្ចូលសំឡេងភាពយន្តពីគ្រប់ភាសាទៅជា **ភាសាខ្មែរ** ដោយប្រើប្រាស់បច្ចេកវិទ្យា AI។

---

## Prerequisites / តម្រូវការមុនដំឡើង

- **Node.js** 18+ (LTS recommended)
- **MySQL** 8.0+
- **FFmpeg** (installed and available in system PATH)

---

## Setup Instructions / ការណែនាំអំពីការដំឡើង

### 1. Clone & Navigate / ចូលទៅកាន់ថតគម្រោង
```bash
cd khmer-studio
```

### 2. Database Setup / ការដំឡើងមូលដ្ឋានទិន្នន័យ (MySQL)
Create the database and import the schema:
```bash
mysql -u root -p < database/schema.sql
```
ឬបើក MySQL client រួចដំណើរការកូដក្នុង `database/schema.sql`។

### 3. Backend Setup / ការដំឡើង Backend (Node.js + Express)
```bash
cd backend
cp .env.example .env
# Edit .env with your MySQL credentials, JWT_SECRET, ENCRYPTION_KEY, and API keys
npm install
npm run dev
```
Backend server will run on `http://localhost:5000`.

### 4. Frontend Setup / ការដំឡើង Frontend (Next.js 14)
```bash
cd frontend
cp .env.local.example .env.local
npm install
npm run dev
```
Frontend will run on `http://localhost:3000`.

### 5. Open in Browser / បើកក្នុងកម្មវិធីរុករក
Visit [http://localhost:3000](http://localhost:3000), create an account at `/register`, and start creating Khmer movie dubbing projects!

---

## Project Structure

- `frontend/` — Next.js 14 (App Router), Tailwind CSS, Zustand, Lucide Icons, React Dropzone
- `backend/` — Node.js, Express, MySQL2, JWT Auth, Multer (up to 5GB video upload), SSE Progress
- `database/` — MySQL schema (`schema.sql`)
