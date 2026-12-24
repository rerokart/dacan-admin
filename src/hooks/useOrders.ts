"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  orderService,
  type Order,
  type OrderFilters,
  type UpdateOrderStatusRequest,
} from "@/services/order.service";
import { downloadBillPdf } from "@/services/posBills.service";
import { useToast } from "@/components/ui/toast";

// Query keys
export const orderKeys = {
  all: ["orders"] as const,
  lists: () => [...orderKeys.all, "list"] as const,
  list: (filters?: OrderFilters) => [...orderKeys.lists(), filters] as const,
  details: () => [...orderKeys.all, "detail"] as const,
  detail: (id: string | number) => [...orderKeys.details(), id] as const,
};

// Get Orders
export const useOrders = (filters?: OrderFilters) => {
  return useQuery({
    queryKey: orderKeys.list(filters),
    queryFn: () => orderService.getOrders(filters),
  });
};

// Get Order by ID
export const useOrder = (id: string | number) => {
  return useQuery({
    queryKey: orderKeys.detail(id),
    queryFn: () => orderService.getOrderById(id),
    enabled: !!id,
  });
};

// Update Order Status
export const useUpdateOrderStatus = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string | number;
      data: UpdateOrderStatusRequest;
    }) => orderService.updateOrderStatus(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
      queryClient.invalidateQueries({
        queryKey: orderKeys.detail(variables.id),
      });
      toast.success("Order status updated successfully!");
    },
    onError: (error: Error) => {
      toast.error(error?.message || "Failed to update order status");
    },
  });
};

// Update Payment Status
export const useUpdatePaymentStatus = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: ({
      id,
      payment_status,
    }: {
      id: string | number;
      payment_status: string;
    }) => orderService.updatePaymentStatus(id, payment_status),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
      queryClient.invalidateQueries({
        queryKey: orderKeys.detail(variables.id),
      });
      toast.success("Payment status updated successfully!");
    },
    onError: (error: Error) => {
      toast.error(error?.message || "Failed to update payment status");
    },
  });
};

// Cancel Order
export const useCancelOrder = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: ({ id, reason }: { id: string | number; reason?: string }) =>
      orderService.updateOrderStatus(id, {
        status: "cancelled",
        notes: reason,
      }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
      queryClient.invalidateQueries({
        queryKey: orderKeys.detail(variables.id),
      });
      toast.success("Order cancelled successfully!");
    },
    onError: (error: Error) => {
      toast.error(error?.message || "Failed to cancel order");
    },
  });
};

// Download invoice: counter bills only (the page shows the button only with pos.view).
// The bill's A4 PDF from GET /pos/bills/:id/pdf, saved as "RK-26-27-00001.pdf" (an older bill:
// its order number). Online orders have no invoice yet (B14), so the button is hidden for them.
export const useDownloadInvoice = () => {
  const { toast } = useToast();

  return useMutation({
    mutationFn: ({ id, number }: { id: string; number: string }) => downloadBillPdf(id, number),
    onSuccess: () => {
      toast.success("Invoice downloaded");
    },
    onError: (error: Error) => {
      toast.error(error?.message || "Couldn't download the invoice. Try again.");
    },
  });
};
