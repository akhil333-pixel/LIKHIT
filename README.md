# Likhit (लिखित) — AI-Powered Legal Document Automation Platform

**Likhit** is a production-minded web platform designed to eliminate repetitive manual typing for legal typists, advocates, and documentation professionals. Users upload identity documents (Aadhaar, PAN, Passport, etc.), Google Gemini Vision extracts the structured personal details, and the platform intelligently maps and formats them into legally vetted contract templates.

The first production use case is the **Indian Rental / Lease Agreement Generator**.

---

## 🏛️ Key Features

1. **Multi-Document Upload with Previews**:
   - Supports JPG, PNG, and PDF files up to 10MB each (max 10 files).
   - Thumbnail previews, remove/replace controls, and upload progress indicators.

2. **Gemini Multimodal Vision Extraction**:
   - Uses Google Gemini API with vision capabilities to analyze identity and property documents.
   - Extracts full legal names, addresses, father/spouse names, dates of birth, ID numbers, and gender.
   - Preserves original spelling and formatting without hallucinating missing fields.
   - Assigns confidence scores (`HIGH`, `MEDIUM`, `LOW`) and flags document warnings.
   - **Strict neutrality**: Does NOT automatically assume who is Landlord or Tenant.

3. **Interactive Role Assignment & Dynamic Review Form**:
   - One-click role assignment: assign extracted document holders as Landlord (Lessor) or Tenant (Lessee).
   - "Swap Landlord & Tenant" shortcut for fast correction.
   - Visual badges distinguishing **AI Extracted** (with confidence), **User Confirmed**, and **Required** fields.
   - Collects property details, rent, security deposit, duration, notice period, utilities, and renewal clauses.
   - Auto-converts numbers to Indian English currency words (e.g. *Twenty-Five Thousand Rupees Only*).

4. **Template Mapping Engine**:
   - Comprehensive, 18-clause Indian Rental Agreement compliant with Indian tenancy practices.
   - Separates legal templates from AI prompts — AI never rewrites clauses arbitrarily.
   - Dynamic token replacement with placeholder tracking.

5. **Realistic Legal Document Preview**:
   - Authentic typewriter-style character reveal with blinking cursor (and instant "Skip" control).
   - Realistic A4 legal document layout with proper paragraph spacing, clause numbering, and signature blocks.
   - Browser print support with print-specific stylesheets (hiding UI controls).

6. **Instant Multi-Format Export**:
   - **Download PDF**: Formatted standard legal PDF with headers, footers, and page numbers.
   - **Download DOCX**: Fully editable Microsoft Word document with proper heading hierarchy.
   - **Copy to Clipboard**: Quick copy of clean document text.
   - **Edit & Regenerate**: Step backwards at any point to tweak details and regenerate.

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+)
- npm (v9+)
- Google Gemini API Key

### Configuration
Your Gemini API Key is configured in `server/.env`:
```env
PORT=3001
GEMINI_API_KEY=your_key_here
UPLOAD_DIR=./uploads
MAX_FILE_SIZE_MB=10
NODE_ENV=development
```

### Running the Application

To run both the Express backend and React frontend concurrently:

```powershell
npm run dev
```

Or run them in separate terminals:

```powershell
# Terminal 1 - Backend (http://localhost:3001)
cd server
npm run dev

# Terminal 2 - Frontend (http://localhost:5173)
cd client
npm run dev
```

Visit **http://localhost:5173** in your browser.

---

## 📁 Project Architecture

```
likhit/
├── client/                      # React 18 + Vite frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── DocumentPreview.jsx    # Realistic A4 legal preview
│   │   │   ├── FileUpload.jsx         # Drag & drop multi-file upload
│   │   │   ├── Layout.jsx             # Responsive legal-tech shell
│   │   │   ├── ReviewForm.jsx         # Dynamic form & role mapper
│   │   │   ├── Stepper.jsx            # 6-step progress stepper
│   │   │   └── TypewriterEffect.jsx   # Typewriter animation component
│   │   ├── context/
│   │   │   └── DocumentContext.jsx    # Global document state manager
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx          # Landing dashboard
│   │   │   ├── NewDocument.jsx        # Template catalog
│   │   │   ├── Upload.jsx             # Document upload & AI processing
│   │   │   ├── ReviewForm.jsx         # Review & edit fields
│   │   │   ├── AgreementPreview.jsx   # Interactive preview
│   │   │   └── Export.jsx             # PDF/DOCX download & copy
│   │   ├── services/
│   │   │   └── api.js                 # Axios API service
│   │   └── utils/
│   │       └── helpers.js             # Currency & number-to-words helpers
│   ├── package.json
│   └── vite.config.js
│
├── server/                      # Express.js backend
│   ├── middleware/
│   │   ├── errorHandler.js      # Centralized error handler
│   │   └── upload.js            # Multer disk storage & validation
│   ├── routes/
│   │   ├── documents.js         # Preview, PDF, DOCX, template routes
│   │   ├── extract.js           # Gemini AI extraction route
│   │   └── upload.js            # Multi-file upload routes
│   ├── schemas/
│   │   └── extraction.js        # Zod validation schemas
│   ├── services/
│   │   ├── documentGen.js       # pdfmake (PDF) & docx generator
│   │   ├── extraction.js        # Gemini Vision extraction service
│   │   └── templateEngine.js    # Placeholders & HTML converter
│   ├── templates/
│   │   └── rental-agreement.js  # 18-clause Indian Rental Agreement
│   ├── utils/
│   │   └── cleanup.js           # Temporary file cleaner
│   ├── index.js                 # Server entry point
│   └── package.json
│
└── package.json                 # Monorepo runner
```

---

## 🔒 Security & Privacy

- **API Keys Kept Server-Side**: Gemini API keys are never exposed to the client.
- **Temporary Storage & Auto-Cleanup**: Uploaded files in `server/uploads/` are swept automatically every hour and deleted.
- **Strict Input Validation**: Zod schemas validate both client payloads and Gemini AI responses before rendering.
- **No Hallucinations**: Prompting strictly instructs the model to return `null` for unreadable fields rather than inventing data.
- **Human in the Loop**: Human review and confirmation are required before final agreement generation.
