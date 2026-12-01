'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';

interface IndonesianDatePickerProps {
  value: string; // Format ISO YYYY-MM-DD
  onChange: (isoDate: string) => void;
  disabled?: boolean;
  placeholder?: string;
  minYear?: number;
  maxYear?: number;
}

const BULAN_INDONESIA = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const HARI_INDONESIA = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export function formatTanggalIndonesia(isoDate?: string | null): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('T')[0].split('-');
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts;
  const monthIndex = parseInt(m, 10) - 1;
  if (monthIndex < 0 || monthIndex > 11) return `${d}/${m}/${y}`;
  return `${d} ${BULAN_INDONESIA[monthIndex]} ${y}`;
}

export default function IndonesianDatePicker({
  value,
  onChange,
  disabled = false,
  placeholder = 'Pilih tanggal',
  minYear = 1950,
  maxYear = new Date().getFullYear() + 5,
}: IndonesianDatePickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const parsedDate = useMemo(() => {
    if (!value) return null;
    const [y, m, d] = value.split('T')[0].split('-').map(Number);
    if (!y || !m || !d) return null;
    return { year: y, month: m - 1, day: d };
  }, [value]);

  const today = new Date();
  const [viewYear, setViewYear] = useState<number>(parsedDate?.year ?? 1995);
  const [viewMonth, setViewMonth] = useState<number>(parsedDate?.month ?? 0);

  useEffect(() => {
    if (parsedDate) {
      setViewYear(parsedDate.year);
      setViewMonth(parsedDate.month);
    }
  }, [parsedDate]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = maxYear; y >= minYear; y--) {
      list.push(y);
    }
    return list;
  }, [minYear, maxYear]);

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (number | null)[] = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= totalDays; d++) {
      cells.push(d);
    }
    return cells;
  }, [viewYear, viewMonth]);

  const handleSelectDay = (day: number) => {
    const mm = String(viewMonth + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    onChange(`${viewYear}-${mm}-${dd}`);
    setOpen(false);
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      if (viewYear > minYear) {
        setViewMonth(11);
        setViewYear((y) => y - 1);
      }
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      if (viewYear < maxYear) {
        setViewMonth(0);
        setViewYear((y) => y + 1);
      }
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition ${
          disabled
            ? 'cursor-not-allowed border-stone-200 bg-stone-100 text-stone-500'
            : 'border-stone-300 bg-white text-stone-900 hover:border-[#B87A68] focus:border-[#B87A68] focus:outline-none focus:ring-2 focus:ring-[#B87A68]/20'
        }`}
      >
        <span className={value ? 'font-medium text-stone-900' : 'text-stone-400'}>
          {value ? formatTanggalIndonesia(value) : placeholder}
        </span>
        <CalendarIcon className="h-4 w-4 text-[#B87A68]" />
      </button>

      {open && !disabled && (
        <div className="absolute left-0 z-50 mt-1.5 w-72 rounded-xl border border-stone-200 bg-white p-3 shadow-xl">
          <div className="mb-2.5 flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="rounded-lg p-1.5 text-stone-600 hover:bg-stone-100"
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-1.5">
              <select
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="rounded-md border border-stone-200 bg-stone-50 px-2 py-1 text-xs font-semibold text-[#3B261D] focus:border-[#B87A68] focus:outline-none"
              >
                {BULAN_INDONESIA.map((nama, idx) => (
                  <option key={nama} value={idx}>
                    {nama}
                  </option>
                ))}
              </select>

              <select
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="rounded-md border border-stone-200 bg-stone-50 px-2 py-1 text-xs font-semibold text-[#3B261D] focus:border-[#B87A68] focus:outline-none"
              >
                {years.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              className="rounded-lg p-1.5 text-stone-600 hover:bg-stone-100"
              aria-label="Bulan berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {HARI_INDONESIA.map((hari) => (
              <div key={hari} className="py-1 text-[11px] font-semibold text-stone-500">
                {hari}
              </div>
            ))}

            {calendarCells.map((day, idx) => {
              if (!day) return <div key={`empty-${idx}`} />;
              const isSelected =
                parsedDate?.year === viewYear &&
                parsedDate?.month === viewMonth &&
                parsedDate?.day === day;
              const isToday =
                today.getFullYear() === viewYear &&
                today.getMonth() === viewMonth &&
                today.getDate() === day;

              return (
                <button
                  key={`day-${day}`}
                  type="button"
                  onClick={() => handleSelectDay(day)}
                  className={`rounded-lg py-1.5 text-xs font-medium transition ${
                    isSelected
                      ? 'bg-[#3B261D] font-bold text-white'
                      : isToday
                      ? 'border border-[#B87A68] text-[#B87A68] hover:bg-[#B87A68]/10'
                      : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}