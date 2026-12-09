// Razorpay Standard Checkout — loads checkout.js on demand and resolves with the
// signed payment response, which the backend verifies before recording anything.
import type { CheckoutResponse } from "@/types";

export interface RazorpaySuccess {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
}

interface RazorpayInstance {
    open: () => void;
    on: (event: string, cb: (res: { error?: { description?: string } }) => void) => void;
}

declare global {
    interface Window {
        Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
    }
}

function loadScript(): Promise<void> {
    if (window.Razorpay) return Promise.resolve();
    return new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://checkout.razorpay.com/v1/checkout.js";
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("Could not load Razorpay checkout — check your connection"));
        document.body.appendChild(script);
    });
}

export async function openRazorpayCheckout(checkout: CheckoutResponse): Promise<RazorpaySuccess> {
    await loadScript();
    return new Promise((resolve, reject) => {
        const rzp = new window.Razorpay!({
            key: checkout.key_id,
            amount: checkout.amount,
            currency: checkout.currency,
            name: "Harvest Pool",
            description: `Bulk order ${checkout.order_code}`,
            order_id: checkout.razorpay_order_id,
            prefill: { name: checkout.buyer_name, email: checkout.buyer_email, contact: checkout.buyer_phone },
            theme: { color: "#C94F32" },
            handler: (res: RazorpaySuccess) => resolve(res),
            modal: { ondismiss: () => reject(new Error("Payment cancelled")) },
        });
        rzp.on("payment.failed", (res) => reject(new Error(res.error?.description || "Payment failed")));
        rzp.open();
    });
}
