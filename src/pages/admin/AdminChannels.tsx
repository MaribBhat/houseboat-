import React, { useEffect, useState } from 'react';
import {
  Radio,
  RefreshCw,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type { ChannelConnection } from '../../shared/types';

export default function AdminChannels() {
  const [channels, setChannels] = useState<ChannelConnection[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncingChannel, setSyncingChannel] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const exportUrl = `${window.location.origin}/api/public/ical/dal-lake-gate9.ics`;

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ channels: ChannelConnection[]; logs: any[] }>('/api/admin/channels');
      setChannels(res.channels);
      setLogs(res.logs || []);
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message || 'Failed to load channel connections.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSync = async (channelName: string) => {
    setSyncingChannel(channelName);
    setMessage(null);
    try {
      const res = await apiFetch<{ message: string; importedCount: number }>(
        `/api/admin/channels/${channelName}/sync`,
        { method: 'POST' }
      );
      setMessage({ type: 'ok', text: res.message });
      loadData();
    } catch (err: any) {
      setMessage({ type: 'err', text: err?.message || `Sync failed for ${channelName}` });
    } finally {
      setSyncingChannel(null);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedToken(id);
    setTimeout(() => setCopiedToken(null), 2500);
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#ECEEEB]">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#123F38]">
            <Radio className="w-4 h-4 text-[#B79A65]" />
            <span>OTA Calendar Integration</span>
          </div>
          <h1 className="font-serif text-3xl font-light text-[#1F2421] mt-1">
            Booking.com &amp; Channel Manager
          </h1>
          <p className="text-xs text-[#7A7E78] mt-1">
            Two-way calendar synchronization for THE Bombay Group of House Boat across Booking.com, Airbnb, and direct reservations.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="h-9 px-3.5 border border-[#D5D8D3] text-xs font-medium text-[#1F2421] hover:bg-[#F2F4F1] inline-flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Status</span>
        </button>
      </div>

      {message && (
        <div
          className={`p-3.5 text-xs border ${
            message.type === 'ok'
              ? 'bg-[#123F38]/10 border-[#123F38]/30 text-[#123F38]'
              : 'bg-[#9A3412]/10 border-[#9A3412]/30 text-[#9A3412]'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* iCal Export Section for Booking.com Extranet */}
      <div className="bg-[#FFFFFF] border border-[#ECEEEB] p-6 shadow-sm space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-serif text-xl text-[#123F38] font-medium">Houseboat iCal Export URL</h2>
            <p className="text-xs text-[#7A7E78] leading-relaxed">
              Copy this calendar feed URL and paste it into your <strong>Booking.com Extranet</strong> (Calendar &amp; Pricing → Sync Calendars) or Airbnb calendar settings. This automatically blocks confirmed direct website bookings on external OTAs to prevent double-booking.
            </p>
          </div>
          <span className="px-2.5 py-1 text-[11px] font-medium bg-[#123F38]/10 text-[#123F38] rounded-full border border-[#123F38]/20 shrink-0">
            Live RFC-5545 iCalendar
          </span>
        </div>

        <div className="flex items-center gap-2 bg-[#F7F8F7] border border-[#D5D8D3] p-2.5 text-xs font-mono text-[#1F2421] overflow-x-auto">
          <span className="flex-1 select-all">{exportUrl}</span>
          <button
            type="button"
            onClick={() => copyToClipboard(exportUrl, 'export')}
            className="px-3 py-1 bg-[#123F38] text-white text-xs uppercase tracking-wider hover:bg-[#172B3A] shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copiedToken === 'export' ? <Check className="w-3.5 h-3.5 text-[#B79A65]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedToken === 'export' ? 'Copied' : 'Copy Feed URL'}</span>
          </button>
        </div>
      </div>

      {/* Connected Channels List */}
      <div className="space-y-4">
        <h2 className="font-serif text-xl text-[#1F2421]">Connected Channels</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {channels.map((chan) => (
            <div
              key={chan.id}
              className="bg-[#FFFFFF] border border-[#ECEEEB] p-5 shadow-sm space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm text-[#1F2421]">
                      {chan.display_name}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-medium uppercase tracking-wider ${
                        chan.sync_status === 'synced'
                          ? 'bg-[#25D366]/15 text-[#123F38] border border-[#25D366]/40'
                          : 'bg-[#9A3412]/10 text-[#9A3412]'
                      }`}
                    >
                      {chan.sync_status}
                    </span>
                  </div>
                  <span className="text-xs text-[#7A7E78]">
                    {chan.is_active ? 'Active' : 'Disabled'}
                  </span>
                </div>

                <div className="text-xs space-y-1.5 text-[#6B706B] bg-[#F7F8F7] p-3 border border-[#ECEEEB]">
                  <p>
                    <strong>Last Synchronized:</strong>{' '}
                    {chan.last_sync_at ? new Date(chan.last_sync_at).toLocaleString() : 'Never'}
                  </p>
                  <p className="truncate">
                    <strong>Import iCal:</strong>{' '}
                    {chan.ical_import_url ? chan.ical_import_url : 'No import URL configured'}
                  </p>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between border-t border-[#ECEEEB]">
                <button
                  type="button"
                  disabled={syncingChannel === chan.channel_name}
                  onClick={() => handleSync(chan.channel_name)}
                  className="h-8 px-3 bg-[#123F38] text-white text-xs uppercase tracking-wider hover:bg-[#172B3A] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${syncingChannel === chan.channel_name ? 'animate-spin' : ''}`} />
                  <span>{syncingChannel === chan.channel_name ? 'Syncing…' : 'Sync Now'}</span>
                </button>
                <a
                  href="https://admin.booking.com"
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-[#123F38] hover:text-[#B79A65] inline-flex items-center gap-1"
                >
                  <span>Open Extranet</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Sync Logs */}
      <div className="bg-[#FFFFFF] border border-[#ECEEEB] p-6 shadow-sm space-y-4">
        <h2 className="font-serif text-lg text-[#1F2421]">Recent Calendar Sync Activity</h2>
        {logs.length === 0 ? (
          <p className="text-xs text-[#7A7E78]">No sync activity recorded yet. Click "Sync Now" to trigger a run.</p>
        ) : (
          <div className="divide-y divide-[#ECEEEB] text-xs">
            {logs.slice(0, 8).map((log: any) => (
              <div key={log.id} className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="font-medium text-[#1F2421] capitalize">{log.channel_name}</span> ·{' '}
                  <span className="text-[#6B706B]">{log.action}</span>
                  {log.message && <p className="text-[#7A7E78] text-[11px] mt-0.5">{log.message}</p>}
                </div>
                <div className="text-right text-[#7A7E78]">
                  <span
                    className={`px-1.5 py-0.5 text-[10px] uppercase font-semibold ${
                      log.status === 'success' ? 'text-[#123F38]' : 'text-[#9A3412]'
                    }`}
                  >
                    {log.status}
                  </span>
                  <p className="text-[10px] mt-0.5">{new Date(log.created_at).toLocaleTimeString()}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
