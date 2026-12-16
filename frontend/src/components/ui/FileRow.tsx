import React from 'react';
import { X, Download, Loader2 } from 'lucide-react';
import { getFileCategoryIcon, formatBytes } from '../../utils/fileHelpers';

interface FileRowProps {
  id?: string;
  name: string;
  size: number;
  path?: string;
  type?: string;
  onRemove?: () => void;
  onDownload?: () => void;
  isDownloading?: boolean;
}

function renderFileCategoryIcon(name: string, type?: string, className?: string) {
  const Icon = getFileCategoryIcon(name, type);
  return React.createElement(Icon, { className });
}

export const FileRow: React.FC<FileRowProps> = ({
  name,
  size,
  path,
  type,
  onRemove,
  onDownload,
  isDownloading = false,
}) => {
  const displayFolder = path && path.includes('/') ? path.split('/').slice(0, -1).join('/') : null;

  return (
    <div className="group flex items-center justify-between p-3 sm:p-3.5 rounded-[16px] bg-white dark:bg-[#151C2D] hover:bg-[#EDF1F9]/70 dark:hover:bg-[#202A40]/70 border border-[#DCE3EF] dark:border-[#2A354C] transition-all duration-150">
      <div className="flex items-center gap-3 sm:gap-3.5 min-w-0 flex-1 pr-2">
        {/* Icon box */}
        <div className="w-10 h-10 rounded-[12px] bg-[#4858C9]/10 dark:bg-[#6375E8]/15 text-[#4858C9] dark:text-[#6375E8] flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105">
          {renderFileCategoryIcon(name, type, 'w-5 h-5')}
        </div>

        {/* Info */}
        <div className="min-w-0 flex-1">
          <p className="text-sm sm:text-base font-medium text-[#182238] dark:text-[#F1F4FA] truncate leading-tight">
            {name}
          </p>
          <div className="flex items-center gap-2 mt-0.5 text-xs text-[#526079] dark:text-[#A4B0C8]">
            <span>{formatBytes(size)}</span>
            {displayFolder && (
              <>
                <span>•</span>
                <span className="truncate max-w-[200px]" title={displayFolder}>
                  in {displayFolder}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Action: Remove or Download */}
      <div className="flex items-center gap-1.5 flex-shrink-0">
        {onDownload && (
          <button
            type="button"
            onClick={onDownload}
            disabled={isDownloading}
            aria-label={`Download ${name}`}
            className="p-2 rounded-[10px] text-[#4858C9] dark:text-[#6375E8] hover:bg-[#4858C9]/10 dark:hover:bg-[#6375E8]/15 transition-colors focus-visible:ring-2 focus-visible:ring-[#4858C9]"
          >
            {isDownloading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
          </button>
        )}

        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${name}`}
            className="p-2 rounded-[10px] text-[#526079] hover:text-[#C83939] hover:bg-[#C83939]/10 dark:text-[#A4B0C8] dark:hover:text-[#C83939] transition-colors focus-visible:ring-2 focus-visible:ring-[#C83939]"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
