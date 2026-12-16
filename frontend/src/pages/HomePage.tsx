import React, { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowUpFromLine, ArrowDownToLine, Lock, AlertTriangle, FolderTree, KeyRound, Smartphone } from 'lucide-react';
import { SegmentedControl, type SegmentedOption } from '../components/ui/SegmentedControl';
import { SendFlow } from '../features/send/SendFlow';
import { ReceiveFlow } from '../features/receive/ReceiveFlow';
import { HowItWorks } from '../components/HowItWorks';
import { useTransferStore } from '../store/useTransferStore';

export const HomePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    activeTab,
    sendStep,
    receiveStep,
    setActiveTab,
    session,
    activityBanner,
    initApp,
    setCode,
  } = useTransferStore();

  useEffect(() => {
    initApp();
    const codeParam = searchParams.get('code');
    if (codeParam) {
      const cleanParam = codeParam.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 8);
      if (cleanParam.length > 0) {
        setCode(cleanParam);
        setActiveTab('receive');
      }
    }
  }, [initApp, searchParams, setCode, setActiveTab]);

  const isSendingActive = session?.activity.state === 'sending';
  const isReceivingActive = session?.activity.state === 'receiving';

  const tabOptions: SegmentedOption<'send' | 'receive'>[] = [
    {
      value: 'send',
      label: 'Send',
      icon: isReceivingActive ? (
        <Lock className="w-4 h-4 stroke-[2]" />
      ) : (
        <ArrowUpFromLine className="w-4 h-4 stroke-[2.2]" />
      ),
      disabled: isReceivingActive,
      disabledTooltip: "You're receiving files. Finish or cancel to send.",
    },
    {
      value: 'receive',
      label: 'Receive',
      icon: isSendingActive ? (
        <Lock className="w-4 h-4 stroke-[2]" />
      ) : (
        <ArrowDownToLine className="w-4 h-4 stroke-[2.2]" />
      ),
      disabled: isSendingActive,
      disabledTooltip: "You're sending files. Finish or cancel to receive.",
    },
  ];

  const expanded = activeTab === 'send' ? sendStep === 'ready' : receiveStep !== 'enter-code';

  return (
    <div className="site-width">
      {activityBanner && (
        <div aria-live="polite" className="mt-5 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-sm flex items-center gap-3">
          <AlertTriangle size={18} className="shrink-0" /> {activityBanner}
        </div>
      )}
      <section className={`home-workspace ${expanded ? 'is-expanded' : ''}`}>
        <div className="home-intro">
          <div className="eyebrow mb-5"><span className="w-2 h-2 rounded-full bg-[#6375E8]" /> File transfer workspace</div>
          <h1>Share files.<br /><span className="text-[#4858C9] dark:text-[#6375E8]">Stay in control.</span></h1>
          <p className="text-base sm:text-lg leading-relaxed mt-5 max-w-lg">
            Send files and folders with a one-time code. Your recipient can open the transfer on their device.
          </p>
          {!expanded && <div className="mt-8 space-y-4">
            {[
              { icon: KeyRound, title: 'One-time transfer codes', detail: 'Share a short 8-character code or QR link.' },
              { icon: FolderTree, title: 'Folder structure support', detail: 'Keep nested directories organized intact.' },
              { icon: Smartphone, title: 'Across-device sharing', detail: 'Open and download transfers right in your browser.' },
            ].map(({ icon: Icon, title, detail }) => <div key={title} className="flex items-center gap-3.5">
              <span className="w-11 h-11 shrink-0 rounded-[14px] border border-[#DCE3EF] dark:border-[#2A354C] bg-white dark:bg-[#151C2D] text-[#4858C9] dark:text-[#6375E8] grid place-items-center"><Icon size={20} /></span>
              <div><div className="font-semibold text-sm text-[#182238] dark:text-[#F1F4FA]">{title}</div><div className="text-sm text-[#526079] dark:text-[#A4B0C8]">{detail}</div></div>
            </div>)}
          </div>}
        </div>
        <div className="workspace-panel">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[.13em] text-[#526079] dark:text-[#A4B0C8]">Transfer</div>
              <h2 className="text-xl font-bold tracking-tight mt-0.5">File workspace</h2>
            </div>
            <SegmentedControl options={tabOptions} value={activeTab} onChange={setActiveTab} />
          </div>
          {activeTab === 'send' ? <SendFlow /> : <ReceiveFlow />}
        </div>
      </section>
      <HowItWorks />
    </div>
  );
};
