import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useTransferStore } from '../../store/useTransferStore';

export const DownloadingStep: React.FC = () => {
  const { resetReceiveFlow } = useTransferStore();

  return (
    <div className="flex flex-col items-center justify-center py-8 text-center space-y-6">
      <div className="w-16 h-16 rounded-full bg-[#16845C]/15 text-[#16845C] flex items-center justify-center">
        <CheckCircle2 className="w-10 h-10 stroke-[2.2]" />
      </div>
      <div className="space-y-1">
        <h3 className="text-2xl font-semibold text-[#182238] dark:text-[#F1F4FA]">
          Download Complete
        </h3>
        <p className="text-xs text-[#526079] dark:text-[#A4B0C8]">
          All files have been securely transferred to your device.
        </p>
      </div>
      <Button variant="primary" size="md" onClick={resetReceiveFlow}>
        Done
      </Button>
    </div>
  );
};
