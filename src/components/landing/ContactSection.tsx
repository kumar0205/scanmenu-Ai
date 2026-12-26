import { useState, type FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, Copy, Check, Send, CheckCircle2 } from 'lucide-react';
import { CONTACT_EMAIL } from './landingData';
import { EASE_OUT_EXPO } from './motionPrimitives';

interface FormState {
  name: string;
  restaurantName: string;
  replyTo: string;
  message: string;
}

const INITIAL_FORM: FormState = {
  name: '',
  restaurantName: '',
  replyTo: '',
  message: '',
};

export function ContactSection() {
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [error, setError] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [emailCopied, setEmailCopied] = useState(false);
  const [draftCopied, setDraftCopied] = useState(false);
  const [lastDraftText, setLastDraftText] = useState('');

  function buildMessageBody(data: FormState): string {
    return [
      `Name: ${data.name.trim()}`,
      `Restaurant: ${data.restaurantName.trim() || 'Not specified'}`,
      `Contact (Email / Phone): ${data.replyTo.trim()}`,
      '',
      'Message:',
      data.message.trim(),
    ].join('\n');
  }

  function handleCopyEmail() {
    navigator.clipboard
      .writeText(CONTACT_EMAIL)
      .then(() => {
        setEmailCopied(true);
        window.setTimeout(() => setEmailCopied(false), 2200);
      })
      .catch(() => {
        // Clipboard API may be unavailable in some contexts
      });
  }

  function handleCopyDraft() {
    if (!lastDraftText) return;
    navigator.clipboard
      .writeText(lastDraftText)
      .then(() => {
        setDraftCopied(true);
        window.setTimeout(() => setDraftCopied(false), 2200);
      })
      .catch(() => {
        // Ignore clipboard errors
      });
  }

  function showError(msg: string) {
    setError(msg);
    setErrorKey((k) => k + 1);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const name = form.name.trim();
    const replyTo = form.replyTo.trim();
    const message = form.message.trim();

    if (!name) {
      showError('Please enter your name.');
      return;
    }
    if (!replyTo) {
      showError('Please enter your email address or phone number.');
      return;
    }
    if (!message) {
      showError('Please share a short note about your restaurant or setup request.');
      return;
    }

    setError(null);
    const subject = `ScanMenu Setup Request${form.restaurantName.trim() ? `: ${form.restaurantName.trim()}` : ''}`;
    const bodyText = buildMessageBody(form);
    const mailtoUrl = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyText)}`;

    setLastDraftText(`To: ${CONTACT_EMAIL}\nSubject: ${subject}\n\n${bodyText}`);
    setSubmitted(true);

    // Open the visitor's default email client pre-addressed to cjvkumarraja@gmail.com
    window.location.href = mailtoUrl;
  }

  return (
    <section
      id="contact"
      className="scroll-mt-20 border-t border-[#E5E0D8] bg-[#FAFAF8]"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-start">
          {/* Left Info Column */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.54, ease: EASE_OUT_EXPO }}
            className="lg:col-span-5 space-y-6 text-left"
          >
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7C3AED]">
                Get Set Up
              </p>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight leading-[1.08] text-[#161513]">
                Set Up ScanMenu for Your Restaurant.
              </h2>
              <p className="text-[15.5px] leading-relaxed text-[#57524B]">
                Share your restaurant details using the form or email directly to get your account, menu, and table QR codes set up.
              </p>
            </div>

            <div className="rounded-2xl bg-[#F4F1EA] border border-[#E2DCD2] hover:border-[#CBC3B5] p-5 space-y-3 transition-colors">
              <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.12em] text-[#6B655D]">
                <Mail className="w-4 h-4 text-[#7C3AED]" />
                <span>Direct Email</span>
              </div>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="sm-underline-link font-heading text-lg font-bold text-[#161513] hover:text-[#7C3AED] transition-colors break-all"
              >
                {CONTACT_EMAIL}
              </a>
              <div>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="sm-btn-secondary inline-flex items-center gap-1.5 rounded-lg bg-[#FFFEFC] hover:bg-[#EFEBE2] border border-[#D8D1C5] px-3 py-1.5 text-xs font-bold text-[#2C2824]"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {emailCopied ? (
                      <motion.span
                        key="copied"
                        initial={{ opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.85 }}
                        transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
                        className="inline-flex items-center gap-1.5"
                      >
                        <Check className="w-3.5 h-3.5 text-[#15803D]" />
                        Email copied
                      </motion.span>
                    ) : (
                      <motion.span
                        key="copy"
                        initial={{ opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.85 }}
                        transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
                        className="inline-flex items-center gap-1.5"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Copy email address
                      </motion.span>
                    )}
                  </AnimatePresence>
                </button>
              </div>
            </div>
          </motion.div>

          {/* Right Form Column */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.56, delay: 0.06, ease: EASE_OUT_EXPO }}
            className="lg:col-span-7"
          >
            <div className="rounded-3xl bg-[#FFFEFC] border border-[#E2DCD2] p-6 sm:p-8 shadow-[0_18px_46px_-26px_rgba(22,21,19,0.18)]">
              <AnimatePresence mode="wait">
                {submitted ? (
                  <motion.div
                    key="contact-success"
                    initial={{ opacity: 0, y: 12, scale: 0.985 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
                    className="space-y-5 text-left py-2"
                  >
                    <div className="inline-flex items-center gap-2 rounded-full bg-[#EFFDF5] border border-[#BBF7D0] px-3.5 py-1.5 text-xs font-bold text-[#166534]">
                      <CheckCircle2 className="w-4 h-4" />
                      Email draft ready
                    </div>
                    <div className="space-y-2">
                      <h3 className="font-heading text-2xl font-bold text-[#161513]">
                        Thanks, {form.name.trim()}.
                      </h3>
                      <p className="text-[14.5px] leading-relaxed text-[#57524B]">
                        Your email app should open with a pre-filled message to{' '}
                        <a
                          href={`mailto:${CONTACT_EMAIL}`}
                          className="font-bold text-[#161513] underline underline-offset-2"
                        >
                          {CONTACT_EMAIL}
                        </a>
                        . If it did not open automatically, copy the message below and send it from your email client.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={handleCopyDraft}
                        className="sm-btn-primary sm-btn-dark inline-flex items-center gap-2 rounded-xl bg-[#161513] hover:bg-[#2C2925] text-[#FAFAF8] px-4 py-2.5 text-sm font-bold"
                      >
                        {draftCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        <span>{draftCopied ? 'Copied message' : 'Copy message'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSubmitted(false);
                          setForm(INITIAL_FORM);
                        }}
                        className="sm-btn-secondary inline-flex items-center gap-2 rounded-xl bg-[#F4F1EA] hover:bg-[#EAE5DC] text-[#2C2824] px-4 py-2.5 text-sm font-bold"
                      >
                        Send another message
                      </button>
                    </div>
                  </motion.div>
                ) : (
                  <motion.form
                    key="contact-form"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={handleSubmit}
                    className="space-y-4 text-left"
                    noValidate
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-bold text-[#2E2A25]">Your Name *</span>
                        <input
                          type="text"
                          required
                          value={form.name}
                          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                          placeholder="e.g., Arjun Rao"
                          className="w-full rounded-xl bg-[#F8F6F1] focus:bg-[#FFFEFC] border border-[#DED8CC] focus:border-[#7C3AED] focus:ring-4 focus:ring-[#7C3AED]/10 px-3.5 py-2.5 text-sm text-[#161513] placeholder:text-[#8E877D] focus:outline-none transition-all duration-200"
                        />
                      </label>

                      <label className="block space-y-1.5">
                        <span className="text-xs font-bold text-[#2E2A25]">Restaurant Name</span>
                        <input
                          type="text"
                          value={form.restaurantName}
                          onChange={(e) => setForm((f) => ({ ...f, restaurantName: e.target.value }))}
                          placeholder="e.g., Spice Kitchen"
                          className="w-full rounded-xl bg-[#F8F6F1] focus:bg-[#FFFEFC] border border-[#DED8CC] focus:border-[#7C3AED] focus:ring-4 focus:ring-[#7C3AED]/10 px-3.5 py-2.5 text-sm text-[#161513] placeholder:text-[#8E877D] focus:outline-none transition-all duration-200"
                        />
                      </label>
                    </div>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-[#2E2A25]">Your Email or Phone *</span>
                      <input
                        type="text"
                        required
                        value={form.replyTo}
                        onChange={(e) => setForm((f) => ({ ...f, replyTo: e.target.value }))}
                        placeholder="you@example.com or +91 ..."
                        className="w-full rounded-xl bg-[#F8F6F1] focus:bg-[#FFFEFC] border border-[#DED8CC] focus:border-[#7C3AED] focus:ring-4 focus:ring-[#7C3AED]/10 px-3.5 py-2.5 text-sm text-[#161513] placeholder:text-[#8E877D] focus:outline-none transition-all duration-200"
                      />
                    </label>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-[#2E2A25]">How can we help? *</span>
                      <textarea
                        required
                        rows={4}
                        value={form.message}
                        onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                        placeholder="Tell us about your restaurant, number of tables, and whether you'd like QR dine-in ordering, delivery, or AI menu setup."
                        className="w-full rounded-xl bg-[#F8F6F1] focus:bg-[#FFFEFC] border border-[#DED8CC] focus:border-[#7C3AED] focus:ring-4 focus:ring-[#7C3AED]/10 px-3.5 py-2.5 text-sm text-[#161513] placeholder:text-[#8E877D] focus:outline-none transition-all duration-200 resize-y"
                      />
                    </label>

                    {error && (
                      <p
                        key={errorKey}
                        role="alert"
                        className="sm-shake rounded-xl bg-[#FEF3F2] border border-[#F4C7C3] px-3.5 py-2.5 text-xs font-semibold text-[#991B1B]"
                      >
                        {error}
                      </p>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                      <p className="text-xs font-medium text-[#6B655D]">
                        Messages are directed to <span className="font-bold text-[#2C2824]">{CONTACT_EMAIL}</span>.
                      </p>
                      <button
                        type="submit"
                        className="sm-btn-primary inline-flex items-center justify-center gap-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-[#FAFAF8] px-6 py-3 text-sm font-bold shrink-0 shadow-[0_10px_24px_-10px_rgba(124,58,237,0.42)]"
                      >
                        <Send className="w-4 h-4 sm-arrow" />
                        <span>Send Message</span>
                      </button>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

