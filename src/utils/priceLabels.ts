// Price field labels. With "Prices are typed including GST" off (the default),
// the admin types prices without GST and the labels say so.

export interface PriceLabels {
  price: string;
  mrp: string;
  min: string;
  b2b: string;
  cost: string;
  company: string;
  cd: string;
  quarterly: string;
}

const DISCOUNT_LABELS = {
  company: "Company discount (%)",
  cd: "CD discount (%)",
  quarterly: "Quarterly discount (%)",
};

export const priceLabels = (typedIncludingGst: boolean): PriceLabels =>
  typedIncludingGst
    ? {
        price: "Selling price B2C (₹)",
        mrp: "MRP (₹)",
        min: "Minimum selling price (₹)",
        b2b: "Selling price B2B (₹)",
        cost: "Purchase price before GST (₹)",
        ...DISCOUNT_LABELS,
      }
    : {
        price: "Selling price B2C (without GST)",
        mrp: "MRP (without GST)",
        min: "Minimum selling price (without GST)",
        b2b: "Selling price B2B (without GST)",
        cost: "Purchase price (without GST)",
        ...DISCOUNT_LABELS,
      };
