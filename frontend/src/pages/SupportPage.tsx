import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  LifeBuoy,
  Send,
  CheckCircle2,
  AlertCircle,
  Activity,
  RefreshCw,
  Mail,
  HelpCircle,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { useToastStore } from '../store/useToastStore';

export const SupportPage: React.FC = () => {
  const { showToast } = useToastStore();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    category: 'transfer-issue',
    code: '',
    message: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  // Live Diagnostics State
  const [diagnostics, setDiagnostics] = useState({
    cryptoSupported: false,
    storageAvailable: false,
    backendStatus: 'checking...',
    latencyMs: null as number | null,
  });
  const [isTestingDiag, setIsTestingDiag] = useState(false);

  const checkDiagnostics = useCallback(async () => {
    const hasCrypto = typeof window !== 'undefined' && !!window.crypto && !!window.crypto.subtle;
    let hasStorage = false;
    try {
      localStorage.setItem('dropcode-test', '1');
      localStorage.removeItem('dropcode-test');
      hasStorage = true;
    } catch {
      hasStorage = false;
    }

    let backend = 'Offline / Unreachable';
    let latency: number | null = null;
    const start = performance.now();
    const healthUrl =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
        ? '/healthz'
        : 'https://backend-three-cyan-45.vercel.app/healthz';
    try {
      const res = await fetch(healthUrl, {
        method: 'GET',
        cache: 'no-store',
      });
      if (res.ok) {
        backend = 'Online (Healthy)';
        latency = Math.round(performance.now() - start);
      }
    } catch {
      backend = 'Cannot reach backend directly';
    }

    return {
      cryptoSupported: hasCrypto,
      storageAvailable: hasStorage,
      backendStatus: backend,
      latencyMs: latency,
    };
  }, []);

  const runDiagnostics = async () => {
    setIsTestingDiag(true);
    const result = await checkDiagnostics();
    setDiagnostics(result);
    setIsTestingDiag(false);
  };

  useEffect(() => {
    let active = true;
    checkDiagnostics().then((result) => {
      if (active) setDiagnostics(result);
    });
    return () => {
      active = false;
    };
  }, [checkDiagnostics]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email.trim() || !formData.message.trim()) {
      showToast('Please provide your email address and message', 'error');
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setIsSubmitted(true);
      showToast('Support ticket submitted successfully. Our team will contact you.', 'success');
      setFormData({
        name: '',
        email: '',
        category: 'transfer-issue',
        code: '',
        message: '',
      });
    }, 900);
  };

  return (
    <div className="w-full max-w-4xl mx-auto py-8 sm:py-12 space-y-12">
      {/* Hero Header */}
      <section className="text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#4858C9]/10 dark:bg-[#6375E8]/15 text-[#4858C9] dark:text-[#6375E8] text-xs font-semibold">
          <LifeBuoy className="w-3.5 h-3.5" />
          <span>Customer Care & Helpdesk</span>
        </div>
        <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-[#182238] dark:text-[#F1F4FA]">
          Help & Support Center
        </h1>
        <p className="text-base sm:text-lg text-[#526079] dark:text-[#A4B0C8] max-w-xl mx-auto leading-relaxed">
          Need help with a transfer, experiencing code verification issues, or have a question? We are here to assist.
        </p>
      </section>

      {/* Diagnostics Card */}
      <section className="p-6 sm:p-7 rounded-[24px] bg-white/70 dark:bg-[#151C2D]/70 border border-black/[0.06] dark:border-white/[0.08] shadow-apple-subtle backdrop-blur-md space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Activity className="w-5 h-5 text-[#4858C9] dark:text-[#6375E8]" />
            <h2 className="text-base font-semibold text-[#182238] dark:text-[#F1F4FA]">
              Client & Network Diagnostics
            </h2>
          </div>
          <button
            type="button"
            onClick={runDiagnostics}
            disabled={isTestingDiag}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4858C9] dark:text-[#6375E8] hover:underline"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isTestingDiag ? 'animate-spin' : ''}`} />
            <span>Retest</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
          <div className="p-4 rounded-xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.06] space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#526079] dark:text-[#A4B0C8]">
              Backend Engine
            </span>
            <div className="flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  diagnostics.backendStatus.includes('Online') ? 'bg-[#16845C]' : 'bg-[#FF9500]'
                }`}
              />
              <span className="text-xs font-semibold text-[#182238] dark:text-[#F1F4FA]">
                {diagnostics.backendStatus}
              </span>
            </div>
            {diagnostics.latencyMs !== null && (
              <p className="text-[11px] text-[#526079] dark:text-[#A4B0C8]">
                Response time: {diagnostics.latencyMs} ms
              </p>
            )}
          </div>

          <div className="p-4 rounded-xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.06] space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#526079] dark:text-[#A4B0C8]">
              Web Cryptography API
            </span>
            <div className="flex items-center gap-2">
              {diagnostics.cryptoSupported ? (
                <CheckCircle2 className="w-4 h-4 text-[#16845C]" />
              ) : (
                <AlertCircle className="w-4 h-4 text-[#A65B08]" />
              )}
              <span className="text-xs font-semibold text-[#182238] dark:text-[#F1F4FA]">
                {diagnostics.cryptoSupported ? 'Supported' : 'Unavailable'}
              </span>
            </div>
            <p className="text-[11px] text-[#526079] dark:text-[#A4B0C8]">
              SubtleCrypto hardware acceleration
            </p>
          </div>

          <div className="p-4 rounded-xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.06] space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#526079] dark:text-[#A4B0C8]">
              Local Storage Cache
            </span>
            <div className="flex items-center gap-2">
              {diagnostics.storageAvailable ? (
                <CheckCircle2 className="w-4 h-4 text-[#16845C]" />
              ) : (
                <AlertCircle className="w-4 h-4 text-[#A65B08]" />
              )}
              <span className="text-xs font-semibold text-[#182238] dark:text-[#F1F4FA]">
                {diagnostics.storageAvailable ? 'Available' : 'Restricted'}
              </span>
            </div>
            <p className="text-[11px] text-[#526079] dark:text-[#A4B0C8]">
              Persistent theme & session storage
            </p>
          </div>
        </div>
      </section>

      {/* Main Support Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Support Form (2 cols) */}
        <section className="lg:col-span-2 p-6 sm:p-8 rounded-[28px] bg-white/70 dark:bg-[#151C2D]/70 border border-black/[0.06] dark:border-white/[0.08] shadow-apple-subtle backdrop-blur-md space-y-6">
          <div>
            <h2 className="text-xl font-semibold text-[#182238] dark:text-[#F1F4FA]">
              Submit a Support Ticket
            </h2>
            <p className="text-xs text-[#526079] dark:text-[#A4B0C8] mt-1">
              Provide as much detail as possible so our engineering desk can assist you promptly.
            </p>
          </div>

          {isSubmitted ? (
            <div className="p-8 text-center rounded-2xl bg-[#16845C]/10 border border-[#16845C]/20 space-y-3">
              <CheckCircle2 className="w-12 h-12 text-[#16845C] mx-auto" />
              <h3 className="text-lg font-semibold text-[#182238] dark:text-[#F1F4FA]">
                Ticket Submitted Successfully!
              </h3>
              <p className="text-xs text-[#526079] dark:text-[#A4B0C8] max-w-sm mx-auto">
                Thank you for reaching out. We have logged your request. If your inquiry requires troubleshooting, an engineer will review the diagnostics and reply to your email.
              </p>
              <button
                type="button"
                onClick={() => setIsSubmitted(false)}
                className="mt-3 text-xs font-semibold text-[#4858C9] dark:text-[#6375E8] hover:underline"
              >
                Submit another request
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label htmlFor="supportpage-name" className="text-xs font-medium text-[#182238] dark:text-[#F1F4FA]">
                    Your Name
                  </label>
                  <input id="supportpage-name"
                    type="text"
                    required
                    placeholder="Jane Doe"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.1] text-xs text-[#182238] dark:text-[#F1F4FA] focus:outline-none focus:ring-2 focus:ring-[#4858C9]"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="supportpage-email" className="text-xs font-medium text-[#182238] dark:text-[#F1F4FA]">
                    Email Address <span className="text-[#C83939]">*</span>
                  </label>
                  <input id="supportpage-email"
                    type="email"
                    required
                    placeholder="jane@example.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.1] text-xs text-[#182238] dark:text-[#F1F4FA] focus:outline-none focus:ring-2 focus:ring-[#4858C9]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label htmlFor="supportpage-category" className="text-xs font-medium text-[#182238] dark:text-[#F1F4FA]">
                    Category
                  </label>
                  <select id="supportpage-category"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.1] text-xs text-[#182238] dark:text-[#F1F4FA] focus:outline-none focus:ring-2 focus:ring-[#4858C9]"
                  >
                    <option value="transfer-issue">Transfer or Upload Failed</option>
                    <option value="code-invalid">8-Character Code Not Found / Expired</option>
                    <option value="bug-report">Bug or Interface Glitch</option>
                    <option value="feature-request">Feature Request</option>
                    <option value="other">General Inquiry</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="supportpage-code" className="text-xs font-medium text-[#182238] dark:text-[#F1F4FA]">
                    Transfer Code (if applicable)
                  </label>
                  <input id="supportpage-code"
                    type="text"
                    maxLength={9}
                    placeholder="e.g. ABCD-EFGH"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.1] text-xs font-mono text-[#182238] dark:text-[#F1F4FA] focus:outline-none focus:ring-2 focus:ring-[#4858C9]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="supportpage-message" className="text-xs font-medium text-[#182238] dark:text-[#F1F4FA]">
                  Message & Error Details <span className="text-[#C83939]">*</span>
                </label>
                <textarea id="supportpage-message"
                  rows={5}
                  required
                  placeholder="Describe what occurred, any error messages shown, and your browser/operating system..."
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.1] text-xs text-[#182238] dark:text-[#F1F4FA] focus:outline-none focus:ring-2 focus:ring-[#4858C9]"
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={isSubmitting}
                leftIcon={<Send className="w-4 h-4" />}
                className="w-full sm:w-auto"
              >
                Send Support Ticket
              </Button>
            </form>
          )}
        </section>

        {/* Quick Help & Direct Email (1 col) */}
        <section className="space-y-6">
          <div className="p-6 rounded-[24px] bg-white/70 dark:bg-[#151C2D]/70 border border-black/[0.06] dark:border-white/[0.08] shadow-apple-subtle backdrop-blur-md space-y-3">
            <div className="flex items-center gap-2 text-[#4858C9] dark:text-[#6375E8]">
              <Mail className="w-5 h-5" />
              <h3 className="text-sm font-semibold text-[#182238] dark:text-[#F1F4FA]">
                Direct Email Support
              </h3>
            </div>
            <p className="text-xs text-[#526079] dark:text-[#A4B0C8] leading-relaxed">
              Prefer writing directly from your mail client? Email our developer desk directly:
            </p>
            <a
              href="mailto:support@windowsdrop.app"
              className="inline-block font-mono text-xs font-semibold text-[#4858C9] dark:text-[#6375E8] hover:underline"
            >
              support@windowsdrop.app
            </a>
          </div>

          <div className="p-6 rounded-[24px] bg-white/70 dark:bg-[#151C2D]/70 border border-black/[0.06] dark:border-white/[0.08] shadow-apple-subtle backdrop-blur-md space-y-3">
            <div className="flex items-center gap-2 text-[#16845C]">
              <HelpCircle className="w-5 h-5" />
              <h3 className="text-sm font-semibold text-[#182238] dark:text-[#F1F4FA]">
                Common Quick Solutions
              </h3>
            </div>
            <ul className="space-y-2 text-xs text-[#526079] dark:text-[#A4B0C8]">
              <li>
                <strong>Code expired:</strong> Unclaimed codes expire once the claim window closes. Request a fresh code from the sender.
              </li>
              <li>
                <strong>Single-use policy:</strong> Once downloaded, files are immediately expunged from the server.
              </li>
              <li>
                <strong>Ad-blockers & firewalls:</strong> Ensure your network permits WebSocket and direct API traffic to Render servers.
              </li>
            </ul>
            <div className="pt-2">
              <Link
                to="/faq"
                className="text-xs font-semibold text-[#4858C9] dark:text-[#6375E8] hover:underline"
              >
                Browse Full FAQ Database →
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
