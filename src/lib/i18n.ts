// Multilingual-ready dictionary architecture.
// Currently ships with reviewed English copy; additional Hindi, Urdu, and Kashmiri packs
// should be added here only after human review so hospitality policies remain accurate.

export type SupportedLocale = 'en';

export const DICTIONARIES = {
  en: {
    nav: {
      home: 'Home',
      stay: 'Stay',
      offers: 'Offers',
      dining: 'Dining',
      experiences: 'Experiences',
      story: 'Our Story',
      gallery: 'Gallery',
      contact: 'Contact',
      bookNow: 'Book Your Stay',
      manageBooking: 'Manage Booking',
    },
    booking: {
      checkIn: 'Check-in',
      checkOut: 'Check-out',
      adults: 'Adults',
      children: 'Children',
      rooms: 'Rooms',
      search: 'Check Availability',
    },
    labels: {
      visualReference: 'Visual Reference · Replace in Media Library',
      demoRecord: 'Demonstration Record · Editable in Admin',
    },
  },
} as const;

export function getCopy(locale: SupportedLocale = 'en') {
  return DICTIONARIES[locale] ?? DICTIONARIES.en;
}
