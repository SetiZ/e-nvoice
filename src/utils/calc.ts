import type { LineItem } from '../types.ts';

export interface VatGroup {
  rate: number;
  basis: number;
  amount: number;
}

export const calculateSubtotal = (items: LineItem[]): number => {
  const sum = items.reduce((acc, item) => acc + (item.quantity * item.unitPrice), 0);
  return Number(sum.toFixed(2));
};

export const calculateVatBreakdown = (items: LineItem[]): Map<number, VatGroup> => {
  const map = new Map<number, VatGroup>();
  for (const item of items) {
    const prev = map.get(item.vatRate) ?? { rate: item.vatRate, basis: 0, amount: 0 };
    const net = item.quantity * item.unitPrice;
    const newBasis = prev.basis + net;
    map.set(item.vatRate, {
      rate: item.vatRate,
      basis: Number(newBasis.toFixed(2)),
      amount: Number((newBasis * (item.vatRate / 100)).toFixed(2))
    });
  }
  return map;
};

export const calculateVat = (items: LineItem[]): number => {
  const breakdown = calculateVatBreakdown(items);
  const totalVat = [...breakdown.values()].reduce((sum, g) => sum + g.amount, 0);
  return Number(totalVat.toFixed(2));
};

export const calculateTotal = (items: LineItem[]): number => {
  return Number((calculateSubtotal(items) + calculateVat(items)).toFixed(2));
};
