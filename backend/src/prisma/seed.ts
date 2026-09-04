import prisma from "../db/client";
import { initElasticsearchIndex } from "../config/elastic";
import { indexEmailDocument } from "../services/elastic.service";

async function main() {
  console.log("[Seed] Initializing database seed...");

  await initElasticsearchIndex();

  // 1. Create default User
  const user = await prisma.user.upsert({
    where: { email: "oliver.brown@domain.io" },
    update: {
      name: "Oliver Brown",
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&h=120&fit=crop&crop=faces",
    },
    create: {
      name: "Oliver Brown",
      email: "oliver.brown@domain.io",
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&h=120&fit=crop&crop=faces",
    },
  });

  console.log(`[Seed] User seeded: ${user.name} (${user.email})`);

  // 2. Create Senders
  const sendersData = [
    {
      name: "Oliver Brown",
      email: "oliver.brown@domain.io",
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      user: "oliver_ethereal",
      pass: "ethereal_pass",
      isDefault: true,
    },
    {
      name: "Amanda Clark",
      email: "sender@example.com",
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      user: "amanda_ethereal",
      pass: "ethereal_pass",
      isDefault: false,
    },
    {
      name: "ReachInbox Support",
      email: "support@reachinbox.ai",
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      user: "support_ethereal",
      pass: "ethereal_pass",
      isDefault: false,
    },
  ];

  for (const s of sendersData) {
    await prisma.sender.upsert({
      where: { email: s.email },
      update: s,
      create: s,
    });
  }
  console.log("[Seed] Senders seeded.");

  // 3. Clear existing seeded test emails for clean reload
  await prisma.emailJob.deleteMany({
    where: { userId: user.id },
  });

  // 4. Create Sent Emails matching Figma
  const sentEmails = [
    {
      userId: user.id,
      senderEmail: "oliver.brown@domain.io",
      senderName: "Oliver Brown",
      recipientEmail: "sarah.wilson@client.org",
      recipientName: "Sarah Wilson",
      subject: "Re: Project Update",
      body: "<p>Thanks for the update, Sarah. Looks good! We are on track for this sprint deliverables.</p>",
      status: "SENT",
      scheduledFor: new Date(Date.now() - 3600 * 24 * 1000),
      sentAt: new Date(Date.now() - 3600 * 24 * 1000 + 5000),
      delayBetweenSeconds: 2,
      hourlyLimit: 100,
      etherealPreviewUrl: "https://ethereal.email/messages",
    },
    {
      userId: user.id,
      senderEmail: "oliver.brown@domain.io",
      senderName: "Oliver Brown",
      recipientEmail: "support@domain.io",
      recipientName: "Support",
      subject: "Issue with login",
      body: "<p>I am having trouble logging in to the dashboard. Could you please look into my account provisioning?</p>",
      status: "SENT",
      scheduledFor: new Date(Date.now() - 3600 * 48 * 1000),
      sentAt: new Date(Date.now() - 3600 * 48 * 1000 + 4000),
      delayBetweenSeconds: 2,
      hourlyLimit: 100,
      etherealPreviewUrl: "https://ethereal.email/messages",
    },
    {
      userId: user.id,
      senderEmail: "sender@example.com",
      senderName: "Amanda Clark",
      recipientEmail: "oliver.brown@domain.io",
      recipientName: "Oliver Brown",
      subject: "Oliver, hello there! | MJWYT44 BM#52W01",
      body: `<p>Hey Oliver,</p>
<p>You've just RECEIVED something</p>
<div style="background: #fef9c3; border-left: 4px solid #eab308; padding: 14px 18px; margin: 18px 0; border-radius: 6px;">
  <strong style="color: #854d0e; font-size: 14px;">? Extremely Exclusive—Only 4 Spots Worldwide Per Year | $25,000 investment ?</strong><br/>
  <span style="color: #713f12; font-size: 13px;">To explore securing your private transformation, simply reply right now with <strong>"FLY OUT FIX"</strong>.</span>
</div>
<p>Your coach for world-class performance,</p>
<p><strong>Grant</strong></p>
<p><em>P.S. Always remember that you can develop world class technique! ??</em></p>`,
      status: "SENT",
      scheduledFor: new Date("2026-11-03T10:23:00Z"),
      sentAt: new Date("2026-11-03T10:23:15Z"),
      delayBetweenSeconds: 2,
      hourlyLimit: 100,
      etherealPreviewUrl: "https://ethereal.email/messages",
      starred: true,
    },
  ];

  for (const emailData of sentEmails) {
    const job = await prisma.emailJob.create({ data: emailData });
    await indexEmailDocument(job);
  }

  // 5. Create Scheduled Emails matching Figma
  const tomorrowMorning = new Date();
  tomorrowMorning.setDate(tomorrowMorning.getDate() + 1);
  tomorrowMorning.setHours(9, 15, 12, 0);

  const tomorrowEvening = new Date();
  tomorrowEvening.setDate(tomorrowEvening.getDate() + 1);
  tomorrowEvening.setHours(20, 15, 12, 0);

  const scheduledEmails = [
    {
      userId: user.id,
      senderEmail: "oliver.brown@domain.io",
      senderName: "Oliver Brown",
      recipientEmail: "john.smith@acme.corp",
      recipientName: "John Smith",
      subject: "Meeting follow-up - Scheduled",
      body: "<p>Hi John, just wanted to follow up on our meeting yesterday regarding the Q3 product roadmap. Looking forward to hearing your team's thoughts.</p>",
      status: "SCHEDULED",
      scheduledFor: tomorrowMorning,
      delayBetweenSeconds: 2,
      hourlyLimit: 50,
    },
    {
      userId: user.id,
      senderEmail: "oliver.brown@domain.io",
      senderName: "Oliver Brown",
      recipientEmail: "olive@ventures.co",
      recipientName: "Olive",
      subject: "Ramit, great to meet you - you'll love it",
      body: "<p>Hi Olive, just wanted to follow up on our meeting... Excited about collaborating together!</p>",
      status: "SCHEDULED",
      scheduledFor: tomorrowEvening,
      delayBetweenSeconds: 2,
      hourlyLimit: 50,
    },
  ];

  for (const emailData of scheduledEmails) {
    const job = await prisma.emailJob.create({ data: emailData });
    await indexEmailDocument(job);
  }

  console.log("[Seed] Database successfully seeded and indexed in Elasticsearch!");
}

main()
  .catch((e) => {
    console.error("[Seed] Error during seeding:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
