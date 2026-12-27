import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { problemResponse } from '@/lib/api/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';
import { escapeEmailHtml, sendEmail } from '@/lib/email/send';

export const dynamic = 'force-dynamic';

const ContactSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required.').max(60),
  lastName: z.string().trim().min(1, 'Last name is required.').max(60),
  email: z.string().trim().email('Enter a valid email address.').max(140),
  teamSize: z.enum(['Just me', '2–10 people', '11–50 people', '51–200 people', '200+ people']).default('Just me'),
  location: z.string().trim().min(2).max(80).default('Nigeria'),
  topic: z
    .enum(['General', 'Support', 'Sales & Enterprise', 'Custom Domains', 'API & Partnerships', 'Billing'])
    .default('General'),
  message: z.string().trim().min(10, 'Please share at least a short message (10+ characters).').max(4000),
  agreePrivacy: z.literal(true, {
    errorMap: () => ({ message: 'Please agree to the privacy policy before sending.' }),
  }),
  website: z.string().max(200).optional(), // honeypot
});

// Best-effort sliding-window limiter per client IP (5 messages / 15 min)
const rateBuckets = new Map<string, number[]>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS = 5;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = (rateBuckets.get(ip) || []).filter((ts) => now - ts < WINDOW_MS);
  if (prev.length >= MAX_REQUESTS) {
    rateBuckets.set(ip, prev);
    return true;
  }
  prev.push(now);
  rateBuckets.set(ip, prev);
  if (rateBuckets.size > 500) {
    Array.from(rateBuckets.entries()).forEach(([key, list]) => {
      const active = list.filter((ts) => now - ts < WINDOW_MS);
      if (active.length === 0) rateBuckets.delete(key);
      else rateBuckets.set(key, active);
    });
  }
  return false;
}

export const POST = withProblemHandler('contact POST', async (req: NextRequest) => {
  const raw = await req.json().catch(() => null);
  const parsed = ContactSchema.safeParse(raw);
  if (!parsed.success) {
    return problemResponse({
      code: 'validation_error',
      detail: parsed.error.issues[0]?.message || 'Check your contact form fields.',
    });
  }

  // Silently accept spam honeypot submissions
  if (parsed.data.website && parsed.data.website.trim().length > 0) {
    return NextResponse.json({ ok: true, id: `cnt_hp_${Date.now()}` });
  }

  const clientIp =
    req.headers.get('cf-connecting-ip')?.trim() ||
    req.headers.get('x-real-ip')?.trim() ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown';

  if (clientIp !== 'unknown' && isRateLimited(clientIp)) {
    return problemResponse({
      code: 'rate_limited',
      title: 'Too many messages',
      detail: 'You have sent several messages recently. Please wait a few minutes and try again.',
    });
  }

  const { firstName, lastName, email, teamSize, location, topic, message } = parsed.data;
  const fullName = `${firstName} ${lastName}`.trim();
  const inbox =
    process.env.SUPPORT_EMAIL ||
    process.env.ADMIN_EMAIL ||
    process.env.GMAIL_USER ||
    'hello@dynamicqr.co';

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #11140F; max-width: 600px; line-height: 1.55;">
      <h2 style="margin: 0 0 12px; font-size: 18px;">New DynamicQR Contact Inquiry</h2>
      <p style="margin: 0 0 16px; color: #4B5563; font-size: 13px;">Topic: <strong>${escapeEmailHtml(topic)}</strong> · Team: ${escapeEmailHtml(teamSize)} · Location: ${escapeEmailHtml(location)}</p>
      <table style="border-collapse: collapse; width: 100%; font-size: 13px; margin-bottom: 16px;">
        <tr><td style="padding: 6px 0; color: #6B7280; width: 100px;">Name</td><td style="padding: 6px 0; font-weight: 600;">${escapeEmailHtml(fullName)}</td></tr>
        <tr><td style="padding: 6px 0; color: #6B7280;">Email</td><td style="padding: 6px 0;"><a href="mailto:${escapeEmailHtml(email)}">${escapeEmailHtml(email)}</a></td></tr>
      </table>
      <div style="background: #F7F8F5; border: 1px solid #E5E7EB; border-radius: 10px; padding: 14px; white-space: pre-wrap; font-size: 14px;">${escapeEmailHtml(message)}</div>
    </div>
  `.trim();

  const text = [
    `New DynamicQR Contact Inquiry`,
    `Name: ${fullName}`,
    `Email: ${email}`,
    `Topic: ${topic}`,
    `Team Size: ${teamSize}`,
    `Location: ${location}`,
    '',
    message,
  ].join('\n');

  const dispatch = await sendEmail({
    to: inbox,
    subject: `[Contact · ${topic}] ${fullName}`,
    html,
    text,
    replyTo: email,
  });

  if (!dispatch.success) {
    return problemResponse({
      code: 'internal_error',
      title: 'Unable to send message',
      detail: 'Our mail server could not deliver your message right now. Please try again shortly or email hello@dynamicqr.co.',
    });
  }

  // Send concise non-blocking confirmation receipt to sender
  void sendEmail({
    to: email,
    subject: 'We received your message — DynamicQR',
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #11140F; max-width: 560px; line-height: 1.6;">
        <p style="margin: 0 0 12px;">Hi ${escapeEmailHtml(firstName)},</p>
        <p style="margin: 0 0 12px;">Thanks for reaching out about <strong>${escapeEmailHtml(topic)}</strong>. Our team received your note and typically replies within 24 hours.</p>
        <p style="margin: 0; color: #6B7280; font-size: 12px;">— The DynamicQR Team</p>
      </div>
    `.trim(),
    text: `Hi ${firstName},\n\nThanks for reaching out about ${topic}. Our team received your note and typically replies within 24 hours.\n\n— The DynamicQR Team`,
  }).catch(() => {});

  return NextResponse.json({
    ok: true,
    id: dispatch.id || `cnt_${Date.now()}`,
  });
});
