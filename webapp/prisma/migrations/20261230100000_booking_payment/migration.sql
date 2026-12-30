-- Online payment for reading bookings (Razorpay).
ALTER TABLE "bookings" ADD COLUMN "payment_status" TEXT NOT NULL DEFAULT 'unpaid';
ALTER TABLE "bookings" ADD COLUMN "payment_reference" TEXT;
ALTER TABLE "bookings" ADD COLUMN "payment_id" TEXT;
ALTER TABLE "bookings" ADD COLUMN "amount_paid_inr" DOUBLE PRECISION;
ALTER TABLE "bookings" ADD COLUMN "paid_at" TIMESTAMP(3);
CREATE INDEX "bookings_payment_reference_idx" ON "bookings"("payment_reference");
