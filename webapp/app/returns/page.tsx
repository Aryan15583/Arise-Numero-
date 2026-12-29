import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Returns Policy",
  description:
    "Arise Numero Returns Policy — 14-day returns on eligible items, how to return, refunds and non-returnable items.",
  path: "/returns",
});

export default function ReturnsPage() {
  return (
    <>
      <Header />
      <main id="main-content">
        <nav className="breadcrumb container" aria-label="Breadcrumb">
          <ol role="list"><li><Link href="/">Home</Link></li><li aria-current="page">Returns</li></ol>
        </nav>

        <div className="container legal-page">
          <aside className="legal-toc" aria-labelledby="toc-heading">
            <h2 id="toc-heading" className="toc-title">Contents</h2>
            <nav aria-label="Policy sections">
              <ol className="toc-list" role="list">
                <li><a href="#returns-policy">1. Returns Policy</a></li>
                <li><a href="#how-to-return">2. How to Return</a></li>
                <li><a href="#refunds">3. Refunds</a></li>
                <li><a href="#non-returnable">4. Non-Returnable Items</a></li>
                <li><a href="#shipping">5. Shipping &amp; Delivery</a></li>
                <li><a href="#lost-damaged">6. Lost or Damaged Orders</a></li>
                <li><a href="#contact-returns">7. Contact</a></li>
              </ol>
            </nav>
          </aside>

          <article className="legal-content" aria-labelledby="returns-heading">
            <header className="legal-header">
              <h1 id="returns-heading" className="legal-title">Returns Policy</h1>
              <p className="legal-meta">Last updated: <time dateTime="2025-01-01">1 January 2025</time></p>
            </header>

            <section id="returns-policy"><h2>1. Returns Policy</h2>
              <p>We want you to be completely satisfied with your purchase. We offer a <strong>14-day return window</strong> from the date of delivery on all eligible non-customised physical products.</p>
              <div className="policy-highlight" role="note">
                <strong>To be eligible for a return, items must be:</strong>
                <ul>
                  <li>Returned within 14 days of your delivery date</li>
                  <li>Unworn and in original condition</li>
                  <li>In their original packaging (Arise Numero gift box)</li>
                  <li>Not customised or personalised</li>
                </ul>
              </div>
              <p><strong>Natural variations</strong> in crystal colour, texture, or pattern are characteristics of authentic gemstones and do not qualify as defects.</p>
            </section>

            <section id="how-to-return"><h2>2. How to Return</h2>
              <ol className="numbered-list">
                <li><strong>Contact us</strong> within 14 days of delivery at <a href="mailto:arisenumero@gmail.com">arisenumero@gmail.com</a> with your order number and reason for return</li>
                <li><strong>Receive your return authorisation</strong> — we&apos;ll confirm your return is eligible and provide a return address</li>
                <li><strong>Pack securely</strong> — use the original packaging if possible</li>
                <li><strong>Ship the item</strong> — use a tracked shipping method</li>
                <li><strong>Confirmation &amp; refund</strong> — processed within 5–7 business days of receipt</li>
              </ol>
            </section>

            <section id="refunds"><h2>3. Refunds</h2>
              <p>Approved refunds are processed within <strong>5–7 business days</strong> of receiving the returned item, to the original payment method used at checkout. Original shipping costs are non-refundable unless the return is due to our error.</p>
            </section>

            <section id="non-returnable"><h2>4. Non-Returnable Items</h2>
              <ul>
                <li>Customised or personalised pieces</li>
                <li>Numerology readings once delivered (digital personalised service)</li>
                <li>Items returned after the 14-day window</li>
              </ul>
            </section>

            <section id="shipping"><h2>5. Shipping &amp; Delivery</h2>
              <p>Dispatch times, shipping charges, delivery times by country, tracking and customs duties are set out in our <Link href="/shipping">Shipping &amp; Delivery Policy</Link>.</p>
            </section>

            <section id="lost-damaged"><h2>6. Lost or Damaged Orders</h2>
              <p>If your order arrives damaged, please photograph the damage immediately and contact us at <a href="mailto:arisenumero@gmail.com">arisenumero@gmail.com</a> within 48 hours of delivery. We will arrange a replacement or full refund.</p>
            </section>

            <section id="contact-returns"><h2>7. Contact</h2>
              <address>
                <strong>Arise Numero — Returns</strong><br />
                Email: <a href="mailto:arisenumero@gmail.com">arisenumero@gmail.com</a><br />
                General enquiries: <a href="mailto:arisenumero@gmail.com">arisenumero@gmail.com</a>
              </address>
            </section>
          </article>
        </div>
      </main>
      <Footer />
    </>
  );
}
