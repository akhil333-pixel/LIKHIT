import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FilePlus, Sparkles, FileText, Shield, Download, UploadCloud } from 'lucide-react';

const features = [
  {
    icon: UploadCloud,
    title: 'Custom Format Upload',
    desc: 'Upload any PDF or image format. AI scans blanks & highlighted fields, saving reusable templates to database.',
    color: 'bg-emerald-50 text-emerald-600',
  },
  {
    icon: Sparkles,
    title: 'AI Document Extraction',
    desc: 'Upload ID documents — our AI reads and extracts names, addresses, and details automatically.',
    color: 'bg-blue-50 text-blue-600',
  },
  {
    icon: FileText,
    title: 'Legal Templates',
    desc: 'Professionally drafted templates for rental agreements, affidavits, and custom formats.',
    color: 'bg-indigo-50 text-indigo-600',
  },
  {
    icon: Download,
    title: 'PDF & DOCX Export',
    desc: 'Download your finished legal documents as PDF or editable DOCX files instantly.',
    color: 'bg-green-50 text-green-600',
  },
];

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } },
};

const item = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35 } },
};

export default function Dashboard() {
  const navigate = useNavigate();

  return (
    <div className="px-4 sm:px-6 lg:px-10 py-8 max-w-6xl mx-auto">
      {/* Hero */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="rounded-2xl bg-gradient-to-br from-navy-900 via-navy-800 to-primary-900 text-white p-8 sm:p-12 mb-10"
      >
        <h1 className="text-2xl sm:text-3xl font-bold mb-3">
          Welcome to <span className="text-primary-300">Likhit</span>
        </h1>
        <p className="text-navy-200 max-w-xl mb-6 leading-relaxed text-sm sm:text-base">
          Create professional legal documents in minutes — not hours. Upload your ID documents,
          let AI extract the details, review and customise, then download a ready-to-sign agreement.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => navigate('/new')}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-primary-500 hover:bg-primary-600 text-white font-semibold text-sm transition-colors shadow-lg shadow-primary-500/25 cursor-pointer"
          >
            <FilePlus size={18} />
            Create New Document
          </button>
          <button
            onClick={() => navigate('/upload-format')}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition-colors shadow-lg shadow-emerald-600/25 border border-emerald-500/40 cursor-pointer"
          >
            <UploadCloud size={18} />
            Upload Custom Format
          </button>
        </div>
      </motion.section>

      {/* Features */}
      <motion.section
        variants={container}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-12"
      >
        {features.map((feat) => {
          const Icon = feat.icon;
          return (
            <motion.div
              key={feat.title}
              variants={item}
              className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:shadow-md transition-all shadow-sm"
            >
              <div className={`inline-flex items-center justify-center w-10 h-10 rounded-lg mb-4 ${feat.color} dark:bg-slate-800 dark:text-primary-400`}>
                <Icon size={20} />
              </div>
              <h3 className="text-sm font-semibold text-navy-900 dark:text-white mb-1">{feat.title}</h3>
              <p className="text-xs text-gray-500 dark:text-slate-400 leading-relaxed">{feat.desc}</p>
            </motion.div>
          );
        })}
      </motion.section>

      {/* Recent documents */}
      <section>
        <h2 className="text-sm font-semibold text-navy-800 dark:text-slate-200 mb-4">Recent Documents</h2>
        <div className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center shadow-sm">
          <FileText size={36} className="mx-auto text-gray-300 dark:text-slate-600 mb-3" />
          <p className="text-sm text-gray-500 dark:text-slate-400 mb-1">No documents yet</p>
          <p className="text-xs text-gray-400 dark:text-slate-500">
            Documents you create will appear here for quick access.
          </p>
        </div>
      </section>
    </div>
  );
}
