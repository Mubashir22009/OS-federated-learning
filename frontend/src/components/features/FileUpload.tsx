import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';

interface FileUploadProps {
    onUpload: (file: File) => Promise<void>;
    isUploading?: boolean;
    accept?: Record<string, string[]>;
    maxSize?: number;
}

export const FileUpload: React.FC<FileUploadProps> = ({
    onUpload,
    isUploading = false,
    accept = {
        'application/pdf': ['.pdf'],
        'image/jpeg': ['.jpg', '.jpeg'],
        'image/png': ['.png'],
    },
    maxSize = 10 * 1024 * 1024, // 10MB
}) => {
    const [error, setError] = useState<string | null>(null);

    const onDrop = useCallback(
        async (acceptedFiles: File[], rejectedFiles: any[]) => {
            setError(null);

            if (rejectedFiles.length > 0) {
                const rejection = rejectedFiles[0];
                if (rejection.errors[0]?.code === 'file-too-large') {
                    setError('File is too large. Maximum size is 10MB.');
                } else if (rejection.errors[0]?.code === 'file-invalid-type') {
                    setError('Invalid file type. Please upload PDF, JPG, or PNG files.');
                } else {
                    setError('Invalid file. Please try again.');
                }
                return;
            }

            if (acceptedFiles.length > 0) {
                try {
                    await onUpload(acceptedFiles[0]);
                } catch (err) {
                    setError('Upload failed. Please try again.');
                }
            }
        },
        [onUpload]
    );

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept,
        maxSize,
        multiple: false,
        disabled: isUploading,
    });

    return (
        <div
            {...getRootProps()}
            className={`relative flex flex-col justify-center rounded-xl border border-dashed p-6 group transition-colors cursor-pointer ${isDragActive
                    ? 'border-primary bg-primary/5'
                    : 'border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800/50 hover:border-primary/50'
                } ${isUploading ? 'opacity-60 cursor-not-allowed' : ''}`}
        >
            <input {...getInputProps()} />

            {/* Background icon */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-5 dark:opacity-10">
                <span className="material-symbols-outlined text-[150px]">cloud_upload</span>
            </div>

            <div className="relative z-10 flex flex-col items-center gap-4 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white dark:bg-card-dark shadow-sm">
                    {isUploading ? (
                        <svg
                            className="animate-spin h-8 w-8 text-primary"
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                        >
                            <circle
                                className="opacity-25"
                                cx="12"
                                cy="12"
                                r="10"
                                stroke="currentColor"
                                strokeWidth="4"
                            />
                            <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                            />
                        </svg>
                    ) : (
                        <span className="material-symbols-outlined text-3xl text-primary">upload_file</span>
                    )}
                </div>

                <div>
                    <h3 className="text-xl font-bold text-text-main dark:text-white">
                        {isUploading ? 'Uploading...' : 'Upload Medical Report'}
                    </h3>
                    <p className="text-sm text-text-sub dark:text-slate-400 max-w-md mx-auto mt-1">
                        {isDragActive
                            ? 'Drop the file here...'
                            : 'Drag & drop your PDF or JPG lab reports here for instant AI analysis.'}
                    </p>
                </div>

                {!isUploading && (
                    <button
                        type="button"
                        className="rounded-xl bg-primary px-6 py-2.5 text-sm font-bold text-white shadow-md hover:bg-primary-dark transition-colors"
                    >
                        Select Files
                    </button>
                )}

                {error && (
                    <p className="text-sm text-red-500 font-medium flex items-center gap-1">
                        <span className="material-symbols-outlined text-[16px]">error</span>
                        {error}
                    </p>
                )}
            </div>
        </div>
    );
};

export default FileUpload;
