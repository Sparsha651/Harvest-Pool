// Hand-written mirrors of the backend Pydantic models — nothing infers across the HTTP
// boundary. When a Pydantic model changes, change the matching interface here in the same edit.

export type Role = "farmer" | "buyer" | "admin";
export type OrderStatus = "open" | "shortage_window" | "completed" | "cancelled";
export type ContributionStatus = "pending" | "approved" | "rejected" | "accepted";

export interface User {
    id: string;
    name: string;
    email: string;
    phone: string;
    role: Role;
    location: string;
    language: string;
    email_verified: boolean;
    has_payout_details: boolean;
    created_at: string | null;
}

export interface PayoutDetails {
    account_holder_name: string;
    upi_id: string;
    bank_account_number: string;
    ifsc: string;
}

export interface SignupResponse {
    user: User;
    demo_otp: string;
}

export interface LoginResponse {
    user: User | null;
    needs_otp: boolean;
    demo_otp: string | null;
    message: string;
}

export interface Order {
    id: string;
    order_code: string;
    buyer_id: string;
    buyer_name: string;
    buyer_phone: string;
    crop: string;
    quantity_required_kg: number;
    price_per_kg: number;
    quality: string;
    delivery_location: string;
    delivery_address: string;
    deadline: string;
    notes: string;
    status: OrderStatus;
    submitted_kg: number;
    approved_kg: number;
    rejected_kg: number;
    accepted_kg: number;
    paid_kg: number;
    remaining_kg: number;
    deadline_notified: boolean;
    target_notified: boolean;
    shortage_window_end: string | null;
    buyer_payment_status: "unpaid" | "processing" | "paid";
    buyer_paid_amount: number;
    buyer_payment_id: string | null;
    created_at: string | null;
}

export interface PublicOrder {
    order_code: string;
    crop: string;
    quantity_required_kg: number;
    approved_kg: number;
    price_per_kg: number;
    quality: string;
    delivery_location: string;
    deadline: string;
    buyer_name: string;
    status: OrderStatus;
}

export interface AiAssessment {
    available: boolean;
    ok: boolean;
    crop_identified: string | null;
    matches_expected: boolean | null;
    quality_score: number | null;
    grade: string | null;
    moisture_pct: number | null;
    defects_pct: number | null;
    quality_indicators: string[];
    visible_issues: string[];
    summary: string;
    message: string;
    disclaimer: string;
}

export interface Contribution {
    id: string;
    order_id: string;
    order_code: string;
    buyer_id: string;
    buyer_name: string;
    farmer_id: string;
    farmer_name: string;
    farmer_phone: string;
    crop: string;
    quantity_kg: number;
    price_per_kg: number;
    quality_notes: string;
    status: ContributionStatus;
    payment_status: "unpaid" | "processing" | "paid";
    image_id: string | null;
    image_url: string | null;
    ai_assessment: AiAssessment | null;
    estimated_earnings: number;
    decided_at: string | null;
    created_at: string | null;
}

export interface NotificationItem {
    id: string;
    user_id: string;
    type: string;
    title: string;
    message: string;
    read: boolean;
    order_id: string | null;
    created_at: string | null;
}

export interface PaymentRecord {
    id: string;
    contribution_id: string;
    order_id: string;
    order_code: string;
    farmer_id: string;
    farmer_name: string;
    amount: number;
    status: string;
    method: string;
    reference: string;
    recorded_by: string;
    created_at: string | null;
}

export interface AdminStats {
    farmers: number;
    buyers: number;
    orders: {
        total: number;
        open: number;
        shortage_window: number;
        completed: number;
        cancelled: number;
        incomplete: number;
    };
    contributions: {
        total: number;
        pending: number;
        approved: number;
        rejected: number;
        accepted: number;
        paid: number;
    };
    payments: { count: number; total_amount: number };
}

export type UserRecord = User; // admin user lists reuse the public projection

export interface AdminContribution extends Contribution {
    farmer_email: string;
    farmer_payout: PayoutDetails | null;
    buyer_payment_status: "unpaid" | "paid";
}

export interface BuyerPayment {
    id: string;
    order_id: string;
    order_code: string;
    buyer_name: string;
    amount: number;
    razorpay_payment_id: string;
    created_at: string | null;
}

export interface PaymentConfig {
    enabled: boolean;
    key_id: string;
    payouts_enabled: boolean;
}

export interface CheckoutResponse {
    razorpay_order_id: string;
    amount: number;
    currency: string;
    key_id: string;
    order_code: string;
    buyer_name: string;
    buyer_email: string;
    buyer_phone: string;
}
