import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 120000,
});

/* ── Request interceptor ──────────────────────────────── */
api.interceptors.request.use(
  (config) => config,
  (error) => Promise.reject(error)
);

/* ── Response interceptor ─────────────────────────────── */
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    let message =
      error.response?.data?.error ||
      error.response?.data?.message;

    // Decode JSON error payload when responseType was 'blob' (e.g. PDF/DOCX download)
    if (!message && error.response?.data instanceof Blob) {
      try {
        const text = await error.response.data.text();
        const parsed = JSON.parse(text);
        message = parsed?.error || parsed?.message;
      } catch {
        // Not JSON
      }
    }

    if (!message) {
      const dataStr = typeof error.response?.data === 'string' ? error.response?.data : '';
      if (
        (error.response?.status === 500 && (dataStr.includes('ECONNREFUSED') || dataStr.includes('Proxy error') || !dataStr)) ||
        error.code === 'ERR_NETWORK' ||
        error.code === 'ECONNREFUSED'
      ) {
        message = 'Cannot connect to backend server on port 3001. Please make sure the backend server is running (run "npm run dev").';
      } else if (error.code === 'ECONNABORTED') {
        message = 'Request timed out. Please try again.';
      } else {
        message = error.message || 'An unexpected error occurred';
      }
    }

    const enriched = new Error(message);
    enriched.status = error.response?.status;
    enriched.data = error.response?.data;
    return Promise.reject(enriched);
  }
);

/* ── Upload files (multipart/form-data) ───────────────── */
export async function uploadFiles(files) {
  const formData = new FormData();
  files.forEach((file) => formData.append('documents', file));
  const { data } = await api.post('/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

/* ── Remove an uploaded file ──────────────────────────── */
export async function removeFile(fileId) {
  const { data } = await api.delete(`/upload/${fileId}`);
  return data;
}

/* ── Extract data from uploaded documents via AI ──────── */
export async function extractData(files, templateId) {
  const { data } = await api.post('/extract', { files, templateId });
  return data;
}

/* ── Get all available templates ──────────────────────── */
export async function getTemplates() {
  const { data } = await api.get('/documents/templates');
  return data;
}

/* ── Get a single template by ID ──────────────────────── */
export async function getTemplate(id) {
  const { data } = await api.get(`/documents/templates/${id}`);
  return data;
}

/* ── Generate a text preview of the document ──────────── */
export async function generatePreview(templateId, formData) {
  const { data } = await api.post('/documents/preview', { templateId, formData });
  return data;
}

/* ── Download generated PDF ───────────────────────────── */
export async function downloadPDF(templateId, formData) {
  const { data } = await api.post(
    '/documents/generate/pdf',
    { templateId, formData },
    { responseType: 'blob' }
  );
  return data;
}

/* ── Download generated DOCX ──────────────────────────── */
export async function downloadDOCX(templateId, formData) {
  const { data } = await api.post(
    '/documents/generate/docx',
    { templateId, formData },
    { responseType: 'blob' }
  );
  return data;
}

/* ── Analyze format file(s) with Gemini Vision ────────── */
export async function analyzeFormat(files) {
  const formData = new FormData();
  const fileList = Array.isArray(files) ? files : [files];
  fileList.forEach((file) => formData.append('format', file));
  const { data } = await api.post('/formats/analyze', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 180000, // 3 mins for multi-page multimodal processing
  });
  return data;
}

/* ── Get all saved custom formats ─────────────────────── */
export async function getCustomFormats() {
  const { data } = await api.get('/formats');
  return data;
}

/* ── Get a single custom format by ID ─────────────────── */
export async function getCustomFormat(id) {
  const { data } = await api.get(`/formats/${id}`);
  return data;
}

/* ── Save a custom format to the database ─────────────── */
export async function saveCustomFormat(formatData) {
  const { data } = await api.post('/formats', formatData);
  return data;
}

/* ── Update a custom format in the database ───────────── */
export async function updateCustomFormat(id, formatData) {
  const { data } = await api.put(`/formats/${id}`, formatData);
  return data;
}

/* ── Delete a custom format from the database ─────────── */
export async function deleteCustomFormat(id) {
  const { data } = await api.delete(`/formats/${id}`);
  return data;
}

export default api;
