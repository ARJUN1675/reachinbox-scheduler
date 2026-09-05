import nodemailer, { Transporter } from "nodemailer";
import prisma from "../db/client";

// In-memory cache for transporters by sender key
const transporters: Map<string, Transporter> = new Map();
let sharedEtherealAccount: nodemailer.TestAccount | null = null;

async function getOrCreateEtherealAccount(): Promise<nodemailer.TestAccount> {
  if (!sharedEtherealAccount) {
    console.log("[SMTP] Provisioning real Ethereal test account from Ethereal servers...");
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

  // Check if sender has custom, non-dummy credentials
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

  // Otherwise, use real Ethereal test account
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

    // Update the sender in DB with the real credentials so it's stored
    if (senderRecord) {
      await prisma.sender.update({
        where: { id: senderRecord.id },
        data: {
          user: etherealAccount.user,
          pass: etherealAccount.pass,
        },
      });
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
