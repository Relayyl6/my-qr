import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const adminEmail = (process.env.ADMIN_EMAIL || "oseghaleleonard39@gmail.com").toLowerCase();
    const isAdmin = user.email.toLowerCase() === adminEmail;

    const { id } = await params;
    const item = await prisma.microSaasItem.findUnique({
      where: { id },
    });

    if (!item) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    if (item.userId !== user.id && !isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.microSaasItem.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: "Item deleted successfully" });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const adminEmail = (process.env.ADMIN_EMAIL || "oseghaleleonard39@gmail.com").toLowerCase();
    const isAdmin = user.email.toLowerCase() === adminEmail;

    const { id } = await params;
    const item = await prisma.microSaasItem.findUnique({
      where: { id },
    });

    if (!item) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    if (item.userId !== user.id && !isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const existingSpec =
      item.spec && typeof item.spec === "object" ? (item.spec as Record<string, any>) : {};

    let nextSpec: any = undefined;
    if (body.spec !== undefined) {
      const incoming = body.spec && typeof body.spec === "object" ? { ...body.spec } : {};
      nextSpec = {
        ...existingSpec,
        ...incoming,
        // Always keep live telemetry scanEvents & leads intact when updating settings
        scanEvents: Array.isArray(existingSpec.scanEvents)
          ? existingSpec.scanEvents
          : Array.isArray(incoming.scanEvents)
          ? incoming.scanEvents
          : [],
        leads: Array.isArray(existingSpec.leads)
          ? existingSpec.leads
          : Array.isArray(incoming.leads)
          ? incoming.leads
          : [],
        orders: Array.isArray(existingSpec.orders)
          ? existingSpec.orders
          : Array.isArray(incoming.orders)
          ? incoming.orders
          : [],
      };
    } else if (body.scansCount === 0) {
      nextSpec = { ...existingSpec, scanEvents: [] };
    }

    const updated = await prisma.microSaasItem.update({
      where: { id },
      data: {
        active: body.active !== undefined ? Boolean(body.active) : undefined,
        title: body.title ? String(body.title).trim() : undefined,
        spec: nextSpec,
        scansCount: typeof body.scansCount === 'number' ? Math.max(0, Math.floor(body.scansCount)) : undefined,
      },
    });

    if (item.type === "vcard") revalidatePath(`/c/${item.slug}`);
    else if (item.type === "menu") revalidatePath(`/m/${item.slug}`);
    else if (item.type === "wifi") revalidatePath(`/w/${item.slug}`);
    revalidatePath("/");
    revalidatePath("/dashboard");

    return NextResponse.json(
      { success: true, item: updated },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
