import { GoogleGenAI } from '@google/genai';
import type Database from 'better-sqlite3';
import { getSettings, hydrateRoomCategory, searchAvailability } from './bookingEngine.ts';
import { getHotelTodayISO, addDaysISO } from './pricing.ts';

function formatInr(paise: number): string {
  return `INR ${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

/**
 * Builds a strictly grounded context snapshot from the hotel's live SQLite CMS & inventory.
 */
function buildGroundedHotelContext(db: Database.Database, dates?: { checkIn?: string; checkOut?: string; adults?: number }) {
  const settings = getSettings(db);
  const rooms = (db.prepare(`SELECT * FROM room_categories WHERE status = 'active'`).all() as any[]).map(hydrateRoomCategory);
  const ratePlans = db.prepare(`SELECT name, meal_inclusion, cancellation_policy FROM rate_plans WHERE is_active = 1`).all();
  const dining = db.prepare(`SELECT category, name, meal_period, price_paise, is_demo FROM dining_menus WHERE is_available = 1 LIMIT 20`).all();
  const experiences = db.prepare(`SELECT title, category, duration, location, availability_note, is_demo FROM experiences WHERE status = 'published'`).all();
  const faqs = db.prepare(`SELECT question, answer FROM faqs WHERE is_published = 1`).all();
  const knowledge = db.prepare(`SELECT topic, content FROM concierge_knowledge WHERE is_verified = 1`).all();

  let liveAvailabilitySummary: unknown = null;
  if (dates?.checkIn && dates?.checkOut) {
    try {
      const avail = searchAvailability(db, {
        checkIn: dates.checkIn,
        checkOut: dates.checkOut,
        roomsCount: 1,
        adults: dates.adults || 2,
        children: 0,
      });
      liveAvailabilitySummary = {
        checkIn: avail.checkIn,
        checkOut: avail.checkOut,
        nights: avail.nights,
        rooms: avail.options.map((o) => ({
          name: o.category.name,
          availableRooms: o.minAvailableRooms,
          isDemoRecord: Boolean(o.category.is_demo),
          lowestTotal:
            o.ratePlans.find((r) => r.pricing)?.pricing
              ? formatInr(o.ratePlans.find((r) => r.pricing)!.pricing!.grand_total_paise)
              : 'Not configured / Unavailable',
        })),
      };
    } catch (err: any) {
      liveAvailabilitySummary = { error: err.message };
    }
  }

  return {
    hotelTodayIST: getHotelTodayISO(settings.timezone || 'Asia/Kolkata'),
    hotel: {
      name: settings.hotel_name,
      location: settings.location_label,
      address: settings.address,
      phone: settings.phone,
      email: settings.email,
      whatsapp: settings.whatsapp,
      checkInTime: settings.check_in_time,
      checkOutTime: settings.check_out_time,
      airportTransferInfo: settings.airport_transfer_info,
    },
    rooms: rooms.map((r) => ({
      name: r.name,
      slug: r.slug,
      sizeSqm: r.size_sqm,
      maxAdults: r.max_adults,
      maxChildren: r.max_children,
      bedConfiguration: r.bed_configuration,
      baseRate: r.base_rate_paise > 0 ? formatInr(r.base_rate_paise) : 'Not configured yet',
      amenities: r.amenities,
      isSampleData: Boolean(r.is_demo),
    })),
    ratePlans,
    dining,
    experiences,
    faqs,
    verifiedKnowledge: knowledge,
    liveAvailabilityQuery: liveAvailabilitySummary,
  };
}

export async function answerConciergeMessage(
  db: Database.Database,
  params: {
    message: string;
    history?: Array<{ role: 'user' | 'assistant'; text: string }>;
    checkIn?: string;
    checkOut?: string;
    adults?: number;
  }
): Promise<{
  reply: string;
  mode: 'gemini' | 'grounded_fallback';
  availabilityChecked: boolean;
}> {
  // Detect optional YYYY-MM-DD dates in user message if not passed explicitly
  const dateMatches = params.message.match(/\d{4}-\d{2}-\d{2}/g);
  const checkIn = params.checkIn || dateMatches?.[0];
  const checkOut = params.checkOut || dateMatches?.[1] || (checkIn ? addDaysISO(checkIn, 1) : undefined);

  const context = buildGroundedHotelContext(db, checkIn ? { checkIn, checkOut, adults: params.adults } : undefined);

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    // Honest deterministic grounded concierge response when GEMINI_API_KEY is not configured
    return {
      reply: buildDeterministicGroundedReply(params.message, context),
      mode: 'grounded_fallback',
      availabilityChecked: Boolean(context.liveAvailabilityQuery),
    };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const systemInstruction = `You are the warm, refined digital Guest Concierge for ${context.hotel.name} in Srinagar, Jammu & Kashmir.
STRICT ACCURACY RULES:
1. Rely EXCLUSIVELY on the verified hotel data provided in JSON below.
2. NEVER invent room availability, prices, distances, facilities, special offers, policies, or booking confirmations.
3. If room or menu items are marked isSampleData/is_demo, mention gently that sample demonstration rates/details are currently shown until finalized by hotel management.
4. NEVER claim you have created, confirmed, modified, or cancelled a reservation. Always guide guests to the Direct Booking Engine (/book) or Manage Booking (/manage-booking) or reception staff (${context.hotel.phone}, ${context.hotel.email}).
5. Keep replies concise, calm, courteous, and practical (2–4 short sentences unless listing verified room options).

VERIFIED HOTEL CONTEXT:
${JSON.stringify(context)}`;

    const conversation = (params.history ?? []).slice(-6).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.text }],
    }));

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [
        ...conversation,
        { role: 'user', parts: [{ text: params.message }] },
      ],
      config: {
        systemInstruction,
      },
    });

    const text = response.text?.trim();
    if (!text) {
      throw new Error('Empty response from Gemini concierge');
    }

    return {
      reply: text,
      mode: 'gemini',
      availabilityChecked: Boolean(context.liveAvailabilityQuery),
    };
  } catch (err) {
    console.error('Gemini concierge error, falling back to grounded responder:', err);
    return {
      reply: buildDeterministicGroundedReply(params.message, context),
      mode: 'grounded_fallback',
      availabilityChecked: Boolean(context.liveAvailabilityQuery),
    };
  }
}

function buildDeterministicGroundedReply(message: string, ctx: ReturnType<typeof buildGroundedHotelContext>): string {
  const q = message.toLowerCase();
  if (ctx.liveAvailabilityQuery && !(ctx.liveAvailabilityQuery as any).error) {
    const av = ctx.liveAvailabilityQuery as any;
    const summary = av.rooms
      .map((r: any) => `• ${r.name}: ${r.availableRooms} available (${r.lowestTotal})`)
      .join('\n');
    return `Here is our live availability for ${av.checkIn} to ${av.checkOut} (${av.nights} night(s)):\n${summary}\n\nTo reserve with a live room hold, please continue in our Book Your Stay page.`;
  }
  if (q.includes('check-in') || q.includes('check in') || q.includes('check-out') || q.includes('time')) {
    return `Check-in at ${ctx.hotel.name} begins at ${ctx.hotel.checkInTime} IST and check-out is until ${ctx.hotel.checkOutTime} IST. Early check-in or late check-out can be requested as a preference during booking and is subject to front-desk availability.`;
  }
  if (q.includes('room') || q.includes('suite') || q.includes('price') || q.includes('rate')) {
    if (ctx.rooms.length === 0) {
      return `Room categories are currently being configured by hotel management. Please contact our front desk at ${ctx.hotel.email} or ${ctx.hotel.phone} for assistance.`;
    }
    const lines = ctx.rooms.map((r) => `• ${r.name} (${r.sizeSqm} m², ${r.bedConfiguration}) — from ${r.baseRate}/night`).join('\n');
    return `Currently published room categories at ${ctx.hotel.name}:\n${lines}\n\nFor exact nightly totals for your dates, use the Availability Search bar or enter check-in and check-out dates (YYYY-MM-DD).`;
  }
  if (q.includes('airport') || q.includes('transfer') || q.includes('location') || q.includes('address')) {
    return `${ctx.hotel.airportTransferInfo} Current location record: ${ctx.hotel.address}. For exact pickup coordination, please reach reception at ${ctx.hotel.phone}.`;
  }
  if (q.includes('dining') || q.includes('breakfast') || q.includes('food') || q.includes('restaurant')) {
    return `Our dining room offers Kashmiri specialties and daily breakfast. You can view the current published menu and submit a table request on the Dining page, or speak directly with our team at ${ctx.hotel.phone}.`;
  }
  if (q.includes('cancel') || q.includes('modify') || q.includes('change booking')) {
    return `I cannot directly modify or cancel reservations through chat. Please visit the Manage Booking page with your booking reference and email to submit a cancellation or modification request, or contact our reception team at ${ctx.hotel.email}.`;
  }
  return `Welcome to ${ctx.hotel.name} in Srinagar. I can assist with verified room categories, check-in (${ctx.hotel.checkInTime} IST) & check-out (${ctx.hotel.checkOutTime} IST) policies, dining, Srinagar experiences, or live availability if you share your dates (YYYY-MM-DD). For bespoke requests, our reception team is available at ${ctx.hotel.phone} or ${ctx.hotel.email}.`;
}
