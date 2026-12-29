import { sendEmail, type SendEmailResult } from "./email";
import { getSiteConfig } from "./site-config";

// Emails to customers about their order or booking (confirmations, status
// updates). A hidden copy (BCC) goes to the shop when that is switched on in
// Admin → Settings (empty address = the Support Email), and replies go to the
// Support Email.
export async function sendCustomerEmail(opts: { to: string; subject: string; html: string }): Promise<SendEmailResult> {
  const config = await getSiteConfig();
  const copyTo = config.bccCustomerEmails ? (config.bccEmail || config.supportEmail || "").trim() : "";
  const bcc = copyTo && copyTo.toLowerCase() !== opts.to.trim().toLowerCase() ? copyTo : undefined;
  return sendEmail({ ...opts, bcc, replyTo: config.supportEmail || undefined });
}
