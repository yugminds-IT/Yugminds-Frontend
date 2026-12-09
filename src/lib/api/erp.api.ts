/**
 * Business ERP API (backend src/erp). LMS admins who are ERP members only.
 */
import { apiClient } from './axios';
import { withParams } from './utils';

type Q = Record<string, string | number | boolean | undefined>;

export type ErpRole = 'OWNER' | 'ACCOUNTS' | 'SALES' | 'INVENTORY' | 'EVENTS' | 'HR' | 'VIEWER';
export const ERP_ROLES: ErpRole[] = ['OWNER', 'ACCOUNTS', 'SALES', 'INVENTORY', 'EVENTS', 'HR', 'VIEWER'];
export type ErpPerm =
  | 'erp.view' | 'members.manage' | 'settings.manage' | 'audit.view' | 'schools.sync' | 'schools.edit'
  | 'products.manage' | 'stock.move' | 'stock.adjust' | 'sales.quote' | 'sales.invoice' | 'sales.cancel' | 'contracts.manage'
  | 'payments.record' | 'payments.reverse' | 'finance.view' | 'purchase.manage' | 'purchase.receive' | 'payables.pay'
  | 'events.manage' | 'staff.manage' | 'expenses.submit' | 'expenses.approve';

export interface ErpMe { lmsUserId: number; email: string; role: ErpRole; perms: ErpPerm[] }
export interface ErpMember { id: string; lmsUserId: number; email: string; role: ErpRole; extraPerms: string[]; isActive: boolean }
export interface ErpSettings {
  legalName: string; gstin: string | null; stateCode: string | null; address: string | null; phone: string | null;
  email: string | null; bankDetails: string | null; invoiceTerms: string | null; logo: string | null;
}
export interface ErpAuditEvent {
  id: string; entity: string; entityId: string; action: string; reason: string | null;
  payload: { before?: unknown; after?: unknown } | null; actorEmail: string | null; createdAt: string;
}
export interface Paged<T> { items: T[]; total: number; page: number; pageSize: number }

export interface ErpSchool {
  id: string; lmsSchoolId: string; name: string; schoolCode: string | null; city: string | null; state: string | null;
  contactEmail: string | null; contactPhone: string | null; principalName: string | null; studentCount: number; teacherCount: number;
  adminContacts: { name: string | null; email: string; contactPhone: string | null }[] | null;
  lmsActive: boolean; lmsDeleted: boolean; syncedAt: string;
  gstin: string | null; billingName: string | null; billingAddress: string | null; billingEmail: string | null; billingPhone: string | null; pan: string | null; stateCode: string | null; paymentTermsDays: number; notes: string | null;
}
export interface SchoolStockItem {
  product: { id: string; sku: string; name: string; unit: string; type: ProductType };
  onHand: number; sold: number; loaned: number; returned: number;
}
export type ErpSchoolDetail = ErpSchool & { stock: { locationId: string | null; items: SchoolStockItem[] } };

export type ProductType = 'PRODUCT' | 'KIT' | 'SERVICE';
export type Category = 'CODING' | 'AI' | 'ROBOTICS' | 'STEM' | 'OTHER';
export const CATEGORIES: Category[] = ['CODING', 'AI', 'ROBOTICS', 'STEM', 'OTHER'];
export const GST_RATES = [0, 0.25, 3, 5, 12, 18, 28];
export interface ErpProduct {
  id: string; sku: string; name: string; description: string | null; type: ProductType; category: Category;
  hsnSac: string | null; gstRate: string; unit: string; costPrice: string; salePrice: string; reorderLevel: number; isActive: boolean;
}
export type ErpProductRow = ErpProduct & { levels: { qty: number; location: { kind: LocationKind } }[]; _count: { components: number } };
export type ErpProductDetail = ErpProduct & {
  components: { componentId: string; qty: number; component: { id: string; sku: string; name: string; unit: string; costPrice: string } }[];
  usedInKits: { kit: { id: string; sku: string; name: string } }[];
  levels: { qty: number; location: ErpLocation }[];
};
export type ProductInput = Partial<Omit<ErpProduct, 'id' | 'gstRate' | 'costPrice' | 'salePrice'>> & {
  gstRate?: number; costPrice?: number; salePrice?: number;
};

export type LocationKind = 'WAREHOUSE' | 'SCHOOL' | 'EVENT';
export interface ErpLocation { id: string; name: string; kind: LocationKind; erpSchoolId: string | null }
export interface StockLevel {
  qty: number;
  product: { id: string; sku: string; name: string; unit: string; type: ProductType; costPrice: string };
  location: { id: string; name: string; kind: LocationKind };
}
export type LowStock = ErpProduct & { inWarehouse: number };

export type MovementType =
  | 'RECEIVE' | 'ISSUE_SOLD' | 'ISSUE_LOAN' | 'RETURN' | 'TRANSFER' | 'ADJUST_IN' | 'ADJUST_OUT'
  | 'DAMAGE' | 'CONSUME' | 'ASSEMBLE_OUT' | 'ASSEMBLE_IN' | 'REVERSAL';
export interface ErpMovement {
  id: string; type: MovementType; qty: number; unitCost: string; reference: string | null; reason: string | null; createdAt: string;
  reversesId: string | null; reversedBy: { id: string } | null;
  product: { sku: string; name: string; unit: string };
  fromLocation: { name: string; kind: LocationKind } | null;
  toLocation: { name: string; kind: LocationKind } | null;
}
export interface MovementInput {
  type: MovementType; productId: string; qty: number; fromLocationId?: string; toLocationId?: string;
  erpSchoolId?: string; unitCost?: number; reference?: string; reason?: string;
}

// ---------- sales & finance ----------
export type DocKind = 'QUOTATION' | 'INVOICE' | 'CREDIT_NOTE';
export type DocStatus = 'DRAFT' | 'ISSUED' | 'ACCEPTED' | 'DECLINED' | 'CONVERTED' | 'CANCELLED';
export interface SalesLine {
  id: string; position: number; productId: string | null; sourceLineId: string | null; description: string; hsnSac: string | null;
  unit: string; qty: string; unitPrice: string; discountPct: string; gstRate: string;
  taxable: string; cgst: string; sgst: string; igst: string; total: string;
}
export interface SalesDoc {
  id: string; kind: DocKind; status: DocStatus; number: string | null; erpSchoolId: string; issueDate: string; dueDate: string | null;
  billingName: string | null; billingAddress: string | null; buyerGstin: string | null; buyerEmail: string | null; buyerPhone: string | null; buyerPan: string | null; placeOfSupply: string | null; intraState: boolean;
  taxable: string; cgst: string; sgst: string; igst: string; roundOff: string; total: string;
  stockLocationId: string | null; eventRef: string | null; notes: string | null; terms: string | null; reason: string | null; cancelReason: string | null;
  issuedAt: string | null; cancelledAt: string | null; createdAt: string;
}
export type SalesDocRow = SalesDoc & { erpSchool: { id: string; name: string }; balance: string | null };
export type SalesDocDetail = SalesDoc & {
  lines: SalesLine[]; erpSchool: ErpSchool;
  sourceDoc: { id: string; kind: DocKind; number: string | null } | null;
  derivedDocs: { id: string; kind: DocKind; number: string | null; status: DocStatus; total: string; issueDate: string }[];
  allocations: { id: string; amount: string; createdAt: string; payment: { id: string; number: string; receivedOn: string; mode: PaymentMode } }[];
  creditedQty: Record<string, string>; balance: string | null; paid: string | null; credited: string | null;
};
export interface LineInput {
  productId?: string; description?: string; hsnSac?: string; unit?: string; qty: number; unitPrice?: number; discountPct?: number; gstRate?: number;
}
export interface DocInput {
  kind: 'QUOTATION' | 'INVOICE'; erpSchoolId: string; issueDate?: string; dueDate?: string; stockLocationId?: string | null;
  notes?: string; terms?: string; eventRef?: string | null; lines: LineInput[];
}
export type PaymentMode = 'UPI' | 'NEFT' | 'RTGS' | 'IMPS' | 'CHEQUE' | 'CASH' | 'CARD' | 'OTHER';
export const PAYMENT_MODES: PaymentMode[] = ['NEFT', 'UPI', 'RTGS', 'IMPS', 'CHEQUE', 'CASH', 'CARD', 'OTHER'];
export interface Payment {
  id: string; number: string; erpSchoolId: string; receivedOn: string; amount: string; tds: string; mode: PaymentMode;
  reference: string | null; notes: string | null; reversesId: string | null; createdAt: string; unallocated: string;
  erpSchool: { id: string; name: string }; reversedBy: { id: string; number: string } | null;
  allocations: { id: string; amount: string; invoice: { id: string; number: string | null } }[];
}
export interface PaymentInput {
  erpSchoolId: string; receivedOn: string; amount: number; tds?: number; mode: PaymentMode; reference?: string; notes?: string;
  allocations?: { invoiceId: string; amount: number }[]; autoAllocate?: boolean;
}
export const AGE_BUCKETS = ['notDue', 'd0_30', 'd31_60', 'd61_90', 'd90plus'] as const;
export type Ageing = Record<(typeof AGE_BUCKETS)[number] | 'outstanding' | 'overdue' | 'unallocated', string>;
export interface Outstanding {
  schools: (Ageing & { erpSchoolId: string; name: string; openInvoices: number })[];
  totals: Ageing;
}
export interface Statement {
  school: { id: string; name: string; gstin: string | null; billingName: string | null };
  from: string | null; to: string | null; opening: string; closing: string;
  entries: { date: string; kind: string; id: string; number: string; detail: string; debit: string; credit: string; balance: string }[];
}
type TaxRow = { taxable: string; cgst: string; sgst: string; igst: string };
export interface GstReport {
  from: string; to: string; documents: number; totals: TaxRow;
  byRate: (TaxRow & { rate: string })[];
  b2b: (TaxRow & { type: string; number: string; against: string | null; date: string; gstin: string; name: string; placeOfSupply: string; total: string })[];
  b2c: (TaxRow & { placeOfSupply: string; rate: string })[];
  hsn: (TaxRow & { hsnSac: string; rate: string; unit: string; qty: string })[];
}

// ---------- purchases, events, staff, expenses ----------
export interface Vendor {
  id: string; name: string; gstin: string | null; stateCode: string | null; contactName: string | null; contactEmail: string | null;
  contactPhone: string | null; address: string | null; paymentTermsDays: number; notes: string | null; isActive: boolean;
}
export type VendorInput = Partial<Omit<Vendor, 'id'>> & { name: string };
export type PoStatus = 'DRAFT' | 'ORDERED' | 'PARTIAL' | 'RECEIVED' | 'CANCELLED';
export interface PoLine {
  id: string; position: number; productId: string | null; description: string; qty: string; receivedQty: string; unitCost: string;
  gstRate: string; taxable: string; tax: string; total: string; product: { id: string; sku: string; type: ProductType; unit: string } | null;
}
export interface PurchaseOrder {
  id: string; number: string; vendorId: string; status: PoStatus; orderDate: string; expectedDate: string | null;
  deliverToLocationId: string | null; intraState: boolean; taxable: string; tax: string; total: string; notes: string | null;
  cancelReason: string | null; vendor: { id: string; name: string };
}
export type PurchaseOrderDetail = PurchaseOrder & {
  vendor: Vendor; lines: PoLine[];
  bills: { id: string; billNumber: string; billDate: string; total: string; status: BillStatus }[];
  receipts: { id: string; qty: number; createdAt: string; reference: string | null; product: { name: string; unit: string }; toLocation: { name: string } | null; reversedBy: { id: string } | null }[];
};
export interface PoInput {
  vendorId: string; orderDate?: string; expectedDate?: string; deliverToLocationId?: string | null; notes?: string;
  lines: { productId?: string; description?: string; qty: number; unitCost?: number; gstRate?: number }[];
}
export type BillStatus = 'OPEN' | 'CANCELLED';
export interface VendorBill {
  id: string; vendorId: string; poId: string | null; billNumber: string; billDate: string; dueDate: string; taxable: string;
  cgst: string; sgst: string; igst: string; total: string; status: BillStatus; notes: string | null; cancelReason: string | null;
  vendor: { id: string; name: string }; po: { id: string; number: string } | null; paid: string; balance: string;
}
export interface VendorPayment {
  id: string; number: string; vendorId: string; billId: string | null; paidOn: string; amount: string; tds: string; mode: PaymentMode;
  reference: string | null; notes: string | null; reversesId: string | null;
  vendor: { id: string; name: string }; bill: { id: string; billNumber: string } | null; reversedBy: { id: string; number: string } | null;
}
export interface Payables {
  vendors: (Record<'outstanding' | 'overdue' | 'advance' | (typeof AGE_BUCKETS)[number], string> & { vendorId: string; name: string; openBills: number })[];
  totals: Record<'outstanding' | 'overdue' | 'advance' | (typeof AGE_BUCKETS)[number], string>;
}
export type EventType = 'WORKSHOP' | 'COMPETITION' | 'CAMP' | 'EXHIBITION' | 'WEBINAR' | 'OTHER';
export const EVENT_TYPES: EventType[] = ['WORKSHOP', 'COMPETITION', 'CAMP', 'EXHIBITION', 'WEBINAR', 'OTHER'];
export type EventStatus = 'PLANNED' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
export const EVENT_STATUSES: EventStatus[] = ['PLANNED', 'CONFIRMED', 'COMPLETED', 'CANCELLED'];
export interface ErpEvent {
  id: string; code: string; name: string; type: EventType; status: EventStatus; erpSchoolId: string | null; venue: string | null;
  startDate: string; endDate: string; participants: number; budget: string; notes: string | null;
  erpSchool: { id: string; name: string } | null; _count?: { staff: number };
}
export type ErpEventDetail = ErpEvent & {
  staff: { staffId: string; duty: string | null; staff: { id: string; name: string; designation: string | null } }[];
  location: ErpLocation | null;
  expenses: Expense[];
  invoices: { id: string; number: string | null; total: string; taxable: string; erpSchool: { name: string } }[];
  stock: { qty: number; product: { id: string; sku: string; name: string; unit: string } }[];
  money: { budget: string; revenue: string; expenses: string; material: string; cost: string; profit: string; overBudget: boolean };
};
export interface EventInput {
  name: string; type: EventType; status?: EventStatus; erpSchoolId?: string | null; venue?: string; startDate: string; endDate: string;
  participants?: number; budget?: number; notes?: string;
}
export interface Staff {
  id: string; name: string; contactEmail: string | null; contactPhone: string | null; designation: string | null; department: string | null;
  lmsTeacherUserId: number | null; monthlyCost: string; joinedOn: string | null; isActive: boolean; _count?: { events: number };
}
export type StaffDetail = Staff & {
  allocations: { erpSchoolId: string; percent: string; erpSchool: { id: string; name: string } }[];
  events: { duty: string | null; event: { id: string; code: string; name: string; startDate: string; status: EventStatus } }[];
  lmsSchools: { schoolId: string; workingDays: number[]; erpSchool: { id: string; name: string } | null }[];
};
export type StaffInput = Partial<Omit<Staff, 'id' | 'monthlyCost' | '_count'>> & { name: string; monthlyCost?: number };
export interface LmsTeacher { teacherUserId: number; name: string | null; email: string; schools: number; staffId: string | null }
export type ExpenseCategory = 'TRAVEL' | 'FOOD' | 'ACCOMMODATION' | 'MATERIALS' | 'PRINTING' | 'LOGISTICS' | 'SALARY' | 'RENT' | 'UTILITIES' | 'MARKETING' | 'SOFTWARE' | 'OTHER';
export const EXPENSE_CATEGORIES: ExpenseCategory[] = ['TRAVEL', 'FOOD', 'ACCOMMODATION', 'MATERIALS', 'PRINTING', 'LOGISTICS', 'SALARY', 'RENT', 'UTILITIES', 'MARKETING', 'SOFTWARE', 'OTHER'];
export type ExpenseStatus = 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'REIMBURSED';
export interface Expense {
  id: string; number: string; category: ExpenseCategory; description: string; spentOn: string; amount: string; gstAmount: string;
  paidByStaff: boolean; staffId: string | null; erpSchoolId: string | null; eventId: string | null; vendorId: string | null;
  receiptKey: string | null; status: ExpenseStatus; submitterLmsUserId: number; submitterEmail: string; rejectReason: string | null;
  reimbursedOn: string | null; reimbursementRef: string | null; createdAt: string;
  staff?: { id: string; name: string } | null; erpSchool?: { id: string; name: string } | null;
  event?: { id: string; code: string; name: string } | null; vendor?: { id: string; name: string } | null;
}
export interface ExpenseInput {
  category: ExpenseCategory; description: string; spentOn: string; amount: number; gstAmount?: number; paidByStaff?: boolean;
  staffId?: string | null; erpSchoolId?: string | null; eventId?: string | null; vendorId?: string | null;
}

// ---------- reports ----------
export interface ProfitFigures {
  revenue: string; cogs: string; expenses: string; material: string; staff: string; cost: string; profit: string; margin: number | null;
}
export interface Profitability {
  from: string; to: string;
  schools: (ProfitFigures & { erpSchoolId: string; name: string; lmsDeleted: boolean })[];
  overhead: ProfitFigures; total: ProfitFigures;
}
export type RevenueBy = 'month' | 'school' | 'category' | 'product';
export interface RevenueReport {
  by: RevenueBy; from: string; to: string; total: string;
  rows: { key: string; label: string; revenue: string; qty: string; documents: number }[];
}
export interface CollectionsReport {
  total: string; received: string; tds: string;
  rows: { key: string; received: string; tds: string; total: string; payments: number }[];
}
export interface Dashboard {
  today: string; financialYear: string;
  revenue: { mtd: string; ytd: string; months: { month: string; revenue: string; received: string }[] };
  contracts: { active: number; contracted: string; toBill: string; collected: string; outstanding: string };
  collectionsMtd: string; receivables: Ageing; payables: Payables['totals']; profitYtd: ProfitFigures; stockValue: string;
  lowStock: { id: string; sku: string; name: string; inWarehouse: number; reorderLevel: number }[]; lowStockCount: number;
  pendingExpenses: { count: number; amount: string };
  upcomingEvents: { id: string; code: string; name: string; startDate: string; status: EventStatus; participants: number; erpSchool: { name: string } | null }[];
  topSchools: { erpSchoolId: string; name: string; revenue: string }[];
}

export type ContractStatus = 'DRAFT' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
export type InstalmentState = 'NOT_BILLED' | 'DRAFT' | 'ISSUED' | 'PART_PAID' | 'PAID' | 'CANCELLED';
export interface ContractInstalment {
  id: string; seq: number; label: string; kind: 'SCHEDULED' | 'REVISION'; dueDate: string; amount: string;
  invoiceId: string | null; state: InstalmentState; invoiceNumber: string | null; paid: string | null; balance: string | null;
}
export interface Contract {
  id: string; erpSchoolId: string; erpSchool: { id: string; name: string; studentCount: number };
  academicYear: string; name: string; ratePerStudent: string; agreedStudents: number; students: number;
  gstRate: string; hsnSac: string; status: ContractStatus; startDate: string | null; endDate: string | null; notes: string | null;
  revisions: { id: string; date: string; deltaStudents: number; ratePerStudent: string; note: string | null }[];
  instalments: ContractInstalment[];
  /** contracted/toBill are before GST; billed/collected/outstanding/overdue are invoice amounts incl. GST. */
  summary: { contracted: string; toBill: string; unscheduled: string; billed: string; collected: string; outstanding: string; overdue: string; lmsStudents: number };
}
export interface ContractInput {
  erpSchoolId: string; academicYear: string; name?: string; ratePerStudent: number; agreedStudents: number;
  gstRate?: number; hsnSac?: string; startDate?: string; endDate?: string; notes?: string;
  instalments: { label: string; dueDate: string; amount: number }[];
}

const get = <T>(path: string, q?: Q) => apiClient.get<T>(withParams(`/erp${path}`, q)).then((r) => r.data);
const send = <T>(method: 'post' | 'patch' | 'put' | 'delete', path: string, body?: unknown) =>
  (method === 'delete' ? apiClient.delete<T>(`/erp${path}`) : apiClient[method]<T>(`/erp${path}`, body)).then((r) => r.data);

export const erpApi = {
  contracts: {
    list: (q: Q = {}) => get<Contract[]>('/contracts', q),
    get: (id: string) => get<Contract>(`/contracts/${id}`),
    create: (b: ContractInput) => send<Contract>('post', '/contracts', b),
    update: (id: string, b: ContractInput) => send<Contract>('put', `/contracts/${id}`, b),
    activate: (id: string) => send<Contract>('post', `/contracts/${id}/activate`),
    revise: (id: string, b: { deltaStudents: number; ratePerStudent?: number; dueDate?: string; note?: string }) =>
      send<Contract>('post', `/contracts/${id}/revise`, b),
    cancel: (id: string, reason: string) => send<Contract>('post', `/contracts/${id}/cancel`, { reason }),
    addInstalment: (id: string, b: { label: string; dueDate: string; amount: number }) => send<Contract>('post', `/contracts/${id}/instalments`, b),
    invoice: (instalmentId: string) => send<Contract>('post', `/contracts/instalments/${instalmentId}/invoice`),
  },
  me: () => get<ErpMe>('/me'),
  members: {
    list: () => get<ErpMember[]>('/members'),
    add: (b: { email: string; role: ErpRole; extraPerms?: string[] }) => send<ErpMember>('post', '/members', b),
    update: (id: string, b: Partial<Pick<ErpMember, 'role' | 'extraPerms' | 'isActive'>>) => send<ErpMember>('patch', `/members/${id}`, b),
  },
  settings: {
    get: () => get<ErpSettings>('/settings'),
    update: (b: Partial<ErpSettings>) => send<ErpSettings>('patch', '/settings', b),
  },
  audit: (q: Q) => get<Paged<ErpAuditEvent>>('/audit', q),
  schools: {
    list: (search?: string) => get<ErpSchool[]>('/schools', { search }),
    sync: () => send<{ synced: number; markedDeleted: number }>('post', '/schools/sync'),
    get: (id: string) => get<ErpSchoolDetail>(`/schools/${id}`),
    update: (id: string, b: Partial<ErpSchool>) => send<ErpSchool>('patch', `/schools/${id}`, b),
  },
  products: {
    list: (q: Q = {}) => get<ErpProductRow[]>('/products', q),
    get: (id: string) => get<ErpProductDetail>(`/products/${id}`),
    create: (b: ProductInput) => send<ErpProduct>('post', '/products', b),
    update: (id: string, b: ProductInput) => send<ErpProduct>('patch', `/products/${id}`, b),
    setComponents: (id: string, components: { componentId: string; qty: number }[]) =>
      send<ErpProductDetail>('put', `/products/${id}/components`, { components }),
    assemble: (id: string, b: { locationId: string; qty: number }) => send<ErpMovement>('post', `/products/${id}/assemble`, b),
  },
  locations: {
    list: (kind?: LocationKind) => get<ErpLocation[]>('/locations', { kind }),
    create: (name: string) => send<ErpLocation>('post', '/locations', { name }),
  },
  stock: {
    levels: (q: Q = {}) => get<StockLevel[]>('/stock', q),
    low: () => get<LowStock[]>('/stock/low'),
  },
  movements: {
    list: (q: Q = {}) => get<Paged<ErpMovement>>('/movements', q),
    create: (b: MovementInput) => send<ErpMovement>('post', '/movements', b),
    reverse: (id: string, reason: string) => send<ErpMovement>('post', `/movements/${id}/reverse`, { reason }),
  },
  sales: {
    list: (q: Q = {}) => get<Paged<SalesDocRow>>('/sales', q),
    get: (id: string) => get<SalesDocDetail>(`/sales/${id}`),
    create: (b: DocInput) => send<SalesDoc>('post', '/sales', b),
    update: (id: string, b: DocInput) => send<SalesDoc>('put', `/sales/${id}`, b),
    discard: (id: string) => send<{ ok: true }>('delete', `/sales/${id}`),
    issue: (id: string) => send<SalesDoc>('post', `/sales/${id}/issue`),
    quoteStatus: (id: string, status: 'ACCEPTED' | 'DECLINED') => send<SalesDoc>('post', `/sales/${id}/quote-status`, { status }),
    convert: (id: string) => send<SalesDoc>('post', `/sales/${id}/convert`),
    cancel: (id: string, reason: string) => send<SalesDoc>('post', `/sales/${id}/cancel`, { reason }),
    creditNote: (id: string, b: { reason: string; lines: { sourceLineId: string; qty: number }[]; restockLocationId?: string }) =>
      send<SalesDoc>('post', `/sales/${id}/credit-note`, b),
    /** PDF as a Blob (authenticated request), for opening in a new tab. */
    pdf: (id: string) => apiClient.get<Blob>(`/erp/sales/${id}/pdf`, { responseType: 'blob' }).then((r) => r.data),
  },
  payments: {
    list: (q: Q = {}) => get<Paged<Payment>>('/payments', q),
    record: (b: PaymentInput) => send<Payment>('post', '/payments', b),
    allocate: (id: string, b: { allocations?: { invoiceId: string; amount: number }[]; autoAllocate?: boolean }) =>
      send<unknown>('post', `/payments/${id}/allocate`, b),
    reverse: (id: string, reason: string) => send<Payment>('post', `/payments/${id}/reverse`, { reason }),
  },
  finance: {
    outstanding: () => get<Outstanding>('/finance/outstanding'),
    statement: (schoolId: string, q: Q = {}) => get<Statement>(`/finance/statement/${schoolId}`, q),
    gst: (from: string, to: string) => get<GstReport>('/finance/gst', { from, to }),
  },
  vendors: {
    list: (q: Q = {}) => get<Vendor[]>('/vendors', q),
    get: (id: string) => get<Vendor & { bills: VendorBill[]; payments: VendorPayment[] }>(`/vendors/${id}`),
    create: (b: VendorInput) => send<Vendor>('post', '/vendors', b),
    update: (id: string, b: VendorInput) => send<Vendor>('put', `/vendors/${id}`, b),
  },
  pos: {
    list: (q: Q = {}) => get<Paged<PurchaseOrder>>('/purchase-orders', q),
    get: (id: string) => get<PurchaseOrderDetail>(`/purchase-orders/${id}`),
    create: (b: PoInput) => send<PurchaseOrder>('post', '/purchase-orders', b),
    update: (id: string, b: PoInput) => send<PurchaseOrder>('put', `/purchase-orders/${id}`, b),
    place: (id: string) => send<PurchaseOrder>('post', `/purchase-orders/${id}/place`),
    cancel: (id: string, reason: string) => send<PurchaseOrder>('post', `/purchase-orders/${id}/cancel`, { reason }),
    receive: (id: string, b: { locationId?: string; reference?: string; lines: { lineId: string; qty: number }[] }) =>
      send<PurchaseOrder>('post', `/purchase-orders/${id}/receive`, b),
  },
  bills: {
    list: (q: Q = {}) => get<Paged<VendorBill>>('/bills', q),
    create: (b: { vendorId: string; poId?: string; billNumber: string; billDate: string; dueDate?: string; taxable: number; taxAmount: number; notes?: string }) =>
      send<VendorBill>('post', '/bills', b),
    cancel: (id: string, reason: string) => send<VendorBill>('post', `/bills/${id}/cancel`, { reason }),
  },
  vendorPayments: {
    list: (q: Q = {}) => get<Paged<VendorPayment>>('/vendor-payments', q),
    create: (b: { vendorId: string; billId?: string; paidOn: string; amount: number; tds?: number; mode: PaymentMode; reference?: string; notes?: string }) =>
      send<VendorPayment>('post', '/vendor-payments', b),
    reverse: (id: string, reason: string) => send<VendorPayment>('post', `/vendor-payments/${id}/reverse`, { reason }),
  },
  payables: () => get<Payables>('/finance/payables'),
  events: {
    list: (q: Q = {}) => get<ErpEvent[]>('/events', q),
    get: (id: string) => get<ErpEventDetail>(`/events/${id}`),
    create: (b: EventInput) => send<ErpEvent>('post', '/events', b),
    update: (id: string, b: EventInput) => send<ErpEvent>('put', `/events/${id}`, b),
    setStaff: (id: string, staff: { staffId: string; duty?: string }[]) => send<{ ok: true }>('put', `/events/${id}/staff`, { staff }),
    kits: (id: string, b: { action: 'OUT' | 'BACK' | 'CONSUME'; productId: string; qty: number; warehouseId?: string; reason?: string }) =>
      send<ErpMovement>('post', `/events/${id}/kits`, b),
  },
  staff: {
    list: (q: Q = {}) => get<Staff[]>('/staff', q),
    get: (id: string) => get<StaffDetail>(`/staff/${id}`),
    lmsTeachers: () => get<LmsTeacher[]>('/staff/lms-teachers'),
    create: (b: StaffInput) => send<Staff>('post', '/staff', b),
    update: (id: string, b: StaffInput) => send<Staff>('put', `/staff/${id}`, b),
    setAllocations: (id: string, allocations: { erpSchoolId: string; percent: number }[]) =>
      send<{ ok: true }>('put', `/staff/${id}/allocations`, { allocations }),
  },
  expenses: {
    list: (q: Q = {}) => get<Paged<Expense> & { byStatus: Partial<Record<ExpenseStatus, { count: number; amount: string }>> }>('/expenses', q),
    create: (b: ExpenseInput) => send<Expense>('post', '/expenses', b),
    update: (id: string, b: ExpenseInput) => send<Expense>('put', `/expenses/${id}`, b),
    decide: (id: string, decision: 'APPROVE' | 'REJECT', reason?: string) => send<Expense>('post', `/expenses/${id}/decide`, { decision, reason }),
    reimburse: (id: string, b: { reimbursedOn: string; reference?: string }) => send<Expense>('post', `/expenses/${id}/reimburse`, b),
    uploadReceipt: (id: string, file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      return apiClient.post<Expense>(`/erp/expenses/${id}/receipt`, fd).then((r) => r.data);
    },
    receipt: (id: string) => apiClient.get<Blob>(`/erp/expenses/${id}/receipt`, { responseType: 'blob' }).then((r) => r.data),
  },
  reports: {
    dashboard: () => get<Dashboard>('/reports/dashboard'),
    profitability: (from?: string, to?: string) => get<Profitability>('/reports/profitability', { from, to }),
    collections: (from?: string, to?: string) => get<CollectionsReport>('/reports/collections', { from, to }),
    revenue: (by: RevenueBy, from?: string, to?: string) => get<RevenueReport>('/reports/revenue', { by, from, to }),
  },
};
