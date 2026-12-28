import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAppUrl } from "@/lib/config";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const item = await prisma.microSaasItem.findUnique({
      where: { type_slug: { type: "vcard", slug } },
    });

    if (!item || !item.active) {
      return NextResponse.json({ error: "vCard not found" }, { status: 404 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const email = (body.email || "").toString().trim().toLowerCase();
    const firstName = (body.name || "").toString().trim().slice(0, 50);
    const phone = (body.phone || "").toString().trim().slice(0, 30);

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 });
    }

    // Find user's primary mailing list or create one
    let list = await prisma.customerMailList.findFirst({
      where: { userId: item.userId },
    });

    if (!list) {
      list = await prisma.customerMailList.create({
        data: {
          userId: item.userId,
          name: `${item.title}'s Contacts`,
          description: "Leads captured via digital business card exchange",
        },
      });
    }

    // Save contact into customer mail contact list
    await prisma.customerMailContact.upsert({
      where: {
        listId_email: {
          listId: list.id,
          email,
        },
      },
      create: {
        userId: item.userId,
        listId: list.id,
        email,
        firstName: firstName || null,
        source: `vcard_exchange:${slug}`,
        status: "active",
      },
      update: {
        firstName: firstName || undefined,
        status: "active",
      },
    });

    // Atomically update only spec.leads so concurrent card settings edits are preserved
    const freshForLeads = await prisma.microSaasItem.findUnique({
      where: { id: item.id },
      select: { spec: true },
    });
    const spec = ((freshForLeads?.spec ?? item.spec) as any) || {};
    const existingLeads = Array.isArray(spec.leads) ? spec.leads : [];
    const newLead = {
      name: firstName || "Anonymous",
      email,
      phone: phone || "",
      exchangedAt: new Date().toISOString(),
    };
    const updatedLeads = [newLead, ...existingLeads.filter((l: any) => l.email !== email)].slice(0, 300);

    await prisma.$executeRaw`
      UPDATE "MicroSaasItem"
      SET "spec" = jsonb_set(COALESCE("spec"::jsonb, '{}'::jsonb), '{leads}', ${JSON.stringify(updatedLeads)}::jsonb, true),
          "updatedAt" = NOW()
      WHERE "id" = ${item.id}
    `.catch(() => {});

    // Send instant connection emails to both parties (authority from incoming request & sanitized APP_URL)
    const siteUrl = getAppUrl(req);
    const vcardUrl = `${siteUrl}/c/${slug}`;
    const vcfDownloadUrl = `${siteUrl}/api/vcard/${slug}/download`;
    const cardOwnerName = spec.fullName || item.title || "DynamicQR User";

    const cardOwnerUser = await prisma.user.findUnique({
      where: { id: item.userId },
      select: { email: true },
    });

    try {
      const { sendEmail, renderEmailLayout, escapeEmailHtml } = await import("@/lib/email/send");

      // 1. Notify vCard Owner of the new lead
      if (cardOwnerUser?.email) {
        await sendEmail({
          to: cardOwnerUser.email,
          subject: `New Connection: ${firstName || email} shared contact details via "${item.title}"`,
          html: renderEmailLayout({
            brandName: item.title,
            eyebrow: "New Lead",
            title: "Someone exchanged details with you",
            preheader: `${firstName || email} connected via your digital vCard`,
            bodyHtml: `
              <p style="margin:0 0 18px;color:#374151;">
                A visitor connected through your digital business card <strong>${escapeEmailHtml(item.title)}</strong>.
              </p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F7F8F5;border:1px solid #E4E6E0;border-radius:12px;">
                <tr>
                  <td style="padding:16px 18px;font-size:14px;line-height:1.7;color:#374151;">
                    <div><strong style="color:#11140F;">Name:</strong> ${escapeEmailHtml(firstName || "Not provided")}</div>
                    <div><strong style="color:#11140F;">Email:</strong> <a href="mailto:${escapeEmailHtml(email)}" style="color:#2F6B4F;font-weight:600;text-decoration:underline;">${escapeEmailHtml(email)}</a></div>
                    ${phone ? `<div><strong style="color:#11140F;">Phone:</strong> <a href="tel:${escapeEmailHtml(phone)}" style="color:#2F6B4F;font-weight:600;text-decoration:underline;">${escapeEmailHtml(phone)}</a></div>` : ""}
                  </td>
                </tr>
              </table>
            `,
            ctaLabel: "View Leads in Workspace",
            ctaUrl: `${siteUrl}/#workspace`,
            footerHtml: `Lead alert from ${escapeEmailHtml(item.title)} &middot; <a href="${siteUrl}/#workspace" style="color:#6B7280;text-decoration:underline;">Manage vCard</a>`,
          }),
        });
      }

      // 2. Send instant card & .vcf link to the visitor
      await sendEmail({
        to: email,
        subject: `${cardOwnerName}'s contact card`,
        html: renderEmailLayout({
          brandName: cardOwnerName,
          eyebrow: "Contact Card",
          title: `Nice connecting, ${firstName ? firstName : "here's my contact card"}`,
          preheader: `Save ${cardOwnerName}'s contact details directly to your phone`,
          bodyHtml: `
            <p style="margin:0 0 14px;color:#374151;">
              Thanks for connecting with <strong>${escapeEmailHtml(cardOwnerName)}</strong>. Tap below to save their contact file directly to your phone, or open their live digital profile anytime:
            </p>
            <p style="margin:0;font-size:13.5px;color:#6B7280;">
              Live card: <a href="${vcardUrl}" style="color:#2F6B4F;font-weight:600;text-decoration:underline;">${escapeEmailHtml(vcardUrl)}</a>
            </p>
          `,
          ctaLabel: `Save ${cardOwnerName} (.vcf)`,
          ctaUrl: vcfDownloadUrl,
          footerHtml: `Powered by <a href="${siteUrl}" style="color:#374151;text-decoration:underline;font-weight:600;">Dynamic QR</a>`,
        }),
      });
    } catch (mailErr) {
      console.warn("[vCard Exchange Mailer Warning]:", mailErr);
    }

    return NextResponse.json({
      success: true,
      message: "Contact exchanged successfully! Thank you for connecting.",
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to exchange contact" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { slug } = await params;
    const item = await prisma.microSaasItem.findUnique({
      where: { type_slug: { type: "vcard", slug } },
    });
    const adminEmail = (process.env.ADMIN_EMAIL || '__NO_ADMIN_CONFIGURED__').toLowerCase();
    const isAdmin = user.email.toLowerCase() === adminEmail;

    if (!item || (item.userId !== user.id && !isAdmin)) {
      return NextResponse.json({ error: "vCard not found or access denied" }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const clearAll = body.clearAll === true;
    const targetEmail = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const targetIndex = typeof body.index === "number" ? body.index : -1;

    const spec = (item.spec as any) || {};
    const existingLeads: any[] = Array.isArray(spec.leads) ? spec.leads : [];

    let updatedLeads: any[];
    if (clearAll) {
      updatedLeads = [];
    } else if (targetEmail) {
      updatedLeads = existingLeads.filter(
        (l: any, i: number) =>
          (typeof l?.email === "string" ? l.email.toLowerCase() : "") !== targetEmail &&
          i !== targetIndex
      );
    } else if (targetIndex >= 0 && targetIndex < existingLeads.length) {
      updatedLeads = existingLeads.filter((_: any, i: number) => i !== targetIndex);
    } else {
      return NextResponse.json({ error: "Missing lead identifier" }, { status: 400 });
    }

    await prisma.$executeRaw`
      UPDATE "MicroSaasItem"
      SET "spec" = jsonb_set(COALESCE("spec"::jsonb, '{}'::jsonb), '{leads}', ${JSON.stringify(updatedLeads)}::jsonb, true),
          "updatedAt" = NOW()
      WHERE "id" = ${item.id}
    `;

    // Remove mirrored CRM contacts tagged to this vCard exchange if present
    if (clearAll) {
      await prisma.customerMailContact
        .deleteMany({ where: { userId: item.userId, source: `vcard_exchange:${slug}` } })
        .catch(() => {});
    } else if (targetEmail) {
      await prisma.customerMailContact
        .deleteMany({
          where: { userId: item.userId, source: `vcard_exchange:${slug}`, email: targetEmail },
        })
        .catch(() => {});
    }

    return NextResponse.json({ ok: true, leads: updatedLeads });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to delete lead" }, { status: 500 });
  }
}
