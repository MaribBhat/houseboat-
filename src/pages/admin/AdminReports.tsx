import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatINR } from '../../lib/format';

const REPORT_TYPES = [
  { key: 'bookings', label: 'Reservations Ledger' },
  { key: 'revenue', label: 'Daily Revenue' },
  { key: 'room_categories', label: 'Room Category Performance' },
  { key: 'payments', label: 'Payment Transactions' },
  { key: 'cancellations', label: 'Cancellations' },
  { key: 'refunds', label: 'Refunds' },
  { key: 'guests', label: 'Guest Directory' },
] as const;

export default function AdminReports() {
  const [activeType, setActiveType] = useState<string>('bookings');
  const [rows, setRows] = useState<Record<string, any>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);
    apiFetch<{ type: string; rows: Record<string, any>[] }>(`/api/admin/reports/${activeType}`)
      .then((res) => {
        if (mounted) setRows(res.rows);
      })
      .catch((err) => {
        if (mounted) setError(err.message);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [activeType]);

  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

  const formatCell = (col: string, val: any) => {
    if (val === null || val === undefined || val === '') return '—';
    if (col.endsWith('_paise') && typeof val === 'number') return formatINR(val);
    return String(val);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#1F2421]">Operational Reports & CSV Export</h2>
          <p className="text-xs text-[#6B706B] mt-0.5">
            Live SQL reports extracted directly from property records with one-click CSV export for accounting.
          </p>
        </div>
        <a
          href={`/api/admin/reports/${activeType}?format=csv`}
          download={`kashmir-hotel-${activeType}-report.csv`}
          className="h-9 px-4 bg-[#293B32] hover:bg-[#1F2E27] text-white text-xs font-medium inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          Download CSV
        </a>
      </div>

      {/* Report Selector */}
      <div className="flex flex-wrap gap-1.5">
        {REPORT_TYPES.map((r) => (
          <button
            key={r.key}
            type="button"
            onClick={() => setActiveType(r.key)}
            className={`h-8 px-3 text-xs font-medium border transition-colors cursor-pointer ${
              activeType === r.key
                ? 'bg-[#293B32] text-white border-[#293B32]'
                : 'bg-white text-[#3F4541] border-[#D4D8D2] hover:border-[#293B32]'
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      {error && <div className="p-4 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">{error}</div>}

      <div className="bg-white border border-[#E4E6E3] overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-xs text-[#6B706B]">Generating report…</div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#6B706B]">
            No records available in this report yet.
          </div>
        ) : (
          <table className="w-full text-left text-xs tabular-nums">
            <thead>
              <tr className="border-b border-[#ECEEEB] bg-[#FAFBF9] text-[#6B706B]">
                {columns.map((col) => (
                  <th key={col} className="py-3 px-4 font-medium whitespace-nowrap capitalize">
                    {col.replace(/_paise$/, ' (INR)').replace(/_/g, ' ')}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F4F1]">
              {rows.map((row, idx) => (
                <tr key={idx} className="hover:bg-[#FAFBF9]">
                  {columns.map((col) => (
                    <td key={col} className="py-2.5 px-4 whitespace-nowrap text-[#1F2421]">
                      {formatCell(col, row[col])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
