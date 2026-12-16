import React from 'react';
import { Link } from 'react-router-dom';
import { FolderUp, KeyRound, Download } from 'lucide-react';

export const HowItWorks: React.FC = () => {
  const steps = [
    {
      step: '01',
      title: 'Select & Upload',
      description: 'Drag and drop individual files or complete directory structures.',
      icon: FolderUp,
      color: 'text-[#4858C9] dark:text-[#6375E8] bg-[#4858C9]/10 dark:bg-[#6375E8]/15',
    },
    {
      step: '02',
      title: 'Generate Code',
      description: 'Receive an 8-character one-time code or scan-ready QR code before it expires.',
      icon: KeyRound,
      color: 'text-[#A65B08] bg-[#A65B08]/10',
    },
    {
      step: '03',
      title: 'Download & Done',
      description: 'The receiver enters the code to preview and download the files.',
      icon: Download,
      color: 'text-[#16845C] bg-[#16845C]/10',
    },
  ];

  return (
    <section className="w-full mt-12 sm:mt-20 pb-8">
      <div className="text-left mb-6">
        <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#182238] dark:text-[#F1F4FA]">
          How WindowsDrop Works
        </h2>
        <p className="text-sm sm:text-base text-[#526079] dark:text-[#A4B0C8] mt-1.5">
          From selection to download in three steps.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {steps.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.step}
              className="relative p-6 sm:p-7 rounded-[24px] bg-white/70 dark:bg-[#151C2D]/70 border border-black/[0.06] dark:border-white/[0.08] shadow-apple-subtle backdrop-blur-md transition-transform duration-200 hover:-translate-y-1"
            >
              <div className="flex items-center justify-between mb-5">
                <div
                  className={`w-12 h-12 rounded-[16px] flex items-center justify-center ${item.color} shadow-sm`}
                >
                  <Icon className="w-6 h-6 stroke-[1.9]" />
                </div>
                <span className="text-xs font-mono font-semibold text-[#526079] dark:text-[#A4B0C8] px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.06]">
                  STEP {item.step}
                </span>
              </div>

              <h3 className="text-lg font-semibold text-[#182238] dark:text-[#F1F4FA] tracking-tight mb-2">
                {item.title}
              </h3>
              <p className="text-sm text-[#526079] dark:text-[#A4B0C8] leading-relaxed">
                {item.description}
              </p>
            </div>
          );
        })}
      </div>

      <div className="text-center mt-8">
        <Link
          to="/how-it-works"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#4858C9] dark:text-[#6375E8] hover:underline"
        >
          <span>Learn how transfers work</span>
          <span>→</span>
        </Link>
      </div>
    </section>
  );
};
