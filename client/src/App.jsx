import { Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { DocumentProvider } from './context/DocumentContext';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import NewDocument from './pages/NewDocument';
import Upload from './pages/Upload';
import ReviewForm from './pages/ReviewForm';
import AgreementPreview from './pages/AgreementPreview';
import Export from './pages/Export';
import UploadFormat from './pages/UploadFormat';

export default function App() {
  return (
    <ThemeProvider>
      <DocumentProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/new" element={<NewDocument />} />
            <Route path="/upload-format" element={<UploadFormat />} />
            <Route path="/upload" element={<Upload />} />
            <Route path="/review" element={<ReviewForm />} />
            <Route path="/preview" element={<AgreementPreview />} />
            <Route path="/export" element={<Export />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </DocumentProvider>
    </ThemeProvider>
  );
}
