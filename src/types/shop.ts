import type { ProductInput } from "@/lib/products/schema";

export type ProductCategory = ProductInput["category"];

/** A catalogue product as the API sends it: what the admin wrote, plus its id. */
export type Product = ProductInput & { id: string; currency: string };

export interface OrderItem {
  productId: string;
  title: string;
  price: number;
  quantity: number;
}

export type OrderStatus = "pending" | "paid" | "delivered" | "cancelled";

export interface Order {
  id: string;
  orderNumber: string;
  buyerEmail: string;
  buyerName: string;
  status: OrderStatus;
  items: OrderItem[];
  totalAmount: number;
  currency: string;
  paymentMethod: string;
  paymentRef?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CheckoutFormData {
  buyerName: string;
  buyerEmail: string;
  notes?: string;
}
