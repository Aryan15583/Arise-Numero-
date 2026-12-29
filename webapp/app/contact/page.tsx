import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ContactFormClient } from "@/components/ContactFormClient";
import { prisma } from "@/lib/db";
import { getSocialLinks } from "@/lib/social";
import { pageMetadata } from "@/lib/seo";
import { getSiteConfig } from "@/lib/site-config";
import { offeredPayments, paymentMethodsText } from "@/lib/payment-methods";
import { Icon } from "@/components/Icon";

export const metadata = pageMetadata({
  title: "Contact Us",
  description:
    "Contact Arise Numero. Get in touch for order support, product questions, or numerology reading enquiries. We respond within 24–48 hours.",
  path: "/contact",
});

const FAQS = [
  {
    q: "How long does shipping take?",
    a: "Delivery times vary by region: India (5–10 business days), USA/Canada (7–14), UK (10–16), Europe (10–18), Australia/NZ (12–20) and the rest of the world (14–25). See our Shipping & Delivery Policy.",
  },
  {
    q: "Are the crystals genuine?",
    a: "Yes. Every piece uses genuine natural gemstones. Natural colour and texture variations are expected and are signs of authenticity.",
  },
  {
    q: "Can I return my order?",
    a: "We offer a 14-day return window on all non-customised items. See our Returns Policy for full details.",
  },
  {
    q: "What is numerology? Is it scientific?",
    a: "Numerology is an ancient belief system that assigns meaning to numbers derived from names and dates. It is not a scientifically validated discipline. Our readings are provided for entertainment and self-insight purposes only.",
  },
  {
    q: "How is my personal data used?",
    a: "Your data is collected only as needed to process your order or reading and is never sold to third parties. You can ask us to see, correct or delete it at any time — see our Privacy Policy.",
  },
  {
    q: "Which payment methods do you accept?",
    a: "PAYMENT_METHODS", // filled in from Admin → Settings below
  },
];

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ product?: string }> }) {
  // "Enquire" buttons on price-on-request items link here with ?product=<id>.
  const { product: productId } = await searchParams;
  const enquiry = productId
    ? await prisma.product.findFirst({ where: { id: productId.slice(0, 100), active: true }, select: { name: true } })
    : null;
  const methods = paymentMethodsText(offeredPayments(await getSiteConfig()));
  const faqs = FAQS.map((f) =>
    f.a === "PAYMENT_METHODS"
      ? { ...f, a: `${methods ? `We accept ${methods}.` : "Please contact us to place an order."} We never collect card numbers directly on this site.` }
      : f
  );
  return (
    <>
      <Header />
      <main id="main-content">
        <nav className="breadcrumb container" aria-label="Breadcrumb">
          <ol role="list">
            <li><Link href="/">Home</Link></li>
            <li aria-current="page">Contact</li>
          </ol>
        </nav>

        <div className="page-header container">
          <h1 className="page-title">Get in Touch</h1>
          <p className="page-subtitle">We&apos;d love to hear from you. We respond to all enquiries within 24–48 hours.</p>
        </div>

        <div className="container contact-layout">
          <section className="contact-form-wrap" aria-labelledby="contact-form-heading">
            <h2 id="contact-form-heading" className="section-title">Send Us a Message</h2>
            <ContactFormClient productName={enquiry?.name} />
          </section>

          <aside className="contact-sidebar" aria-label="Contact information and FAQ">
            <div className="contact-info-card">
              <h2 className="summary-title">Contact Information</h2>
              <ul className="contact-info-list" role="list">
                <li>
                  <span className="contact-info-icon"><Icon name="mail" size={26} /></span>
                  <div><strong>Email</strong><a href="mailto:arisenumero@gmail.com">arisenumero@gmail.com</a></div>
                </li>
                <li>
                  <span className="contact-info-icon"><Icon name="clock" size={26} /></span>
                  <div><strong>Response Time</strong><span>24–48 hours (Mon–Sat)</span></div>
                </li>
                <li>
                  <span className="contact-info-icon"><Icon name="globe" size={26} /></span>
                  <div><strong>Based In</strong><span>Mumbai, India — serving customers worldwide</span></div>
                </li>
              </ul>
            </div>

            {getSocialLinks().length > 0 && (
              <div className="contact-info-card">
                <h2 className="summary-title">Follow Us</h2>
                <div className="contact-socials" aria-label="Social media links">
                  {getSocialLinks().map((l) => (
                    <a key={l.label} href={l.href} className="social-link" target="_blank" rel="noopener noreferrer">{l.label}</a>
                  ))}
                </div>
              </div>
            )}

            <div className="faq-section" aria-labelledby="faq-heading">
              <h2 id="faq-heading" className="summary-title">Frequently Asked Questions</h2>
              <div className="faq-list" role="list">
                {faqs.map((faq) => (
                  <details className="faq-item" role="listitem" key={faq.q}>
                    <summary className="faq-question">{faq.q}</summary>
                    <div className="faq-answer"><p>{faq.a}</p></div>
                  </details>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </main>
      <Footer />
    </>
  );
}
