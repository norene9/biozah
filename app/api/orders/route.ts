import { NextResponse } from "next/server";
import { getProducts } from "@/lib/store";
import { createFirestoreOrder } from "@/lib/firestore";
import { sendOrderConfirmation } from "@/lib/email/resend";
import type { OrderInput } from "@/types/store";
import { getCurrentAdmin } from "@/lib/firebase/server";
import { getDeliveryZoneByWilayaCode, getDeliveryZones } from "@/lib/firebase/delivery";
import { getCheckpointById } from "@/lib/firebase/checkpoints";
import {
  updateFirestoreOrder,
  updateFirestoreOrderStatus,
  deleteFirestoreOrder,
} from "@/lib/firestore";

const deliveryMethods = new Set(["home", "pickup", "checkpoint"]);
const paymentMethods = new Set(["cash", "transfer"]);

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as OrderInput;
    const isCheckpoint = body.delivery_method === "checkpoint";
    if (
      !body.customer_name?.trim() ||
      !body.email?.includes("@") ||
      !body.phone?.trim() ||
      // A checkpoint is a pickup place, so no home address is needed for it.
      (!isCheckpoint && (!body.wilaya?.trim() || !body.commune?.trim() || !body.address?.trim())) ||
      !Array.isArray(body.items) ||
      !body.items.length
    ) {
      return NextResponse.json({ error: "Please complete all required fields." }, { status: 400 });
    }
    if (!deliveryMethods.has(body.delivery_method) || !paymentMethods.has(body.payment_method))
      return NextResponse.json(
        { error: "Please choose a valid delivery and payment method." },
        { status: 400 },
      );

    // Delivery cost is always computed here from the admin's settings, never trusted from the client.
    let delivery_cost = 0;
    let checkpointFields: { checkpoint_id: string; checkpoint_name: string; checkpoint_gps: string } | null =
      null;
    let wilayaCode = "";
    if (isCheckpoint) {
      const checkpoint = await getCheckpointById(String(body.checkpoint_id ?? ""));
      if (!checkpoint || !checkpoint.active)
        return NextResponse.json({ error: "Please choose an available checkpoint." }, { status: 400 });
      delivery_cost = checkpoint.price;
      checkpointFields = {
        checkpoint_id: checkpoint.id,
        checkpoint_name: checkpoint.name,
        checkpoint_gps: checkpoint.gpsUrl,
      };
    } else {
      const zone = body.wilaya_code
        ? await getDeliveryZoneByWilayaCode(String(body.wilaya_code))
        : (await getDeliveryZones()).find(
            (candidate) => candidate.wilayaName.toLowerCase() === body.wilaya.trim().toLowerCase(),
          );
      if (!zone || !zone.active)
        return NextResponse.json(
          { error: "Delivery is not available for this wilaya." },
          { status: 400 },
        );
      wilayaCode = zone.wilayaCode;
      delivery_cost = body.delivery_method === "home" ? zone.homeDeliveryPrice : zone.deskDeliveryPrice;
    }

    const products = await getProducts();
    let totalDiscount = 0;

    const lines = body.items.map((item) => {
      const product = products.find(
        (candidate) => candidate.id === item.product_id && candidate.active,
      );
      if (
        !product ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > product.stock
      )
        throw new Error("One of the selected products is no longer available.");

      // Calculate discounted price per unit
      const discountPercent = product.discount_percent && product.discount_percent > 0 ? product.discount_percent : 0;
      const unitDiscount = product.price * (discountPercent / 100);
      const effectiveUnitPrice = product.price - unitDiscount;

      // Track aggregate discount savings
      totalDiscount += unitDiscount * item.quantity;

      return {
        product_id: product.id,
        product_name: product.name,
        quantity: item.quantity,
        original_price: product.price,
        unit_price: effectiveUnitPrice, // Discounted unit price locked at purchase time
        subtotal: effectiveUnitPrice * item.quantity,
      };
    });

    const discountedSubtotal = lines.reduce((sum, line) => sum + line.subtotal, 0);
    const order_id = `BZ-${Date.now().toString(36).toUpperCase()}`;

    const order = {
      order_id,
      created_at: new Date().toISOString(),
      customer_name: body.customer_name.trim(),
      email: body.email.trim(),
      phone: body.phone.trim(),
      wilaya: isCheckpoint ? "" : body.wilaya.trim(),
      ...(wilayaCode && { wilaya_code: wilayaCode }),
      commune: isCheckpoint ? "" : body.commune.trim(),
      address: isCheckpoint ? (body.address?.trim() ?? "") : body.address.trim(),
      delivery_method: body.delivery_method,
      ...checkpointFields,
      payment_method: body.payment_method,
      subtotal: discountedSubtotal, // Stored discounted subtotal matching line items
      discount_amount: totalDiscount,
      delivery_cost,
      total: discountedSubtotal + delivery_cost,
      status: "Pending",
    };

    await createFirestoreOrder({ ...order, items: lines.map((line) => ({ order_id, ...line })) });
    const email = await sendOrderConfirmation({ ...order, lines });

    return NextResponse.json({ order_id, total: order.total, email_sent: email.sent });
  } catch (error) {
    const message =
      error instanceof Error && error.message.includes("no longer available")
        ? error.message
        : "Unable to place your order right now.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

// Handles two distinct updates from the order modal: a status-only change ("Save Status"),
// or a full info edit ("Update Order Info"). Distinguished by which fields the body carries.
export async function PATCH(request: Request) {
  if (!(await getCurrentAdmin()))
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const body = (await request.json()) as {
    orderId?: string;
    status?: string;
    customer_name?: string;
    email?: string;
    phone?: string;
    wilaya?: string;
    commune?: string;
    address?: string;
    delivery_method?: string;
    payment_method?: string;
  };
  if (!body.orderId) return NextResponse.json({ error: "Order is required." }, { status: 400 });

  const isStatusOnly = body.status !== undefined && Object.keys(body).length === 2; // { orderId, status }
  try {
    if (isStatusOnly) {
      await updateFirestoreOrderStatus(body.orderId, body.status!.trim());
    } else {
      const { orderId, ...rest } = body;
      await updateFirestoreOrder(orderId, {
        customer_name: rest.customer_name?.trim(),
        email: rest.email?.trim(),
        phone: rest.phone?.trim(),
        wilaya: rest.wilaya?.trim(),
        commune: rest.commune?.trim(),
        address: rest.address?.trim(),
        delivery_method: rest.delivery_method?.trim(),
        payment_method: rest.payment_method?.trim(),
      });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Unable to update order." }, { status: 502 });
  }
}

export async function DELETE(request: Request) {
  if (!(await getCurrentAdmin()))
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const { orderId } = (await request.json()) as { orderId?: string };
  if (!orderId) return NextResponse.json({ error: "Order is required." }, { status: 400 });
  try {
    await deleteFirestoreOrder(orderId);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Unable to delete order." }, { status: 502 });
  }
}