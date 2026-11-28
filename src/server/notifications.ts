import type Database from 'better-sqlite3';

export interface NotificationResult {
  channel: 'email' | 'whatsapp';
  status: 'sent' | 'not_configured' | 'failed';
  detail: string;
}

/**
 * Notification service abstraction.
 * Never claims an email or WhatsApp message was delivered unless the configured provider confirms delivery.
 */
export async function sendBookingNotification(
  db: Database.Database,
  params: {
    bookingId?: number | null;
    channel: 'email' | 'whatsapp';
    recipient: string;
    template: string;
    subject: string;
    bodyText: string;
  }
): Promise<NotificationResult> {
  let result: NotificationResult;

  if (params.channel === 'email') {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const fromAddr = process.env.EMAIL_FROM?.trim() || 'reservations@kashmirhotel.example';

    if (!apiKey) {
      result = {
        channel: 'email',
        status: 'not_configured',
        detail: 'Email provider (RESEND_API_KEY) is not configured. Notification logged for staff follow-up.',
      };
    } else {
      try {
        const resp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromAddr,
            to: [params.recipient],
            subject: params.subject,
            text: params.bodyText,
          }),
        });
        if (!resp.ok) {
          const text = await resp.text();
          result = { channel: 'email', status: 'failed', detail: `Provider rejected request (${resp.status}): ${text}` };
        } else {
          const json = (await resp.json()) as { id?: string };
          result = { channel: 'email', status: 'sent', detail: `Delivered via Resend (id: ${json.id ?? 'ok'})` };
        }
      } catch (err: any) {
        result = { channel: 'email', status: 'failed', detail: err?.message || 'Network error calling email provider' };
      }
    }
  } else {
    const token = process.env.WHATSAPP_CLOUD_TOKEN?.trim();
    const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
    if (!token || !phoneId) {
      result = {
        channel: 'whatsapp',
        status: 'not_configured',
        detail: 'WhatsApp Business Cloud API credentials are not configured.',
      };
    } else {
      try {
        const resp = await fetch(`https://graph.facebook.com/v20.0/${phoneId}/messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: params.recipient.replace(/[^0-9]/g, ''),
            type: 'text',
            text: { body: params.bodyText },
          }),
        });
        if (!resp.ok) {
          const text = await resp.text();
          result = { channel: 'whatsapp', status: 'failed', detail: `WhatsApp API error (${resp.status}): ${text}` };
        } else {
          result = { channel: 'whatsapp', status: 'sent', detail: 'Delivered via WhatsApp Business Cloud API' };
        }
      } catch (err: any) {
        result = { channel: 'whatsapp', status: 'failed', detail: err?.message || 'WhatsApp network failure' };
      }
    }
  }

  db.prepare(
    `INSERT INTO notification_logs (booking_id, channel, recipient, template, subject, status, provider_response)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    params.bookingId ?? null,
    params.channel,
    params.recipient,
    params.template,
    params.subject,
    result.status,
    result.detail
  );

  return result;
}
