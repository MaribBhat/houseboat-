import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Users, DoorOpen, ArrowRight } from 'lucide-react';
import { addDaysClientISO, countNightsClient, getHotelTodayClientISO } from '../../lib/format';

interface BookingWidgetProps {
  variant?: 'hero' | 'surface';
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialAdults?: number;
  initialChildren?: number;
  initialRooms?: number;
  onSearchSubmit?: (params: {
    checkIn: string;
    checkOut: string;
    adults: number;
    children: number;
    roomsCount: number;
  }) => void;
}

export function BookingWidget({
  variant = 'hero',
  initialCheckIn,
  initialCheckOut,
  initialAdults = 2,
  initialChildren = 0,
  initialRooms = 1,
  onSearchSubmit,
}: BookingWidgetProps) {
  const navigate = useNavigate();
  const today = getHotelTodayClientISO();
  const [checkIn, setCheckIn] = useState(initialCheckIn || addDaysClientISO(today, 2));
  const [checkOut, setCheckOut] = useState(initialCheckOut || addDaysClientISO(today, 4));
  const [adults, setAdults] = useState(initialAdults);
  const [children, setChildren] = useState(initialChildren);
  const [roomsCount, setRoomsCount] = useState(initialRooms);
  const [error, setError] = useState<string | null>(null);

  const nights = countNightsClient(checkIn, checkOut);

  const handleCheckInChange = (val: string) => {
    setCheckIn(val);
    setError(null);
    if (checkOut <= val) {
      setCheckOut(addDaysClientISO(val, 1));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (checkIn < today) {
      setError('Check-in date cannot precede today.');
      return;
    }
    if (checkOut <= checkIn) {
      setError('Check-out must be after check-in.');
      return;
    }
    if (adults < roomsCount) {
      setError('Please include at least 1 adult per room.');
      return;
    }
    setError(null);
    if (onSearchSubmit) {
      onSearchSubmit({ checkIn, checkOut, adults, children, roomsCount });
      return;
    }
    const qs = new URLSearchParams({
      checkIn,
      checkOut,
      adults: String(adults),
      children: String(children),
      rooms: String(roomsCount),
    });
    navigate(`/book?${qs.toString()}`);
  };

  const isHero = variant === 'hero';

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Search room availability"
      className={
        isHero
          ? 'w-full bg-[#172B3A]/82 backdrop-blur-md border border-[#EDE6DA]/20 text-[#F7F3EC] p-4 sm:p-5'
          : 'w-full bg-[#FFFFFF] border border-[#252724]/12 text-[#252724] p-4 sm:p-5'
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
        {/* Check-in */}
        <div className="lg:col-span-3">
          <label
            htmlFor={`bw-checkin-${variant}`}
            className={`flex items-center gap-1.5 text-xs tracking-[0.14em] uppercase mb-1.5 ${
              isHero ? 'text-[#EDE6DA]/75' : 'text-[#77746C]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 text-[#B79A65]" />
            <span>Check-in</span>
          </label>
          <input
            id={`bw-checkin-${variant}`}
            type="date"
            min={today}
            value={checkIn}
            onChange={(e) => handleCheckInChange(e.target.value)}
            required
            className={`w-full h-11 px-3 text-sm tabular-nums border transition-colors ${
              isHero
                ? 'bg-[#172B3A]/80 border-[#EDE6DA]/20 text-[#F7F3EC] [color-scheme:dark]'
                : 'bg-[#F7F3EC] border-[#252724]/15 text-[#252724]'
            }`}
          />
        </div>

        {/* Check-out */}
        <div className="lg:col-span-3">
          <label
            htmlFor={`bw-checkout-${variant}`}
            className={`flex items-center justify-between text-xs tracking-[0.14em] uppercase mb-1.5 ${
              isHero ? 'text-[#EDE6DA]/75' : 'text-[#77746C]'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#B79A65]" />
              <span>Check-out</span>
            </span>
            {nights > 0 && <span className="tabular-nums text-[#B79A65]">{nights} night{nights > 1 ? 's' : ''}</span>}
          </label>
          <input
            id={`bw-checkout-${variant}`}
            type="date"
            min={addDaysClientISO(checkIn, 1)}
            value={checkOut}
            onChange={(e) => {
              setCheckOut(e.target.value);
              setError(null);
            }}
            required
            className={`w-full h-11 px-3 text-sm tabular-nums border transition-colors ${
              isHero
                ? 'bg-[#172B3A]/80 border-[#EDE6DA]/20 text-[#F7F3EC] [color-scheme:dark]'
                : 'bg-[#F7F3EC] border-[#252724]/15 text-[#252724]'
            }`}
          />
        </div>

        {/* Rooms */}
        <div className="lg:col-span-1">
          <label
            htmlFor={`bw-rooms-${variant}`}
            className={`flex items-center gap-1 text-xs tracking-[0.14em] uppercase mb-1.5 ${
              isHero ? 'text-[#EDE6DA]/75' : 'text-[#77746C]'
            }`}
          >
            <DoorOpen className="w-3.5 h-3.5 text-[#B79A65]" />
            <span>Rooms</span>
          </label>
          <select
            id={`bw-rooms-${variant}`}
            value={roomsCount}
            onChange={(e) => {
              const next = Number(e.target.value);
              setRoomsCount(next);
              if (adults < next) setAdults(next);
            }}
            className={`w-full h-11 px-2.5 text-sm tabular-nums border ${
              isHero
                ? 'bg-[#172B3A]/80 border-[#EDE6DA]/20 text-[#F7F3EC]'
                : 'bg-[#F7F3EC] border-[#252724]/15 text-[#252724]'
            }`}
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n} className="text-[#252724] bg-[#F7F3EC]">
                {n}
              </option>
            ))}
          </select>
        </div>

        {/* Adults & Children */}
        <div className="lg:col-span-3 grid grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor={`bw-adults-${variant}`}
              className={`flex items-center gap-1 text-xs tracking-[0.14em] uppercase mb-1.5 ${
                isHero ? 'text-[#EDE6DA]/75' : 'text-[#77746C]'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-[#B79A65]" />
              <span>Adults</span>
            </label>
            <select
              id={`bw-adults-${variant}`}
              value={adults}
              onChange={(e) => setAdults(Number(e.target.value))}
              className={`w-full h-11 px-2.5 text-sm tabular-nums border ${
                isHero
                  ? 'bg-[#172B3A]/80 border-[#EDE6DA]/20 text-[#F7F3EC]'
                  : 'bg-[#F7F3EC] border-[#252724]/15 text-[#252724]'
              }`}
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <option key={n} value={n} className="text-[#252724] bg-[#F7F3EC]">
                  {n} Adult{n > 1 ? 's' : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor={`bw-children-${variant}`}
              className={`block text-xs tracking-[0.14em] uppercase mb-1.5 ${
                isHero ? 'text-[#EDE6DA]/75' : 'text-[#77746C]'
              }`}
            >
              Children
            </label>
            <select
              id={`bw-children-${variant}`}
              value={children}
              onChange={(e) => setChildren(Number(e.target.value))}
              className={`w-full h-11 px-2.5 text-sm tabular-nums border ${
                isHero
                  ? 'bg-[#172B3A]/80 border-[#EDE6DA]/20 text-[#F7F3EC]'
                  : 'bg-[#F7F3EC] border-[#252724]/15 text-[#252724]'
              }`}
            >
              {[0, 1, 2, 3, 4].map((n) => (
                <option key={n} value={n} className="text-[#252724] bg-[#F7F3EC]">
                  {n} Child{n === 1 ? '' : 'ren'}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Submit */}
        <div className="lg:col-span-2">
          <button
            type="submit"
            className={`w-full h-11 px-4 text-xs font-medium tracking-[0.14em] uppercase flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
              isHero
                ? 'bg-[#B79A65] text-[#172B3A] hover:bg-[#C9AC77]'
                : 'bg-[#123F38] text-[#F7F3EC] hover:bg-[#172B3A]'
            }`}
          >
            <span>Check Rates</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-xs text-[#F4B8A8] sm:text-sm">
          {error}
        </p>
      )}
    </form>
  );
}
