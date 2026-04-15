export type Num = number | string | null | undefined;

export type FinanceOverview = {
  totalRevenue: Num;
  totalExpenses: Num;
  netProfit: Num;
  profitMarginPercent: Num;
  cashCollected: Num;
  totalOutstanding: Num;
  actualCashInHand: Num;
  revenueTrend: Num;
  expensesTrend: Num;
  profitTrend: Num;
  financialHealthSummary?: string;
  periodFrom?: string;
  periodTo?: string;
  revenueByCustomer?: { customerId: number; customerName: string; amount: Num; percentage: Num }[];
  revenueByProduct?: { productId: number; productName: string; species: string; amount: Num; percentage: Num }[];
  revenueByMethod?: { method: string; amount: Num; percentage: Num }[];
  expensesByProduct?: {
    productName: string;
    species: string;
    batchCount: Num;
    totalQtyBought: Num;
    avgCostPerUnit: Num;
    totalCost: Num;
    revenueGenerated: Num;
    grossMargin: Num;
    marginPercent: Num;
  }[];
  suppliersByMoneyPaid?: {
    supplierId: number;
    supplierName: string;
    totalMoneyPaid: Num;
    batchCount: Num;
    totalUnits: Num;
    lastSupplyDate?: string;
    productsSupplied?: string[];
  }[];
  suppliersByVolume?: {
    supplierId: number;
    supplierName: string;
    totalUnitsSupplied: Num;
    supplyCount: Num;
    totalValue: Num;
  }[];
  supplyRiskAnalysis?: { productName: string; supplierCount: Num; suppliers: string[]; riskLevel: 'HIGH' | 'MEDIUM' | 'LOW' }[];
  debtByCustomer?: {
    customerId: number;
    customerName: string;
    openDebtCount: Num;
    totalOwed: Num;
    overdueAmount: Num;
    nextDueDate?: string;
  }[];
  monthlyTimeline?: {
    yearMonth: string;
    revenue: Num;
    expenses: Num;
    cashIn: Num;
    newDebts: Num;
    debtsCollected: Num;
    netPosition: Num;
  }[];
};

export const toNum = (v: Num) => {
  const n = typeof v === 'number' ? v : Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};

export const rwf = (v: Num) => `${toNum(v).toLocaleString('fr-FR')} RWF`;
