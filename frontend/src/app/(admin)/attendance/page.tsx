"use client";
import { getAuthToken } from '@/api/client';

import { useEffect, useState } from 'react';
import { Clock, CalendarX } from 'lucide-react';
import { DataPageHeader } from '@/components/DataPageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { FormRatingBadge } from '@/components/FormRatingBadge';

interface AttendanceRecord {
  employee_id: string;
  employee_name: string;
  punch_in_time: string;
  punch_out_time: string;
  gps_lat: number | null;
  gps_lng: number | null;
}

function formatTime(timeStr: string): string {
  if (!timeStr) return '—';
  try {
    const d = new Date(timeStr);
    return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
  } catch {
    return timeStr.slice(11, 16) || '—';
  }
}

function calcHours(punchIn: string, punchOut: string): string {
  if (!punchIn || !punchOut) return '—';
  try {
    const inMs = new Date(punchIn).getTime();
    const outMs = new Date(punchOut).getTime();
    const diff = (outMs - inMs) / 1000 / 60;
    if (isNaN(diff) || diff < 0) return '—';
    const h = Math.floor(diff / 60);
    const m = Math.round(diff % 60);
    return `${h}h ${m}m`;
  } catch {
    return '—';
  }
}

export default function AttendancePage() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchFailed, setFetchFailed] = useState(false);

  useEffect(() => {
    const token = (getAuthToken() || '');
    const headers = {
      'Authorization': `Bearer ${token}`,
    };

    fetch('/api/attendance/today', { headers })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(data => {
        setRecords(Array.isArray(data) ? data : (data.items || data.results || []));
      })
      .catch(() => {
        setFetchFailed(true);
        setRecords([]);
      })
      .finally(() => setLoading(false));
  }, []);

  const activePunchIns = records.filter(r => r.punch_in_time && !r.punch_out_time).length;

  return (
    <div className="animate-fade-in pb-16">
      <DataPageHeader
        title="Workforce Tracking"
        description="Real-time attendance for today"
        actions={
          <div className="flex items-center gap-2">
            <FormRatingBadge context="attendance" />
            {!loading && !fetchFailed && (
              <StatusBadge status="Active" variant="success" className="text-xs px-3 py-1" />
            )}
          </div>
        }
      />

      {/* Active punch-ins count pill */}
      {!loading && !fetchFailed && (
        <div className="flex items-center gap-2 mb-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {activePunchIns} Currently Punched In
          </span>
        </div>
      )}

      {fetchFailed && records.length === 0 && (
        <div className="card flex flex-col items-center justify-center py-16 gap-3 text-center">
          <CalendarX size={40} className="text-muted-foreground/40" />
          <p className="text-sm font-medium text-foreground">Attendance Data Unavailable</p>
          <p className="text-sm text-muted-foreground max-w-sm">
            The attendance endpoint is currently inactive or you don't have the necessary permissions. Please check with your administrator.
          </p>
        </div>
      )}

      {!fetchFailed && (
        <div className="card overflow-hidden p-0">
          {loading ? (
            <div className="p-6 space-y-2">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="skeleton h-10 w-full" />
              ))}
            </div>
          ) : records.length === 0 ? (
            <EmptyState
              icon={<Clock size={40} />}
              title="No Punches Today"
              description="There are no attendance records logged for today yet. Employees can clock in via the mobile app or terminal."
            />
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Punch In</th>
                  <th>Punch Out</th>
                  <th>Hours</th>
                  <th>Location</th>
                </tr>
              </thead>
              <tbody>
                {records.map(r => (
                  <tr key={r.employee_id}>
                    <td className="font-medium">{r.employee_name}</td>
                    <td>
                      {r.punch_in_time ? (
                        <span className="text-emerald-400 font-semibold">{formatTime(r.punch_in_time)}</span>
                      ) : '—'}
                    </td>
                    <td>
                      {r.punch_out_time ? (
                        <span className="text-red-400 font-semibold">{formatTime(r.punch_out_time)}</span>
                      ) : '—'}
                    </td>
                    <td className="tabular-nums">{calcHours(r.punch_in_time, r.punch_out_time)}</td>
                    <td className="text-muted-foreground text-sm">
                      {r.gps_lat != null && r.gps_lng != null
                        ? `${Number(r.gps_lat).toFixed(4)}, ${Number(r.gps_lng).toFixed(4)}`
                        : 'GPS not available'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
