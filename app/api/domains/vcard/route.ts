// app/api/domains/vcard/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateVCard, VCardContact } from "@/lib/vcard";

export const dynamic = "force-dynamic";

/**
 * Workstream L: Strict DB-backed vCard download for Brand Hubs.
 * Rejects arbitrary query-param spoofing — always reads verified DomainOrder from DB.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const orderId = searchParams.get("orderId")?.trim();
  const domain = searchParams.get("domain")?.trim().toLowerCase();

  const order = orderId
    ? await prisma.domainOrder.findFirst({ where: { id: orderId, status: "ACTIVE" } })
    : domain
    ? await prisma.domainOrder.findFirst({ where: { domainName: domain, status: "ACTIVE" } })
    : null;

  if (!order) {
    return NextResponse.json(
      { error: "Verified brand contact card not found." },
      { status: 404 }
    );
  }

  const bio = (order.bioConfig as Record<string, string | undefined>) || {};
  const contact: VCardContact = {
    name: bio.title || order.domainName,
    company: order.domainName,
    title: bio.role || "Founder",
    email: `${order.desiredAlias}@${order.domainName}`,
    phone: bio.phone || undefined,
    website: `https://${order.domainName}`,
    note: bio.bio || `Official brand card for ${order.domainName}.`,
  };

  const vcfContent = generateVCard(contact);
  const safeFilename = `${order.domainName.replace(/[^a-zA-Z0-9.-]/g, "_")}.vcf`;

  return new NextResponse(vcfContent, {
    status: 200,
    headers: {
      "Content-Type": "text/vcard; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeFilename}"`,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
