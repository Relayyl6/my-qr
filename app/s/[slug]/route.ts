import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { APP_URL } from "@/lib/config";
import { recordMicroSaasScan } from "@/lib/analytics/microSaasScan";
import { getCurrentUser, isPlatformAdminEmail } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const item = await prisma.microSaasItem.findUnique({
      where: { type_slug: { type: "shortener", slug } },
    });

    if (!item) {
      return NextResponse.redirect(new URL("/?error=link_not_found", req.url));
    }

    let isOwnerDraftPreview = false;
    if (!item.active) {
      const viewer = await getCurrentUser().catch(() => null);
      const canPreview = Boolean(
        viewer && (viewer.id === item.userId || isPlatformAdminEmail(viewer.email))
      );
      if (!canPreview) {
        return NextResponse.redirect(new URL("/preview-required", req.url));
      }
      isOwnerDraftPreview = true;
    }

    const spec = (item.spec as any) || {};

    // 1. Expiration Date Check
    if (spec.expiresAt) {
      const expirationDate = new Date(spec.expiresAt);
      if (!isNaN(expirationDate.getTime()) && expirationDate < new Date()) {
        return new NextResponse(
          `<!DOCTYPE html>
          <html lang="en">
            <head><meta charset="utf-8" /><title>Link Expired — DynamicQR</title><meta name="viewport" content="width=device-width, initial-scale=1.0"/></head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; background: #080907; color: #EEF0EA; margin: 0; padding: 20px; text-align: center;">
              <div style="max-width: 400px; width: 100%; padding: 32px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.1); border-radius: 20px;">
                <div style="width: 48px; height: 48px; margin: 0 auto 16px; border-radius: 14px; background: rgba(245,158,11,0.12); border: 1px solid rgba(245,158,11,0.28); display: flex; align-items: center; justify-content: center; color: #FBBF24;">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                </div>
                <h2 style="font-size: 19px; font-weight: 700; margin: 0 0 8px;">This Link Has Expired</h2>
                <p style="font-size: 13px; color: rgba(238,240,234,0.62); line-height: 1.5; margin: 0 0 22px;">The link creator set an expiration date that has passed.</p>
                <a href="${APP_URL}" style="display: inline-block; padding: 10px 20px; background: #00E9A3; color: #05120C; text-decoration: none; border-radius: 10px; font-size: 13px; font-weight: 700;">Return to DynamicQR</a>
              </div>
            </body>
          </html>`,
          { status: 410, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      }
    }

    // 2. Click Limit Check
    if (spec.maxClicks && Number(spec.maxClicks) > 0) {
      if (item.scansCount >= Number(spec.maxClicks)) {
        return new NextResponse(
          `<!DOCTYPE html>
          <html lang="en">
            <head><meta charset="utf-8" /><title>Click Limit Reached — DynamicQR</title><meta name="viewport" content="width=device-width, initial-scale=1.0"/></head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; background: #080907; color: #EEF0EA; margin: 0; padding: 20px; text-align: center;">
              <div style="max-width: 400px; width: 100%; padding: 32px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.1); border-radius: 20px;">
                <div style="width: 48px; height: 48px; margin: 0 auto 16px; border-radius: 14px; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.14); display: flex; align-items: center; justify-content: center; color: #EEF0EA;">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                </div>
                <h2 style="font-size: 19px; font-weight: 700; margin: 0 0 8px;">Link Limit Reached</h2>
                <p style="font-size: 13px; color: rgba(238,240,234,0.62); line-height: 1.5; margin: 0 0 22px;">This short link has reached its maximum allocated click limit (${Number(spec.maxClicks)}).</p>
                <a href="${APP_URL}" style="display: inline-block; padding: 10px 20px; background: #00E9A3; color: #05120C; text-decoration: none; border-radius: 10px; font-size: 13px; font-weight: 700;">Return to DynamicQR</a>
              </div>
            </body>
          </html>`,
          { status: 403, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      }
    }

    // 3. Password / PIN Protection Check (constant-time compare)
    if (spec.password && String(spec.password).trim()) {
      const providedPass = req.nextUrl.searchParams.get("pin") || req.nextUrl.searchParams.get("password") || "";
      const expectedPass = String(spec.password).trim();
      const a = Buffer.from(providedPass);
      const b = Buffer.from(expectedPass);
      const passMatch = a.length === b.length && crypto.timingSafeEqual(a, b);
      if (!passMatch) {
        return new NextResponse(
          `<!DOCTYPE html>
          <html lang="en">
            <head><meta charset="utf-8" /><title>Protected Link — DynamicQR</title><meta name="viewport" content="width=device-width, initial-scale=1.0"/></head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; background: #080907; color: #EEF0EA; margin: 0; padding: 20px;">
              <form method="GET" action="" style="max-width: 380px; width: 100%; padding: 32px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.1); border-radius: 20px; text-align: center;">
                <div style="width: 48px; height: 48px; margin: 0 auto 16px; border-radius: 14px; background: rgba(0,233,163,0.12); border: 1px solid rgba(0,233,163,0.28); display: flex; align-items: center; justify-content: center; color: #00E9A3;">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/><circle cx="12" cy="16" r="1"/></svg>
                </div>
                <h2 style="font-size: 18px; font-weight: 700; margin: 0 0 6px;">Passcode Required</h2>
                <p style="font-size: 12.5px; color: rgba(238,240,234,0.62); margin: 0 0 20px;">This link is protected. Enter the PIN or passcode to proceed.</p>
                ${providedPass ? '<p style="color: #f87171; font-size: 12px; margin: 0 0 12px;">Incorrect passcode. Please try again.</p>' : ''}
                <input type="password" name="pin" placeholder="Enter PIN or Passcode" required style="width: 100%; padding: 12px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.18); background: rgba(255,255,255,0.06); color: #fff; font-size: 14px; text-align: center; box-sizing: border-box; margin-bottom: 14px; outline: none;"/>
                <button type="submit" style="width: 100%; padding: 12px; background: #00E9A3; color: #05120C; border: none; border-radius: 10px; font-size: 14px; font-weight: 700; cursor: pointer;">Unlock &amp; Continue &rarr;</button>
              </form>
            </body>
          </html>`,
          { status: 401, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      }
    }

    let target = String(spec.destinationUrl || APP_URL).trim();

    // Reject non-http(s) protocols (e.g., javascript:, data:)
    try {
      const parsedTarget = new URL(target);
      if (parsedTarget.protocol !== "http:" && parsedTarget.protocol !== "https:") {
        target = APP_URL;
      }
    } catch {
      target = APP_URL;
    }

    // Guard against self-redirect loops (both /s/:slug and root /:slug)
    const appHost = (() => {
      try {
        return new URL(APP_URL).hostname.toLowerCase();
      } catch {
        return '';
      }
    })();
    const isSelfRedirectUrl = (candidate: string): boolean => {
      try {
        const targetUrl = new URL(candidate);
        const reqUrl = new URL(req.url);
        const targetHost = targetUrl.hostname.toLowerCase().replace(/\.+$/, '');
        const isOurHost =
          targetHost === reqUrl.hostname.toLowerCase() || (Boolean(appHost) && targetHost === appHost);
        return (
          isOurHost &&
          (targetUrl.pathname === `/s/${slug}` ||
            targetUrl.pathname === `/s/${slug}/` ||
            targetUrl.pathname === `/${slug}` ||
            targetUrl.pathname === `/${slug}/`)
        );
      } catch {
        return false;
      }
    };
    if (isSelfRedirectUrl(target)) {
      return NextResponse.redirect(new URL("/?error=self_redirect_prevented", req.url));
    }

    // Ignore HEAD requests for accounting
    if (req.method === 'HEAD') {
      return new NextResponse(null, { status: 200 });
    }

    // Record click/scan telemetry (awaited so serverless never drops it; ignores bots & prefetches)
    const userAgent = (req.headers.get("user-agent") || "").toLowerCase();
    const isCrawler = /bot|crawler|spider|crawling|facebookexternalhit|twitterbot|whatsapp|telegrambot|slackbot|linkedinbot|discordbot|applebot|googlebot|bingbot|yahoo|duckduckbot|baiduspider|yandex/i.test(userAgent);
    if (!isOwnerDraftPreview) {
      await recordMicroSaasScan(
        item,
        req.headers,
        req.nextUrl.searchParams.get('preview') === 'true'
      ).catch(() => {});
    }

    // 4. Device OS Conditional Routing
    const isIos = /iphone|ipad|ipod/.test(userAgent);
    const isAndroid = /android/.test(userAgent);

    if (isIos && spec.iosUrl) {
      try {
        const u = new URL(String(spec.iosUrl));
        if ((u.protocol === "http:" || u.protocol === "https:") && !isSelfRedirectUrl(u.toString())) target = u.toString();
      } catch {}
    } else if (isAndroid && spec.androidUrl) {
      try {
        const u = new URL(String(spec.androidUrl));
        if ((u.protocol === "http:" || u.protocol === "https:") && !isSelfRedirectUrl(u.toString())) target = u.toString();
      } catch {}
    }

    // 5. UTM Parameter Injection
    try {
      const urlObj = new URL(target);
      if (spec.utmSource) urlObj.searchParams.set("utm_source", spec.utmSource);
      if (spec.utmMedium) urlObj.searchParams.set("utm_medium", spec.utmMedium);
      if (spec.utmCampaign) urlObj.searchParams.set("utm_campaign", spec.utmCampaign);
      if (spec.utmTerm) urlObj.searchParams.set("utm_term", spec.utmTerm);
      if (spec.utmContent) urlObj.searchParams.set("utm_content", spec.utmContent);
      target = urlObj.toString();
    } catch (e) {
      // If URL parsing fails, continue with base target
    }

    // 6. Social Media Crawler OpenGraph Unfurl
    const ogTitle = spec.ogTitle || item.title || "DynamicQR Short Link";
    const ogDesc = spec.ogDescription || `Visit link on DynamicQR: ${target}`;
    const ogImage = spec.ogImage || "";

    if (isCrawler || (spec.ogTitle && req.nextUrl.searchParams.get('preview') === 'true')) {
      const escapeHtml = (value: unknown) =>
        String(value ?? '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');

      const safeOgImage = (() => {
        if (!ogImage) return '';
        try {
          const parsed = new URL(String(ogImage));
          return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : '';
        } catch {
          return '';
        }
      })();

      const escapedTitle = escapeHtml(ogTitle);
      const escapedDesc = escapeHtml(ogDesc);
      const escapedImage = escapeHtml(safeOgImage);
      const escapedReqUrl = escapeHtml(req.url);
      const safeTarget = escapeHtml(target);

      return new NextResponse(
        `<!DOCTYPE html>
        <html lang="en">
          <head>
            <meta charset="utf-8" />
            <title>${escapedTitle}</title>
            <meta name="description" content="${escapedDesc}" />
            <meta property="og:type" content="website" />
            <meta property="og:title" content="${escapedTitle}" />
            <meta property="og:description" content="${escapedDesc}" />
            ${safeOgImage ? `<meta property="og:image" content="${escapedImage}" />` : ''}
            <meta property="og:url" content="${escapedReqUrl}" />
            <meta name="twitter:card" content="summary_large_image" />
            <meta name="twitter:title" content="${escapedTitle}" />
            <meta name="twitter:description" content="${escapedDesc}" />
            ${safeOgImage ? `<meta name="twitter:image" content="${escapedImage}" />` : ''}
            <meta http-equiv="refresh" content="0;url=${safeTarget}" />
          </head>
          <body style="font-family: sans-serif; background: #0c0f0d; color: #fff; padding: 40px; text-align: center;">
            <p>Redirecting to <a href="${safeTarget}" style="color: #10b981;">${safeTarget}</a>...</p>
            <script>window.location.replace(${JSON.stringify(target).replace(/</g, '\\u003c')});</script>
          </body>
        </html>`,
        {
          status: 200,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-cache, no-store',
          },
        }
      );
    }

    const redirectResponse = NextResponse.redirect(target, { status: 307 });
    redirectResponse.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    return redirectResponse;
  } catch (err) {
    return NextResponse.redirect(new URL("/", req.url));
  }
}
