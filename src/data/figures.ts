// Every figure on this site is illustrative. These are the shared numbers, and the build stops if they do not add up.
export const fmt = (n: number) => (n < 0 ? `(${Math.abs(n).toLocaleString('en-US')})` : n.toLocaleString('en-US'));

export type Line = { label: string; amount: number; kind?: 'total' | 'final'; parts?: { label: string; source: string; amount: number }[] };

export const statement: Line[] = [
  { label: 'Revenue', amount: 4812600, parts: [
    { label: 'Product sales', source: 'Sales invoices', amount: 3104400 },
    { label: 'Service income', source: 'Signed job sheets', amount: 1486200 },
    { label: 'Delivery recharged', source: 'Sales invoices', amount: 222000 },
  ] },
  { label: 'Cost of sales', amount: -1937250, parts: [
    { label: 'Materials', source: 'Supplier bills, stock count', amount: -1218900 },
    { label: 'Direct labour', source: 'Payroll register', amount: -542350 },
    { label: 'Freight inward', source: 'Carrier bills', amount: -176000 },
  ] },
  { label: 'Gross profit', amount: 2875350, kind: 'total' },
  { label: 'Operating expenses', amount: -1964180, parts: [
    { label: 'Salaries', source: 'Payroll register', amount: -1126000 },
    { label: 'Rent and utilities', source: 'Lease, utility bills', amount: -498180 },
    { label: 'Software, travel, other', source: 'Receipts', amount: -340000 },
  ] },
  { label: 'Finance costs', amount: -86420, parts: [
    { label: 'Loan interest', source: 'Loan schedule', amount: -64420 },
    { label: 'Lease interest', source: 'Lease schedule', amount: -7000 },
    { label: 'Bank charges', source: 'Bank statements', amount: -15000 },
  ] },
  { label: 'Profit before tax', amount: 824750, kind: 'final' },
];

export const months = [
  ['Apr', 352000], ['May', 371500], ['Jun', 418300], ['Jul', 389400], ['Aug', 402700], ['Sep', 367900],
  ['Oct', 398200], ['Nov', 431600], ['Dec', 512800], ['Jan', 344100], ['Feb', 386500], ['Mar', 437600],
] as const;

export const cashbook = [
  ['3 Jun', 'Opening balance', '', 212400], ['4 Jun', 'Customer receipt', 'INV-0081', 96000], ['6 Jun', 'Workshop rent', 'BILL-0409', -38500],
  ['9 Jun', 'Timber supplier', 'BILL-0412', -54250], ['12 Jun', 'Customer receipt', 'INV-0088', 148000],
  ['15 Jun', 'Workshop wages', 'PAY-0006', -93800], ['18 Jun', 'Customer receipt', 'INV-0089', 61250], ['24 Jun', 'Delivery and fuel', 'BILL-0417', -12650], ['28 Jun', 'Electricity', 'BILL-0420', -9400],
] as const;

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const must = (ok: boolean, what: string) => { if (!ok) throw new Error(`Illustrative figures do not add up: ${what}`); };
for (const l of statement) if (l.parts) must(sum(l.parts.map((p) => p.amount)) === l.amount, l.label);
const [rev, cos, gross, opex, fin, profit] = statement.map((l) => l.amount);
must(rev + cos === gross && gross + opex + fin === profit, 'statement totals');
must(sum(months.map((m) => m[1])) === rev, 'monthly revenue against the statement');
must(sum(cashbook.map((c) => c[3])) === 309050, 'cash book balance');
