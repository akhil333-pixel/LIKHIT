import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useDocument } from '../context/DocumentContext';

const steps = [
  'Select Template',
  'Upload Documents',
  'AI Extraction',
  'Review & Edit',
  'Preview',
  'Export',
];

const routeMap = ['/new', '/upload', '/upload', '/review', '/preview', '/export'];

export default function Stepper() {
  const { currentStep, setStep } = useDocument();
  const navigate = useNavigate();

  const handleStepClick = (idx) => {
    setStep(idx);
    const targetRoute = routeMap[idx];
    if (targetRoute) {
      navigate(targetRoute);
    }
  };

  return (
    <div className="stepper-bar no-print w-full overflow-x-auto">
      <div className="flex items-center justify-between min-w-[540px] mx-auto max-w-3xl px-2 py-4">
        {steps.map((label, idx) => {
          const isCompleted = idx < currentStep;
          const isCurrent = idx === currentStep;
          const canClick = isCompleted;

          return (
            <div key={label} className="flex items-center flex-1 last:flex-none">
              {/* Step circle + label */}
              <button
                type="button"
                disabled={!canClick}
                onClick={() => canClick && handleStepClick(idx)}
                className={`
                  flex flex-col items-center gap-1.5 group
                  ${canClick ? 'cursor-pointer' : 'cursor-default'}
                `}
              >
                <span
                  className={`
                    flex items-center justify-center w-8 h-8 rounded-full text-xs font-semibold
                    transition-colors duration-200
                    ${isCompleted
                      ? 'bg-primary-500 text-white'
                      : isCurrent
                        ? 'bg-navy-900 dark:bg-primary-600 text-white ring-4 ring-navy-200 dark:ring-primary-900/60'
                        : 'bg-gray-200 dark:bg-slate-800 text-gray-500 dark:text-slate-400'}
                    ${canClick ? 'group-hover:ring-2 group-hover:ring-primary-300 dark:group-hover:ring-primary-700' : ''}
                  `}
                >
                  {isCompleted ? <Check size={14} strokeWidth={3} /> : idx + 1}
                </span>
                <span
                  className={`
                    text-[11px] font-medium whitespace-nowrap
                    ${isCurrent ? 'text-navy-900 dark:text-white font-bold' : isCompleted ? 'text-primary-600 dark:text-primary-400' : 'text-gray-400 dark:text-slate-500'}
                  `}
                >
                  {label}
                </span>
              </button>

              {/* Connector line (not after last step) */}
              {idx < steps.length - 1 && (
                <div className="flex-1 mx-2">
                  <div
                    className={`h-0.5 rounded-full transition-colors duration-200 ${
                      idx < currentStep ? 'bg-primary-500' : 'bg-gray-200 dark:bg-slate-800'
                    }`}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
