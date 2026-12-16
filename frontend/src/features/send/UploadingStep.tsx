import React from 'react';
import { XCircle, ShieldCheck } from 'lucide-react';
import { ProgressRing } from '../../components/ui/ProgressRing';
import { Button } from '../../components/ui/Button';
import { useTransferStore } from '../../store/useTransferStore';
import { formatBytes } from '../../utils/fileHelpers';

export const UploadingStep: React.FC = () => {
  const { uploadProgress, cancelSending } = useTransferStore();

  const formattedUploaded = formatBytes(uploadProgress.uploadedBytes);
  const formattedTotal = formatBytes(uploadProgress.totalBytes);

  return (
    <div className="flex flex-col items-center justify-center py-8 text-center space-y-7" aria-live="polite">
      <div className="space-y-2">
        <h3 className="text-2xl font-semibold tracking-tight text-[#182238] dark:text-[#F1F4FA]">
          Encrypting & Uploading
        </h3>
        <p className="text-sm text-[#526079] dark:text-[#A4B0C8] max-w-sm">
          Encrypting with AES-256-GCM in 1 MiB frames into staging storage
        </p>
      </div>

      {/* Circular Progress Ring */}
      <div className="py-2">
        <ProgressRing
          percent={uploadProgress.percent}
          speed={uploadProgress.speed}
          bytesFormatted={`${formattedUploaded} / ${formattedTotal} • ETA ${uploadProgress.eta}`}
          size={160}
          strokeWidth={12}
        />
      </div>

      {/* Security pill */}
      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EDF1F9] dark:bg-[#202A40] border border-[#DCE3EF] dark:border-[#2A354C] text-xs text-[#526079] dark:text-[#A4B0C8]">
        <ShieldCheck className="w-3.5 h-3.5 text-[#16845C]" />
        <span>AES-256-GCM encrypted • Ephemeral staging</span>
      </div>

      {/* Cancel button */}
      <div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          leftIcon={<XCircle className="w-4 h-4 text-[#526079]" />}
          onClick={cancelSending}
        >
          Cancel Transfer
        </Button>
      </div>
    </div>
  );
};
