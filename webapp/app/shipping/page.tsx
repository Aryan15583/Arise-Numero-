import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumbJsonLd, pageMetadata } from "@/lib/seo";
import { getSiteConfig } from "@/lib/site-config";
import { Price } from "@/components/Price";
import { offeredPayments } from "@/lib/payment-methods";
import { DISPATCH_TIME, EXPRESS_TIME, SHIPPING_REGIONS } from "@/lib/shipping";

export const metadata = pageMetadata({
  title: "Shipping & Delivery Policy",
  description:
    "How Arise Numero ships orders: dispatch times, shipping charges, delivery times in India and worldwide, tracking, customs duties and damaged parcels.",
  path: "/shipping",
});

// Charges come from Admin → Settings; refresh every few minutes so the page
// follows any change there.
export const revalidate = 300;

export default async function ShippingPage() {
  const config = await getSiteConfig();
  // Amounts follow the currency chosen in the header.
  const money = (usd: number) => <Price usd={usd} />;
  const email = config.supportEmail || "arisenumero@gmail.com";
  const pay = offeredPayments(config);

  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Shipping & Delivery", path: "/shipping" }])} />
      <Header />
      <main id="main-content">
        <nav className="breadcrumb container" aria-label="Breadcrumb">
          <ol role="list"><li><Link href="/">Home</Link></li><li aria-current="page">Shipping &amp; Delivery</li></ol>
        </nav>

        <div className="container legal-page">
          <aside className="legal-toc" aria-labelledby="toc-heading">
            <h2 id="toc-heading" className="toc-title">Contents</h2>
            <nav aria-label="Policy sections">
              <ol className="toc-list" role="list">
                <li><a href="#dispatch">1. Order Processing &amp; Dispatch</a></li>
                <li><a href="#charges">2. Shipping Charges</a></li>
                <li><a href="#delivery-times">3. Delivery Times</a></li>
                <li><a href="#tracking">4. Tracking Your Order</a></li>
                <li><a href="#address">5. Delivery Address</a></li>
                <li><a href="#customs">6. Customs &amp; Import Duties</a></li>
                <li><a href="#damaged">7. Lost or Damaged Parcels</a></li>
                <li><a href="#readings">8. Numerology Readings</a></li>
                <li><a href="#contact-shipping">9. Contact</a></li>
              </ol>
            </nav>
          </aside>

          <article className="legal-content" aria-labelledby="shipping-heading">
            <header className="legal-header">
              <h1 id="shipping-heading" className="legal-title">Shipping &amp; Delivery Policy</h1>
              <p className="legal-meta">Applies to all orders placed on arisenumero.co.in.</p>
            </header>

            <section id="dispatch"><h2>1. Order Processing &amp; Dispatch</h2>
              <p>We ship worldwide from India. Orders are packed and dispatched within <strong>{DISPATCH_TIME}</strong> of confirmed payment.</p>
              <ul>
                {(pay.upi || pay.paypal) && (
                  <li><strong>{[pay.upi && "UPI, cards, netbanking, wallets", pay.paypal && "PayPal"].filter(Boolean).join(" and ")}:</strong> your order is confirmed as soon as the payment goes through.</li>
                )}
                {pay.bankTransfer && <li><strong>Bank transfer:</strong> your order is dispatched once we have received your payment.</li>}
                {pay.cod && <li><strong>Cash on Delivery:</strong> your order is dispatched after it is placed, and you pay the courier on delivery.</li>}
              </ul>
            </section>

            <section id="charges"><h2>2. Shipping Charges</h2>
              <p>Shipping charges are the same for every destination and are shown at checkout before you pay.</p>
              <table className="legal-table" aria-label="Shipping charges">
                <thead><tr><th>Option</th><th>Charge</th><th>Estimated delivery</th></tr></thead>
                <tbody>
                  <tr>
                    <td>Standard Shipping</td>
                    <td>{money(config.standardShippingUsd)} <br /><strong>Free</strong> on orders of {money(config.freeShippingThresholdUsd)} or more</td>
                    <td>See <a href="#delivery-times">delivery times</a> below</td>
                  </tr>
                  <tr>
                    <td>Express Shipping</td>
                    <td>{money(config.expressShippingUsd)}</td>
                    <td>{EXPRESS_TIME}</td>
                  </tr>
                </tbody>
              </table>
              <p className="info-note">
                The free-shipping amount is checked after any coupon discount and applies to Standard Shipping. Amounts are shown in the currency you choose at the top of the page.
              </p>
            </section>

            <section id="delivery-times"><h2>3. Estimated Delivery Times (Standard Shipping)</h2>
              <p>Delivery times are counted from dispatch and are estimates given in good faith, not guarantees. Courier delays, weather, customs checks and holidays can add time.</p>
              <table className="legal-table" aria-label="Estimated delivery times by region">
                <thead><tr><th>Destination</th><th>Estimated delivery</th></tr></thead>
                <tbody>
                  {SHIPPING_REGIONS.map((r) => (
                    <tr key={r.id}><td>{r.name}</td><td>{r.time}</td></tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section id="tracking"><h2>4. Tracking Your Order</h2>
              <p>We email you when your order ships, including the tracking number when the courier provides one. You can also check your order at any time on the <Link href="/track-order">Track Order</Link> page using your order number (it&apos;s in your confirmation email) and the email address you ordered with.</p>
            </section>

            <section id="address"><h2>5. Delivery Address</h2>
              <p>Please check your shipping address and phone number carefully at checkout. If something needs correcting, email us at <a href={`mailto:${email}`}>{email}</a> as soon as possible; we can change the address only before your order is dispatched.</p>
            </section>

            <section id="customs"><h2>6. Customs &amp; Import Duties</h2>
              <div className="policy-highlight" role="note">
                <p><strong>International buyers please note:</strong> your order may be subject to import duties, customs taxes or processing fees charged by your country&apos;s customs authority. These charges are <strong>the buyer&apos;s responsibility</strong> and are not included in our prices or shipping charges.</p>
              </div>
              <p>We mark all parcels with accurate customs values as required by law.</p>
            </section>

            <section id="damaged"><h2>7. Lost or Damaged Parcels</h2>
              <p>If your order arrives damaged, please photograph the damage straight away and email us at <a href={`mailto:${email}`}>{email}</a> within 48 hours of delivery. We will arrange a replacement or a full refund.</p>
              <p>If your parcel hasn&apos;t arrived well after the estimated delivery time, contact us with your order number and we&apos;ll follow it up with the courier.</p>
              <p>For returns and refunds, see our <Link href="/returns">Returns Policy</Link>.</p>
            </section>

            <section id="readings"><h2>8. Numerology Readings</h2>
              <p>Personalised numerology readings are not shipped. Your written report is delivered by email as a PDF, usually within 3–7 business days of booking. See <Link href="/numerology">Numerology</Link> for details.</p>
            </section>

            <section id="contact-shipping"><h2>9. Contact</h2>
              <address>
                <strong>Arise Numero — Shipping &amp; Delivery</strong><br />
                Email: <a href={`mailto:${email}`}>{email}</a><br />
                Or use our <Link href="/contact">contact form</Link>.
              </address>
            </section>
          </article>
        </div>
      </main>
      <Footer />
    </>
  );
}
