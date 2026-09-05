import nodemailer, { Transporter } from "nodemailer";
import prisma from "../db/client";

// In-memory cache for transporters by sender key
const transporters: Map<string, Transporter> = new Map();
let sharedEtherealAccount: nodemailer.TestAccount | null = null;

// Pre-warm Ethereal account — call this on server startup
export async function warmEtherealAccount(): Promise<void> {
  try {
    if (!sharedEtherealAccount) {
      console.log("[SMTP] Pre-warming Ethereal test account...");
      sharedEtherealAccount = await nodemailer.createTestAccount();
      console.log(`[SMTP] Ethereal ready: ${sharedEtherealAccount.user}`);
    }
  } catch (err: any) {
    console.warn("[SMTP] Could not pre-warm Ethereal account:", err.message);
  }
}

async function getOrCreateEtherealAccount(): Promise<nodemailer.TestAccount> {
  if (!sharedEtherealAccount) {
    console.log("[SMTP] Provisioning Ethereal test account...");
    sharedEtherealAccount = await nodemailer.createTestAccount();
    console.log(`[SMTP] Provisioned Ethereal account: ${sharedEtherealAccount.user}`);
  }
  return sharedEtherealAccount;
}

export async function getTransporterForSender(senderEmail: string): Promise<{ transporter: Transporter; senderFrom: string }> {
  // Check if we have a sender in DB
  const senderRecord = await prisma.sender.findUnique({
    where: { email: senderEmail },
  });

  // Check if sender has real stored Ethereal credentials from a previous run
  const hasStoredEthereal =
    senderRecord?.user &&
    senderRecord?.pass &&
    senderRecord.user.includes("@ethereal.email");

  if (hasStoredEthereal && senderRecord) {
    // Reuse stored Ethereal credentials — no network call needed
    let transporter = transporters.get("ethereal_active");
    if (!transporter) {
      transporter = nodemailer.createTransport({
        host: "smtp.ethereal.email",
        port: 587,
        secure: false,
        auth: {
          user: senderRecord.user!,
          pass: senderRecord.pass!,
        },
      });
      transporters.set("ethereal_active", transporter);
      // Also restore in-memory account object
      sharedEtherealAccount = {
        user: senderRecord.user!,
        pass: senderRecord.pass!,
        smtp: { host: "smtp.ethereal.email", port: 587, secure: false },
        imap: { host: "imap.ethereal.email", port: 993, secure: true },
        pop3: { host: "pop3.ethereal.email", port: 995, secure: true },
        web: "https://ethereal.email",
      };
    }
    const senderName = senderRecord.name || senderEmail.split("@")[0].replace(".", " ");
    const senderFrom = `"${senderName}" <${senderEmail}>`;
    return { transporter, senderFrom };
  }

  // Check if sender has non-dummy real custom credentials
  const hasValidCustomAuth =
    senderRecord &&
    senderRecord.user &&
    senderRecord.pass &&
    !senderRecord.user.includes("ethereal") &&
    !senderRecord.pass.includes("ethereal_pass");

  if (hasValidCustomAuth && senderRecord) {
    let transporter = transporters.get(senderEmail);
    if (!transporter) {
      transporter = nodemailer.createTransport({
        host: senderRecord.host,
        port: senderRecord.port,
        secure: senderRecord.secure,
        auth: {
          user: senderRecord.user,
          pass: senderRecord.pass,
        },
      });
      transporters.set(senderEmail, transporter);
    }
    const senderFrom = senderRecord.name ? `"${senderRecord.name}" <${senderRecord.email}>` : senderRecord.email;
    return { transporter, senderFrom };
  }

  // Otherwise, use (pre-warmed) Ethereal test account
  let etherealTransporter = transporters.get("ethereal_active");
  if (!etherealTransporter) {
    const etherealAccount = await getOrCreateEtherealAccount();
    etherealTransporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: {
        user: etherealAccount.user,
        pass: etherealAccount.pass,
      },
    });
    transporters.set("ethereal_active", etherealTransporter);

    // Store credentials in DB so next request doesn't need to create again
    if (senderRecord) {
      await prisma.sender.update({
        where: { id: senderRecord.id },
        data: {
          user: etherealAccount.user,
          pass: etherealAccount.pass,
        },
      }).catch(() => {});
    }
  }

  const senderName = senderRecord?.name || senderEmail.split("@")[0].replace(".", " ");
  const senderFrom = `"${senderName}" <${senderEmail}>`;

  return {
    transporter: etherealTransporter,
    senderFrom,
  };
}

export async function sendEmailViaSmtp(options: {
  senderEmail: string;
  senderName?: string | null;
  recipientEmail: string;
  recipientName?: string | null;
  subject: string;
  body: string;
}) {
  const { senderEmail, recipientEmail, subject, body } = options;
  const { transporter, senderFrom } = await getTransporterForSender(senderEmail);

  const info = await transporter.sendMail({
    from: senderFrom,
    to: recipientEmail,
    subject: subject,
    text: body.replace(/<[^>]*>?/gm, ""), // plain text fallback
    html: body,
  });

  let previewUrl = nodemailer.getTestMessageUrl(info);
  if (!previewUrl && info.messageId) {
    const cleanId = info.messageId.replace(/^<|>$/g, "");
    previewUrl = `https://ethereal.email/message/${cleanId}`;
  }

  console.log(`[SMTP] Email sent to ${recipientEmail}! Message ID: ${info.messageId}`);
  if (previewUrl) {
    console.log(`[SMTP] Ethereal Preview URL: ${previewUrl}`);
  }

  return {
    messageId: info.messageId,
    previewUrl: previewUrl ? String(previewUrl) : null,
  };
}
