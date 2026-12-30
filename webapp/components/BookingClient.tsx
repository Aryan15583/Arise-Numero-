"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Script from "next/script";
import { useCurrency } from "./CurrencyContext";
import { Icon } from "./Icon";
import { findReadingPackage, type ReadingPackage } from "@/lib/reading-packages";
import { ageFromDob, ADULT_AGE } from "@/lib/age";

// Labelled by country so people find theirs quickly; the value saved with the
// booking is the standard timezone id.
const TIMEZONES = [
  { value: "Asia/Kolkata", label: "India (IST, UTC+5:30)" },
  { value: "America/New_York", label: "USA & Canada – Eastern (ET, UTC-5/-4)" },
  { value: "America/Chicago", label: "USA & Canada – Central (CT, UTC-6/-5)" },
  { value: "America/Denver", label: "USA & Canada – Mountain (MT, UTC-7/-6)" },
  { value: "America/Los_Angeles", label: "USA & Canada – Pacific (PT, UTC-8/-7)" },
  { value: "Europe/London", label: "United Kingdom (GMT/BST, UTC+0/+1)" },
  { value: "Europe/Paris", label: "France, Germany & Central Europe (CET, UTC+1/+2)" },
  { value: "Australia/Sydney", label: "Australia – Sydney & Melbourne (AEST, UTC+10/+11)" },
  { value: "Asia/Dubai", label: "United Arab Emirates (GST, UTC+4)" },
  { value: "Asia/Singapore", label: "Singapore (SGT, UTC+8)" },
];

const FOCUS_OPTIONS = [
  { value: "career", label: "Career & Life Purpose" },
  { value: "relationships", label: "Relationships & Compatibility" },
  { value: "finance", label: "Finances & Abundance" },
  { value: "health", label: "Health & Wellbeing" },
  { value: "spirituality", label: "Spiritual Growth" },
];

function browserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
}

const noSubscribe = () => () => {};

// What our server returns when the booking needs paying: the Razorpay order
// to open (the amount is set on the server, from the plan's price).
type PaymentStart = {
  keyId: string;
  razorpayOrderId: string;
  amount: number;
  currency: string;
  amountInr: number;
  storeName: string;
  description: string;
  prefill: { name: string; email: string; contact: string };
};

const inr = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export function BookingClient({
  plans: PACKAGES,
  initialPackage,
  payment = { required: false, inrRate: 83.5 },
}: {
  plans: ReadingPackage[];
  initialPackage?: string;
  payment?: { required: boolean; inrRate: number };
}) {
  const { format } = useCurrency();
  // A guide page can link straight to a plan with /booking?package=mobile-numerology.
  const [selectedPackage, setSelectedPackage] = useState<string | null>(findReadingPackage(PACKAGES, initialPackage)?.key ?? null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [birthName, setBirthName] = useState("");
  const [dob, setDob] = useState("");
  const age = dob ? ageFromDob(dob) : null;
  const minor = age !== null && age < ADULT_AGE;
  // Default to the visitor's own timezone (when it's one we offer) until they pick another. Read via
  // useSyncExternalStore so the server renders "" and the client fills it in without a hydration mismatch.
  const detectedTz = useSyncExternalStore(noSubscribe, browserTimezone, () => "");
  const [pickedTz, setPickedTz] = useState<string | null>(null);
  const timezone = pickedTz ?? (TIMEZONES.some((t) => t.value === detectedTz) ? detectedTz : "");
  const [sessionDate, setSessionDate] = useState("");
  const [minSessionDate] = useState(() => new Date(Date.now() + 86400000).toISOString().split("T")[0]);
  const [focus, setFocus] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [disclaimerConsent, setDisclaimerConsent] = useState(false);
  const [termsConsent, setTermsConsent] = useState(false);
  const [guardianConsent, setGuardianConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  // A booking saved but not paid yet (Razorpay closed or failed): paying again
  // reuses it instead of making a second booking, unless the plan changes.
  const [pending, setPending] = useState<{ bookingId: string; packageKey: string; start: PaymentStart } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [paidInr, setPaidInr] = useState<number | null>(null);

  function toggleFocus(value: string) {
    setFocus((prev) => (prev.includes(value) ? prev.filter((f) => f !== value) : [...prev, value]));
  }

  const pkg = PACKAGES.find((p) => p.key === selectedPackage);
  const isPremium = !!pkg?.liveSession;
  // Same rounding as the server (lib/booking-payment.ts planAmountInr).
  const amountInr = pkg ? Math.round(pkg.price * payment.inrRate * 100) / 100 : null;

  // Asks our server (which asks Razorpay) whether the booking is paid.
  async function checkPaid(bookingId: string, attempts: number): Promise<boolean> {
    for (let attempt = 0; attempt < attempts; attempt++) {
      try {
        const res = await fetch(`/api/bookings/${bookingId}/payment-status`);
        const data = await res.json();
        if (res.ok && data.paymentStatus === "paid") {
          setPaidInr(data.amountPaidInr ?? null);
          setPending(null);
          setSuccess(true);
          return true;
        }
      } catch {
        /* retry */
      }
      if (attempt < attempts - 1) await new Promise((r) => setTimeout(r, 1500));
    }
    return false;
  }

  function openPayment(bookingId: string, start: PaymentStart) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const RazorpayCtor = (window as any).Razorpay;
    if (!RazorpayCtor) {
      setError("The payment window didn't load. Please check your connection, refresh the page and try again.");
      return;
    }
    const ref = bookingId.slice(-8).toUpperCase();
    const checkout = new RazorpayCtor({
      key: start.keyId,
      order_id: start.razorpayOrderId,
      amount: start.amount,
      currency: start.currency,
      name: start.storeName,
      description: start.description,
      prefill: start.prefill,
      notes: { booking: ref },
      theme: { color: "#b8975a" },
      // UPI first (Google Pay, PhonePe, Paytm…), then Razorpay's usual options.
      config: {
        display: {
          blocks: { upi: { name: "Pay with UPI / Google Pay", instruments: [{ method: "upi" }] } },
          sequence: ["block.upi"],
          preferences: { show_default_blocks: true },
        },
      },
      handler: async () => {
        setConfirming(true);
        const ok = await checkPaid(bookingId, 6);
        if (!ok) setError(`We're still confirming your payment. If money left your account, contact us with booking reference ${ref} — there's no need to pay again.`);
        setConfirming(false);
      },
      modal: {
        // Closed without a success callback: a late UPI approval may still
        // have gone through, so check once.
        ondismiss: async () => {
          setConfirming(true);
          const ok = await checkPaid(bookingId, 1);
          if (!ok) setError("Payment wasn't completed, so your booking isn't confirmed yet. Your details are saved — press the button to pay and confirm.");
          setConfirming(false);
        },
      },
    });
    checkout.open();
  }

  function selectPackage(key: string) {
    setSelectedPackage(key);
    document.getElementById("booking-form-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPackage) return setError("Please select a reading package above.");
    if (!firstName || !lastName || !email || !phone.trim() || !birthName || !dob) return setError("Please fill in all required fields.");
    if (phone.replace(/\D/g, "").length < 7) return setError("Please enter a valid contact number.");
    if (isPremium && !sessionDate) return setError("Please select a preferred session date for your live session.");
    if (age === null) return setError("Please enter a valid date of birth.");
    if (minor && !guardianConsent) return setError("For someone under 18, a parent or guardian must confirm their consent below.");
    if (!privacyConsent || !disclaimerConsent || !termsConsent) return setError("Please accept all required consents.");

    setError(null);
    // Already saved, only the payment is missing: open Razorpay again.
    if (pending && pending.packageKey === selectedPackage) {
      openPayment(pending.bookingId, pending.start);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          clientEmail: email,
          clientPhone: phone.trim(),
          birthName,
          dateOfBirth: dob,
          packageSelected: selectedPackage,
          timezone,
          sessionDate: isPremium ? sessionDate : null,
          readingFocus: focus,
          additionalNotes: notes,
          guardianConsent: minor ? guardianConsent : undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Could not submit your booking. Please try again.");
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (data.payment) {
        setPending({ bookingId: data.id, packageKey: selectedPackage, start: data.payment });
        openPayment(data.id, data.payment);
        return;
      }
      setSuccess(true);
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <section className="section" aria-labelledby="packages-heading">
        <div className="container">
          <h2 id="packages-heading" className="section-title text-center">Choose Your Package</h2>
          <div className="packages-grid" role="list" aria-label="Reading package options">
            {PACKAGES.map((p) => (
              <article
                key={p.key}
                className={`package-card ${p.popular ? "package-card--popular" : ""} ${selectedPackage === p.key ? "package-card--selected" : ""}`}
                role="listitem"
              >
                {p.popular && <div className="popular-badge">Most Popular</div>}
                <div className="package-header">
                  <h3 className="package-name">{p.name}</h3>
                  <div className="package-price">{format(p.price)}</div>
                </div>
                <ul className="package-features">
                  {p.features.map((f) => <li key={f}>✓ {f}</li>)}
                </ul>
                <button
                  className={`btn ${p.popular ? "btn-primary" : "btn-outline"} btn-lg`}
                  onClick={() => selectPackage(p.key)}
                  style={{ width: "100%" }}
                >
                  Select Package
                </button>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section booking-form-section" id="booking-form-section" aria-labelledby="booking-form-heading">
        <div className="container booking-layout">
          <div className="booking-form-wrap">
            <h2 id="booking-form-heading" className="section-title">Your Information</h2>

            <div className="data-notice" role="note">
              <strong>Why we collect this information:</strong>
              <p>
                We require your full birth name and date of birth <strong>strictly</strong> to calculate your numeric
                blueprint. This information is used solely for your reading and is never shared with third parties.
                Please review our <Link href="/privacy">Privacy Policy</Link>.
              </p>
            </div>

            {success ? (
              <div className="form-success" role="status">
                <strong>✓ {paidInr != null ? "Payment received — Booking Confirmed!" : "Booking Confirmed!"}</strong><br />
                {paidInr != null ? <>We have received your payment of <strong>{inr(paidInr)}</strong>. </> : <>We have received your booking. </>}
                A confirmation has been sent to <strong>{email}</strong>. We will be in touch within 24 hours.
              </div>
            ) : (
              <form className="booking-form" noValidate onSubmit={handleSubmit} aria-label="Numerology reading intake form">
                <div className="selected-package-display" aria-live="polite">
                  <p>
                    Selected: <strong>{pkg ? pkg.name : "Please select a package above"}</strong>
                    {pkg && <> &mdash; <span>{format(pkg.price)}</span></>}
                    {pkg && payment.required && amountInr != null && format(pkg.price) !== inr(amountInr) && (
                      <span className="form-hint"> (charged as {inr(amountInr)})</span>
                    )}
                  </p>
                </div>

                <fieldset className="checkout-fieldset">
                  <legend className="checkout-section-title">Personal Details</legend>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label" htmlFor="book-first">First Name <span className="required">*</span></label>
                      <input type="text" id="book-first" className="form-input" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Jane" />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="book-last">Last Name <span className="required">*</span></label>
                      <input type="text" id="book-last" className="form-input" value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Smith" />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="book-email">Email Address <span className="required">*</span></label>
                    <input type="email" id="book-email" className="form-input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="your@email.com" />
                    <p className="form-hint">Your completed reading will be delivered to this email address.</p>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="book-phone">Contact Number <span className="required">*</span></label>
                    <input type="tel" id="book-phone" className="form-input" autoComplete="tel" inputMode="tel" maxLength={25} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
                    <p className="form-hint">We&apos;ll use this only if we need to reach you about your reading.</p>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="book-birth-name">Full Birth Name <span className="required">*</span></label>
                    <input type="text" id="book-birth-name" className="form-input" value={birthName} onChange={(e) => setBirthName(e.target.value)} placeholder="Jane Elizabeth Smith" />
                    <p className="form-hint">Enter your full legal name as recorded on your birth certificate.</p>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="book-dob">Date of Birth <span className="required">*</span></label>
                    <input type="date" id="book-dob" className="form-input" value={dob} onChange={(e) => setDob(e.target.value)} />
                  </div>
                </fieldset>

                <fieldset className="checkout-fieldset">
                  <legend className="checkout-section-title">Scheduling &amp; Timezone</legend>
                  <p className="form-hint">All times are automatically converted to your local timezone.</p>
                  <div className="form-group">
                    <label className="form-label" htmlFor="book-timezone">Your Timezone <span className="required">*</span></label>
                    <select id="book-timezone" className="form-input" value={timezone} onChange={(e) => setPickedTz(e.target.value)}>
                      <option value="">Select your timezone…</option>
                      {TIMEZONES.map((tz) => <option key={tz.value} value={tz.value}>{tz.label}</option>)}
                    </select>
                  </div>
                  {isPremium && (
                    <div className="form-group">
                      <label className="form-label" htmlFor="book-session-date">Preferred Session Date <span className="required">*</span></label>
                      <input
                        type="date"
                        id="book-session-date"
                        className="form-input"
                        value={sessionDate}
                        min={minSessionDate}
                        onChange={(e) => setSessionDate(e.target.value)}
                      />
                      <p className="form-hint">Available Monday–Saturday. Times confirmed by email within 24 hours.</p>
                    </div>
                  )}
                </fieldset>

                <fieldset className="checkout-fieldset">
                  <legend className="checkout-section-title">Reading Focus <span className="optional-label">(optional)</span></legend>
                  <div className="form-group">
                    <label className="form-label">What areas would you like the reading to focus on?</label>
                    <div className="focus-checkboxes" role="group" aria-label="Reading focus areas">
                      {FOCUS_OPTIONS.map((f) => (
                        <label className="checkbox-label" key={f.value}>
                          <input type="checkbox" checked={focus.includes(f.value)} onChange={() => toggleFocus(f.value)} /> {f.label}
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="book-notes">Additional Notes</label>
                    <textarea id="book-notes" className="form-input form-textarea" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Any specific questions or areas you'd like addressed…" />
                  </div>
                </fieldset>

                <div className="checkout-consent">
                  <label className="checkbox-label">
                    <input type="checkbox" checked={privacyConsent} onChange={(e) => setPrivacyConsent(e.target.checked)} />
                    <span className="checkbox-text">I consent to my name and date of birth being used <strong>strictly</strong> to calculate my numerology reading per the <Link href="/privacy" target="_blank">Privacy Policy</Link>. <span className="required">*</span></span>
                  </label>
                  <label className="checkbox-label">
                    <input type="checkbox" checked={disclaimerConsent} onChange={(e) => setDisclaimerConsent(e.target.checked)} />
                    <span className="checkbox-text">I understand this reading is for <strong>entertainment and self-insight purposes only</strong>. <span className="required">*</span></span>
                  </label>
                  <label className="checkbox-label">
                    <input type="checkbox" checked={termsConsent} onChange={(e) => setTermsConsent(e.target.checked)} />
                    <span className="checkbox-text">I agree to the <Link href="/terms" target="_blank">Terms of Service</Link> and confirm I am 18 or older{minor ? " (I am the parent or guardian making this booking)" : ""}. <span className="required">*</span></span>
                  </label>
                  {minor && (
                    <div className="guardian-consent" role="note">
                      <p><strong>This reading is for someone under 18.</strong> Under India&apos;s data protection law, a parent or legal guardian must book it and consent to their child&apos;s name and date of birth being used.</p>
                      <label className="checkbox-label">
                        <input type="checkbox" checked={guardianConsent} onChange={(e) => setGuardianConsent(e.target.checked)} />
                        <span className="checkbox-text">I am this person&apos;s parent or legal guardian and I consent to their details being used only for this reading. <span className="required">*</span></span>
                      </label>
                    </div>
                  )}
                </div>

                {error && <p className="form-error" role="alert">{error}</p>}

                {payment.required && <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />}
                <button type="submit" className="btn btn-primary btn-lg" disabled={submitting || confirming}>
                  {submitting
                    ? payment.required ? "Opening secure payment…" : "Submitting…"
                    : confirming
                      ? "Confirming payment…"
                      : payment.required && amountInr != null
                        ? `Confirm & Pay ${inr(amountInr)}`
                        : "Confirm Booking"}
                </button>

                <p className="checkout-final-note">
                  {payment.required
                    ? "You'll pay securely through Razorpay — UPI, Google Pay, cards or netbanking. Your booking is confirmed as soon as the payment goes through."
                    : "Payment instructions will be sent to your email after booking."}
                </p>
              </form>
            )}
          </div>

          <aside className="booking-sidebar" aria-labelledby="booking-sidebar-heading">
            <h2 id="booking-sidebar-heading" className="summary-title">What to Expect</h2>
            <ol className="booking-steps-list" role="list">
              <li>{payment.required ? <><strong>Submit &amp; pay</strong> — Complete the form above and pay securely online.</> : <><strong>Submit</strong> — Complete the intake form above.</>}</li>
              <li><strong>Confirmation</strong> — You&apos;ll receive an email confirmation within minutes.</li>
              <li><strong>Reading Prepared</strong> — Your numerologist calculates and writes your report.</li>
              <li><strong>Delivery</strong> — Your PDF report (and session link if applicable) is emailed to you.</li>
              <li><strong>Follow-up</strong> — Reply to your report email with any follow-up questions.</li>
            </ol>
            <div className="booking-disclaimer-box" role="note">
              <strong>Reminder:</strong> All readings are for entertainment and self-insight purposes only.
            </div>
            <div className="booking-security">
              <p><Icon name="lock" size={16} /> Secure &amp; private</p>
              <p><Icon name="globe" size={16} /> Available worldwide</p>
              <p><Icon name="clock" size={16} /> Timezone auto-detected</p>
              <p><Icon name="mail" size={16} /> Delivered by email</p>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
