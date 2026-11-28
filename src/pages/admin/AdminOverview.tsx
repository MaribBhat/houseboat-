import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ArrowRight, RefreshCw } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatINR, formatReadableDate } from '../../lib/format';
import type { BookingRecord } from '../../shared/types';

interface OverviewResponse {
  today: string;
  kpis: {
    arrivalsToday: number;
    departuresToday: number;
    occupiedTonight: number;
    availableTonight: number;
    sellableRoomsCount: number;
    maintenanceRoomsCount: number;
    confirmedCount: number;
    pendingCount: number;
    occupancyPct: number;
    adrPaise: number;
    revparPaise: number;
    totalRevenuePaise: number;
    collectedPaise: number;
  };
  trends: Array<{
    date: string;
    fullDate: string;
    occupancyPct: number;
    bookings: number;
    revenueInr: number;
  }>;
  categoryPerformance: Array<{
    name: string;
    bookings: number;
    revenue_paise: number;
  }>;
  channelMix: Array<{
    channel: string;
    count: number;
    revenue_paise: number;
  }>;
  recentBookings: BookingRecord[];
  upcomingArrivals: BookingRecord[];
  paymentGateway: {
    configured: boolean;
    mode: string;
    provider: string;
  };
}

export default function AdminOverview() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async (rangeDays: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<OverviewResponse>(`/api/admin/overview?days=${rangeDays}`);
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Could not load overview metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(days);
  }, [days]);

  if (loading && !data) {
    return <div className="py-16 text-center text-sm text-[#6B706B]">Loading operational snapshot…</div>;
  }

  if (error || !data) {
    return (
      <div className="bg-white border border-[#FECACA] p-6 text-sm text-[#991B1B]">
        {error || 'Unable to load dashboard.'}
      </div>
    );
  }

  const { kpis } = data;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#1F2421]">Operations Overview</h2>
          <p className="text-xs text-[#6B706B] mt-0.5">
            Hotel Business Date: {formatReadableDate(data.today)} · All metrics computed directly from live database records.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            aria-label="Metrics window"
            className="h-9 px-3 text-xs bg-white border border-[#D4D8D2] text-[#1F2421] focus:border-[#293B32] focus:outline-none"
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
          <button
            type="button"
            onClick={() => load(days)}
            className="h-9 px-3 inline-flex items-center gap-1.5 text-xs bg-white border border-[#D4D8D2] hover:border-[#293B32] text-[#3F4541] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Honest Gateway Configuration Notice */}
      {!data.paymentGateway.configured && (
        <div className="bg-[#FFFBEB] border border-[#FDE68A] px-4 py-3 flex items-start gap-3 text-xs text-[#92400E]">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Payment gateway not configured:</span> Razorpay keys (
            <code className="font-mono">RAZORPAY_KEY_ID</code> / <code className="font-mono">RAZORPAY_KEY_SECRET</code>)
            are unset. Online guest bookings are recorded as <em>pending payment</em> until settled at the desk or keys
            are configured in the environment.
          </div>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Arrivals / Departures Today"
          value={`${kpis.arrivalsToday} / ${kpis.departuresToday}`}
          sub={`${kpis.occupiedTonight} occupied · ${kpis.availableTonight} available tonight`}
        />
        <KpiCard
          label={`Occupancy (${days}d)`}
          value={`${kpis.occupancyPct.toFixed(1)}%`}
          sub={`${kpis.sellableRoomsCount} active units · ${kpis.maintenanceRoomsCount} maintenance`}
        />
        <KpiCard
          label={`ADR / RevPAR (${days}d)`}
          value={formatINR(kpis.adrPaise)}
          sub={`RevPAR ${formatINR(kpis.revparPaise)}`}
        />
        <KpiCard
          label={`Booked / Collected (${days}d)`}
          value={formatINR(kpis.totalRevenuePaise)}
          sub={`Collected ${formatINR(kpis.collectedPaise)} · ${kpis.pendingCount} pending`}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E4E6E3] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[#1F2421]">14-Day Occupancy Trend</h3>
              <p className="text-xs text-[#6B706B]">Confirmed + partially paid rooms vs sellable pool</p>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.trends} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEEEB" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6B706B' }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#6B706B' }} />
                <Tooltip
                  formatter={(v: any) => [`${v}%`, 'Occupancy']}
                  contentStyle={{ fontSize: 12, borderColor: '#E4E6E3', borderRadius: 0 }}
                />
                <Area type="monotone" dataKey="occupancyPct" stroke="#293B32" fill="#293B32" fillOpacity={0.12} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#E4E6E3] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[#1F2421]">Daily Reservation Volume (INR)</h3>
              <p className="text-xs text-[#6B706B]">New non-cancelled bookings created per day</p>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.trends} margin={{ top: 8, right: 8, left: -6, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEEEB" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6B706B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#6B706B' }} />
                <Tooltip
                  formatter={(v: any) => [`₹${Number(v).toLocaleString('en-IN')}`, 'Booked Value']}
                  contentStyle={{ fontSize: 12, borderColor: '#E4E6E3', borderRadius: 0 }}
                />
                <Bar dataKey="revenueInr" fill="#293B32" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Category & Channel Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E4E6E3] p-5">
          <h3 className="text-sm font-semibold text-[#1F2421] mb-3">Room Category Performance</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#ECEEEB] text-[#6B706B]">
                  <th className="py-2 font-medium">Category</th>
                  <th className="py-2 font-medium text-right">Confirmed Stays</th>
                  <th className="py-2 font-medium text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2F4F1] tabular-nums">
                {data.categoryPerformance.map((cat) => (
                  <tr key={cat.name}>
                    <td className="py-2.5 text-[#1F2421] font-medium">{cat.name}</td>
                    <td className="py-2.5 text-right text-[#3F4541]">{cat.bookings}</td>
                    <td className="py-2.5 text-right text-[#1F2421]">{formatINR(cat.revenue_paise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-[#E4E6E3] p-5">
          <h3 className="text-sm font-semibold text-[#1F2421] mb-3">Booking Channel Mix</h3>
          {data.channelMix.length === 0 ? (
            <p className="text-xs text-[#6B706B] py-6">
              No active reservations recorded yet. Direct website bookings and manual front-desk reservations will appear
              here automatically.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#ECEEEB] text-[#6B706B]">
                    <th className="py-2 font-medium">Channel</th>
                    <th className="py-2 font-medium text-right">Reservations</th>
                    <th className="py-2 font-medium text-right">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2F4F1] tabular-nums">
                  {data.channelMix.map((ch) => (
                    <tr key={ch.channel}>
                      <td className="py-2.5 capitalize text-[#1F2421] font-medium">{ch.channel.replace('_', ' ')}</td>
                      <td className="py-2.5 text-right text-[#3F4541]">{ch.count}</td>
                      <td className="py-2.5 text-right text-[#1F2421]">{formatINR(ch.revenue_paise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Recent Bookings & Upcoming Arrivals */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E4E6E3] p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-[#1F2421]">Recent Reservations</h3>
            <Link to="/admin/reservations" className="text-xs text-[#293B32] hover:underline inline-flex items-center gap-1">
              Manage all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {data.recentBookings.length === 0 ? (
            <p className="text-xs text-[#6B706B] py-6">
              Zero reservations in database. Create a reservation from the public booking flow or add a manual booking.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#ECEEEB] text-[#6B706B]">
                    <th className="py-2 font-medium">Reference</th>
                    <th className="py-2 font-medium">Guest</th>
                    <th className="py-2 font-medium">Dates</th>
                    <th className="py-2 font-medium">Status</th>
                    <th className="py-2 font-medium text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2F4F1] tabular-nums">
                  {data.recentBookings.map((b) => (
                    <tr key={b.id}>
                      <td className="py-2.5 font-mono text-[11px] text-[#293B32] font-medium">{b.booking_reference}</td>
                      <td className="py-2.5 text-[#1F2421]">{b.guest_name}</td>
                      <td className="py-2.5 text-[#6B706B]">
                        {b.check_in} → {b.check_out}
                      </td>
                      <td className="py-2.5">
                        <StatusChip status={b.status} />
                      </td>
                      <td className="py-2.5 text-right text-[#1F2421] font-medium">{formatINR(b.grand_total_paise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E4E6E3] p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-[#1F2421]">Upcoming Arrivals</h3>
            <Link to="/admin/inventory" className="text-xs text-[#293B32] hover:underline inline-flex items-center gap-1">
              Inventory calendar <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {data.upcomingArrivals.length === 0 ? (
            <p className="text-xs text-[#6B706B] py-6">No upcoming arrivals scheduled from {formatReadableDate(data.today)}.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#ECEEEB] text-[#6B706B]">
                    <th className="py-2 font-medium">Check-in</th>
                    <th className="py-2 font-medium">Guest</th>
                    <th className="py-2 font-medium">Room</th>
                    <th className="py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2F4F1] tabular-nums">
                  {data.upcomingArrivals.map((b) => (
                    <tr key={b.id}>
                      <td className="py-2.5 text-[#1F2421] font-medium">{formatReadableDate(b.check_in)}</td>
                      <td className="py-2.5 text-[#3F4541]">{b.guest_name}</td>
                      <td className="py-2.5 text-[#6B706B]">
                        {b.room_category_name} ×{b.rooms_count}
                      </td>
                      <td className="py-2.5">
                        <StatusChip status={b.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function KpiCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="bg-white border border-[#E4E6E3] p-5">
      <div className="text-[11px] uppercase tracking-[0.12em] text-[#6B706B] font-medium">{label}</div>
      <div className="mt-2 text-2xl font-semibold text-[#1F2421] tabular-nums tracking-tight">{value}</div>
      <div className="mt-1 text-xs text-[#7A7E78] tabular-nums">{sub}</div>
    </div>
  );
}

export function StatusChip({ status }: { status: string }) {
  const styles: Record<string, string> = {
    confirmed: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    partially_paid: 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]',
    completed: 'bg-[#F3F4F6] text-[#374151] border-[#D1D5DB]',
    pending_payment: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
    payment_processing: 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]',
    cancellation_requested: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
    cancelled: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
    payment_failed: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
    refund_pending: 'bg-[#FDF4FF] text-[#86198F] border-[#F5D0FE]',
    refunded: 'bg-[#F3F4F6] text-[#4B5563] border-[#D1D5DB]',
    no_show: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
  };
  const cls = styles[status] || 'bg-[#F7F8F7] text-[#3F4541] border-[#E4E6E3]';
  return (
    <span className={`inline-block px-2 py-0.5 text-[11px] font-medium border capitalize ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}
