import { createContext, useContext, useReducer, useCallback, useMemo } from 'react';

/* ── Initial state ────────────────────────────────────── */
const initialState = {
  currentStep: 0,
  selectedTemplate: null,
  uploadedFiles: [],       // { id, name, preview, size, type }
  extractedData: null,     // { documents: [...] } from AI extraction
  formData: {},            // all form field values
  documentPreview: '',     // generated document HTML
  documentText: '',        // clean plain text for clipboard copy
  documentMetadata: null,  // generation metadata
  isProcessing: false,
  errors: [],
};

/* ── Action types ─────────────────────────────────────── */
const ActionTypes = {
  SET_TEMPLATE: 'SET_TEMPLATE',
  ADD_FILES: 'ADD_FILES',
  REMOVE_FILE: 'REMOVE_FILE',
  SET_EXTRACTED_DATA: 'SET_EXTRACTED_DATA',
  UPDATE_FORM_DATA: 'UPDATE_FORM_DATA',
  REPLACE_FORM_DATA: 'REPLACE_FORM_DATA',
  SET_DOCUMENT_PREVIEW: 'SET_DOCUMENT_PREVIEW',
  SET_DOCUMENT_TEXT: 'SET_DOCUMENT_TEXT',
  SET_DOCUMENT_METADATA: 'SET_DOCUMENT_METADATA',
  SET_STEP: 'SET_STEP',
  SET_PROCESSING: 'SET_PROCESSING',
  ADD_ERROR: 'ADD_ERROR',
  CLEAR_ERRORS: 'CLEAR_ERRORS',
  RESET_ALL: 'RESET_ALL',
};

/* ── Reducer ──────────────────────────────────────────── */
function documentReducer(state, action) {
  switch (action.type) {
    case ActionTypes.SET_TEMPLATE:
      // Clear previous document state whenever starting with a template
      return {
        ...initialState,
        selectedTemplate: action.payload,
        currentStep: 1,
      };

    case ActionTypes.ADD_FILES:
      return {
        ...state,
        uploadedFiles: [
          ...state.uploadedFiles,
          ...action.payload.filter(
            (f) => !state.uploadedFiles.some((existing) => existing.name === f.name && existing.size === f.size)
          ),
        ],
      };

    case ActionTypes.REMOVE_FILE:
      return {
        ...state,
        uploadedFiles: state.uploadedFiles.filter((f) => f.id !== action.payload),
      };

    case ActionTypes.SET_EXTRACTED_DATA:
      return { ...state, extractedData: action.payload };

    case ActionTypes.UPDATE_FORM_DATA:
      return { ...state, formData: { ...state.formData, ...action.payload } };

    case ActionTypes.REPLACE_FORM_DATA:
      return { ...state, formData: { ...(action.payload || {}) } };

    case ActionTypes.SET_DOCUMENT_PREVIEW:
      return { ...state, documentPreview: action.payload };

    case ActionTypes.SET_DOCUMENT_TEXT:
      return { ...state, documentText: action.payload };

    case ActionTypes.SET_DOCUMENT_METADATA:
      return { ...state, documentMetadata: action.payload };

    case ActionTypes.SET_STEP:
      return { ...state, currentStep: action.payload };

    case ActionTypes.SET_PROCESSING:
      return { ...state, isProcessing: action.payload };

    case ActionTypes.ADD_ERROR:
      return { ...state, errors: [...state.errors, action.payload] };

    case ActionTypes.CLEAR_ERRORS:
      return { ...state, errors: [] };

    case ActionTypes.RESET_ALL:
      return { ...initialState };

    default:
      return state;
  }
}

/* ── Context ──────────────────────────────────────────── */
const DocumentContext = createContext(null);

export function DocumentProvider({ children }) {
  const [state, dispatch] = useReducer(documentReducer, initialState);

  const setTemplate = useCallback(
    (template) => dispatch({ type: ActionTypes.SET_TEMPLATE, payload: template }),
    []
  );

  const addFiles = useCallback(
    (files) => dispatch({ type: ActionTypes.ADD_FILES, payload: files }),
    []
  );

  const removeFile = useCallback(
    (fileId) => dispatch({ type: ActionTypes.REMOVE_FILE, payload: fileId }),
    []
  );

  const setExtractedData = useCallback(
    (data) => dispatch({ type: ActionTypes.SET_EXTRACTED_DATA, payload: data }),
    []
  );

  const updateFormData = useCallback(
    (data) => dispatch({ type: ActionTypes.UPDATE_FORM_DATA, payload: data }),
    []
  );

  const replaceFormData = useCallback(
    (data) => dispatch({ type: ActionTypes.REPLACE_FORM_DATA, payload: data }),
    []
  );

  const setDocumentPreview = useCallback(
    (preview) => dispatch({ type: ActionTypes.SET_DOCUMENT_PREVIEW, payload: preview }),
    []
  );

  const setDocumentText = useCallback(
    (text) => dispatch({ type: ActionTypes.SET_DOCUMENT_TEXT, payload: text }),
    []
  );

  const setDocumentMetadata = useCallback(
    (meta) => dispatch({ type: ActionTypes.SET_DOCUMENT_METADATA, payload: meta }),
    []
  );

  const setStep = useCallback(
    (step) => dispatch({ type: ActionTypes.SET_STEP, payload: step }),
    []
  );

  const setProcessing = useCallback(
    (val) => dispatch({ type: ActionTypes.SET_PROCESSING, payload: val }),
    []
  );

  const addError = useCallback(
    (err) => dispatch({ type: ActionTypes.ADD_ERROR, payload: err }),
    []
  );

  const clearErrors = useCallback(
    () => dispatch({ type: ActionTypes.CLEAR_ERRORS }),
    []
  );

  const resetAll = useCallback(
    () => dispatch({ type: ActionTypes.RESET_ALL }),
    []
  );

  const value = useMemo(
    () => ({
      ...state,
      setTemplate,
      addFiles,
      removeFile,
      setExtractedData,
      updateFormData,
      replaceFormData,
      setDocumentPreview,
      setDocumentText,
      setDocumentMetadata,
      setStep,
      setProcessing,
      addError,
      clearErrors,
      resetAll,
    }),
    [
      state,
      setTemplate,
      addFiles,
      removeFile,
      setExtractedData,
      updateFormData,
      replaceFormData,
      setDocumentPreview,
      setDocumentText,
      setDocumentMetadata,
      setStep,
      setProcessing,
      addError,
      clearErrors,
      resetAll,
    ]
  );

  return <DocumentContext.Provider value={value}>{children}</DocumentContext.Provider>;
}

export function useDocument() {
  const ctx = useContext(DocumentContext);
  if (!ctx) throw new Error('useDocument must be used within a DocumentProvider');
  return ctx;
}
