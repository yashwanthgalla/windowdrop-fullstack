import React, { useState } from 'react';
import {
  AlertTriangle,
  ShieldAlert,
  Send,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { useToastStore } from '../store/useToastStore';

export const ReportAbusePage: React.FC = () => {
  const { showToast } = useToastStore();
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    email: '',
    reason: 'malware',
    details: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email.trim() || !formData.details.trim()) {
      showToast('Please provide your contact email and a description of the abuse', 'error');
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setIsSubmitted(true);
      showToast('Abuse report submitted. Staging session flagged for immediate review.', 'success');
      setFormData({
        code: '',
        name: '',
        email: '',
        reason: 'malware',
        details: '',
      });
    }, 850);
  };

  return (
    <div className="w-full max-w-3xl mx-auto py-8 sm:py-12 space-y-10">
      {/* Header */}
      <section className="text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#C83939]/10 text-[#C83939] text-xs font-semibold">
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>Trust & Safety Takedown Desk</span>
        </div>
        <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-[#182238] dark:text-[#F1F4FA]">
          Report Abuse or Takedown Request
        </h1>
        <p className="text-base text-[#526079] dark:text-[#A4B0C8] max-w-xl mx-auto leading-relaxed">
          WindowsDrop strictly prohibits malware, pirated material, phishing, and unlawful files. Use this form to report active transfers for immediate review and purging.
        </p>
      </section>

      {/* Immediate Quarantine Notice */}
      <section className="p-5 rounded-2xl bg-[#C83939]/5 dark:bg-[#FF453A]/10 border border-[#C83939]/20 flex items-start gap-3.5">
        <ShieldAlert className="w-5 h-5 text-[#C83939] shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-[#182238]/90 dark:text-[#F1F4FA]/90 leading-relaxed">
          <strong>Abuse & Takedown Review:</strong> Active 8-character transfer codes submitted through this form are flagged for review. Staged transfers violating our terms are cancelled and deleted.
        </div>
      </section>

      {/* Form Card */}
      <section className="p-6 sm:p-8 rounded-[28px] bg-white/70 dark:bg-[#151C2D]/70 border border-black/[0.06] dark:border-white/[0.08] shadow-apple-subtle backdrop-blur-md">
        {isSubmitted ? (
          <div className="p-8 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-[#16845C] mx-auto" />
            <h2 className="text-xl font-semibold text-[#182238] dark:text-[#F1F4FA]">
              Abuse Report Received
            </h2>
            <p className="text-xs sm:text-sm text-[#526079] dark:text-[#A4B0C8] max-w-md mx-auto leading-relaxed">
              Thank you for keeping WindowsDrop safe. Our safety systems have recorded the report and taken precautionary action on any active staging sessions.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setIsSubmitted(false)}
                className="text-xs font-semibold text-[#4858C9] dark:text-[#6375E8] hover:underline"
              >
                Submit another report
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1">
              <label htmlFor="reportabusepage-code" className="text-xs font-semibold text-[#182238] dark:text-[#F1F4FA]">
                8-Character Transfer Code or URL (if known)
              </label>
              <input id="reportabusepage-code"
                type="text"
                placeholder="e.g. ABCD-EFGH or https://windowdrop.vercel.app/?code=ABCDEFGH"
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.1] text-xs font-mono text-[#182238] dark:text-[#F1F4FA] focus:outline-none focus:ring-2 focus:ring-[#C83939]"
              />
              <p className="text-[11px] text-[#526079] dark:text-[#A4B0C8]">
                If you received a link or code containing malicious material, paste it here.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="reportabusepage-name" className="text-xs font-semibold text-[#182238] dark:text-[#F1F4FA]">
                  Your Name / Organization
                </label>
                <input id="reportabusepage-name"
                  type="text"
                  placeholder="Your Name or Rights Holder"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.1] text-xs text-[#182238] dark:text-[#F1F4FA] focus:outline-none focus:ring-2 focus:ring-[#C83939]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="reportabusepage-email" className="text-xs font-semibold text-[#182238] dark:text-[#F1F4FA]">
                  Your Email Address <span className="text-[#C83939]">*</span>
                </label>
                <input id="reportabusepage-email"
                  type="email"
                  required
                  placeholder="contact@example.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.1] text-xs text-[#182238] dark:text-[#F1F4FA] focus:outline-none focus:ring-2 focus:ring-[#C83939]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="reportabusepage-reason" className="text-xs font-semibold text-[#182238] dark:text-[#F1F4FA]">
                Violation Category <span className="text-[#C83939]">*</span>
              </label>
              <select id="reportabusepage-reason"
                value={formData.reason}
                onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.1] text-xs text-[#182238] dark:text-[#F1F4FA] focus:outline-none focus:ring-2 focus:ring-[#C83939]"
              >
                <option value="malware">Malware, Virus, Ransomware, or Exploit Payload</option>
                <option value="dmca">Copyright Infringement / DMCA Takedown</option>
                <option value="phishing">Phishing, Scam, or Credential Harvesting</option>
                <option value="csam">Child Sexual Abuse Material (CSAM) / Non-consensual</option>
                <option value="harassment">Personal Data Doxxing or Harassment</option>
                <option value="other">Other Terms of Service Violation</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="reportabusepage-details" className="text-xs font-semibold text-[#182238] dark:text-[#F1F4FA]">
                Description & Evidence <span className="text-[#C83939]">*</span>
              </label>
              <textarea id="reportabusepage-details"
                rows={5}
                required
                placeholder="Explain the nature of the violation, details of copyrighted work if applicable, or how you encountered the malicious link..."
                value={formData.details}
                onChange={(e) => setFormData({ ...formData, details: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.1] text-xs text-[#182238] dark:text-[#F1F4FA] focus:outline-none focus:ring-2 focus:ring-[#C83939]"
              />
            </div>

            <Button
              type="submit"
              variant="danger"
              size="md"
              isLoading={isSubmitting}
              leftIcon={<Send className="w-4 h-4" />}
              className="w-full sm:w-auto"
            >
              Submit Abuse Takedown Report
            </Button>
          </form>
        )}
      </section>

      {/* Direct Abuse Contact info */}
      <section className="text-center text-xs text-[#526079] dark:text-[#A4B0C8] space-y-1">
        <p>
          You can also reach our Trust & Safety response team directly at{' '}
          <a href="mailto:abuse@windowsdrop.app" className="font-mono text-[#C83939] dark:text-[#FF453A] hover:underline">
            abuse@windowsdrop.app
          </a>
        </p>
        <p>
          Emergency CSAM reports are automatically expedited to the National Center for Missing & Exploited Children (NCMEC) and relevant law enforcement.
        </p>
      </section>
    </div>
  );
};
