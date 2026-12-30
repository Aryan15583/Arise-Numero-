import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { BookingClient } from "@/components/BookingClient";
import { pageMetadata } from "@/lib/seo";
import { Icon } from "@/components/Icon";
import { getReadingPlans } from "@/lib/reading-plans";
import { getSiteConfig } from "@/lib/site-config";
import { bookingPaymentRequired } from "@/lib/booking-payment";

export const metadata = pageMetadata({
  title: "Book a Numerology Reading",
  description:
    "Book a personalised numerology reading with Arise Numero. Choose your package, select a time that works for you worldwide, and receive a comprehensive report.",
  path: "/booking",
});

export default async function BookingPage({ searchParams }: { searchParams: Promise<{ package?: string | string[] }> }) {
  const { package: pkg } = await searchParams;
  const plans = await getReadingPlans();
  const config = await getSiteConfig();
  // With Razorpay on, Confirm Booking opens Razorpay for the plan's price in ₹.
  const payment = { required: bookingPaymentRequired(config), inrRate: config.exchangeRates.INR };
  return (
    <>
      <Header />
      <main id="main-content">
        <nav className="breadcrumb container" aria-label="Breadcrumb">
          <ol role="list">
            <li><Link href="/">Home</Link></li>
            <li><Link href="/numerology">Numerology</Link></li>
            <li aria-current="page">Book a Reading</li>
          </ol>
        </nav>

        <div className="page-header container">
          <h1 className="page-title">Book a Personalised Reading</h1>
          <p className="page-subtitle">A comprehensive, handcrafted numerology report tailored to you.</p>
          <div className="entertainment-disclaimer" role="note">
            <Icon name="alert" size={18} />
            <p><strong>For entertainment &amp; self-insight purposes only.</strong> Numerology readings do not constitute legal, financial, medical, or professional psychological advice.</p>
          </div>
        </div>

        <BookingClient plans={plans} payment={payment} initialPackage={typeof pkg === "string" ? pkg : undefined} />
      </main>
      <Footer />
    </>
  );
}
