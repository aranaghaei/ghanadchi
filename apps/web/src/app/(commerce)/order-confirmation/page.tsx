import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderConfirmationClient } from "./_components/OrderConfirmationClient";

export const metadata: Metadata = { title: "نتیجه ثبت سفارش" };

export default function OrderConfirmationPage() {
  return (
    <Suspense fallback={null}>
      <OrderConfirmationClient />
    </Suspense>
  );
}
