import { Resend } from "resend";

/**
 * Transactional email via Resend. Without RESEND_API_KEY (development),
 * emails are printed to the server console instead — same payloads, zero
 * setup. All emails exist in ar / fr / en and render RTL for Arabic.
 */

const FROM = process.env.EMAIL_FROM || "DzVid <no-reply@dzvid.example>";

export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.log(
      `[email:dev] to=${params.to} subject=${params.subject}\n${params.html}`,
    );
    return;
  }
  const resend = new Resend(apiKey);
  await resend.emails.send({
    from: FROM,
    to: params.to,
    subject: params.subject,
    html: params.html,
  });
}

// ─── Generic branded template ────────────────────────────────────────────────

const LOGO_TEXT = "DzVid";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const STRINGS: Record<
  string,
  { openApp: string; autoSent: string }
> = {
  ar: {
    openApp: "افتح المنصة",
    autoSent: "هذه رسالة تلقائية من منصة DzVid.",
  },
  fr: {
    openApp: "Ouvrir la plateforme",
    autoSent: "Ceci est un message automatique de DzVid.",
  },
  en: {
    openApp: "Open the platform",
    autoSent: "This is an automated message from DzVid.",
  },
};

export function eventEmailHtml(params: {
  locale: string;
  title: string;
  body: string;
  linkUrl?: string;
  ctaLabel?: string;
}): string {
  const locale = ["ar", "fr", "en"].includes(params.locale) ? params.locale : "en";
  const dir = locale === "ar" ? "rtl" : "ltr";
  const s = STRINGS[locale];
  const ctaLabel = params.ctaLabel ?? s.openApp;
  return `<!DOCTYPE html>
<html lang="${locale}" dir="${dir}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f2f7f6;font-family:Segoe UI,Tahoma,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f7f6;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;">
        <tr><td style="background:#0f766e;padding:20px 28px;">
          <span style="font-size:20px;font-weight:800;color:#ffffff;">${LOGO_TEXT}</span>
        </td></tr>
        <tr><td style="padding:28px;">
          <h1 style="margin:0 0 12px;font-size:20px;line-height:1.5;color:#0e1514;">${esc(params.title)}</h1>
          <p style="margin:0;font-size:15px;line-height:1.8;color:#334155;">${esc(params.body)}</p>
          ${
            params.linkUrl
              ? `<p style="margin:24px 0 0;"><a href="${esc(params.linkUrl)}" style="display:inline-block;background:#f97316;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:12px 28px;border-radius:12px;">${esc(ctaLabel)}</a></p>`
              : ""
          }
        </td></tr>
        <tr><td style="padding:18px 28px;background:#ecf4f2;">
          <p style="margin:0;font-size:12px;color:#57686a;">${s.autoSent}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

export async function sendEventEmail(params: {
  to: string;
  locale: string;
  title: string;
  body: string;
  linkUrl?: string;
  ctaLabel?: string;
}): Promise<void> {
  await sendEmail({
    to: params.to,
    subject: params.title,
    html: eventEmailHtml(params),
  });
}

// ─── Verification code ───────────────────────────────────────────────────────

const CODE_STRINGS = {
  ar: {
    subject: "رمز التحقق الخاص بك",
    title: "رمز التحقق من بريدك الإلكتروني",
    body: "استخدم الرمز التالي للتحقّق من بريدك الإلكتروني. الرمز صالح لمدة 15 دقيقة.",
  },
  fr: {
    subject: "Votre code de vérification",
    title: "Vérifiez votre adresse e-mail",
    body: "Utilisez le code suivant pour vérifier votre adresse e-mail. Il est valable 15 minutes.",
  },
  en: {
    subject: "Your verification code",
    title: "Verify your email address",
    body: "Use the following code to verify your email address. It is valid for 15 minutes.",
  },
} as const;

export async function sendVerificationCodeEmail(
  to: string,
  locale: string,
  code: string,
): Promise<void> {
  const l = (["ar", "fr", "en"] as const).includes(locale as "ar")
    ? (locale as "ar" | "fr" | "en")
    : "en";
  const s = CODE_STRINGS[l];
  await sendEmail({
    to,
    subject: s.subject,
    html: eventEmailHtml({
      locale: l,
      title: s.title,
      body: `${s.body}\n\n${code}`,
    }),
  });
}

// ─── Password reset ──────────────────────────────────────────────────────────

const RESET_STRINGS = {
  ar: {
    subject: "إعادة تعيين كلمة المرور",
    title: "إعادة تعيين كلمة المرور",
    body: "اضغط على الزر أدناه لإعادة تعيين كلمة المرور. الرابط صالح لمدة ساعة واحدة، وإن لم تطلب ذلك فتجاهل هذه الرسالة.",
    cta: "إعادة تعيين كلمة المرور",
  },
  fr: {
    subject: "Réinitialisation du mot de passe",
    title: "Réinitialiser votre mot de passe",
    body: "Cliquez sur le bouton ci-dessous pour réinitialiser votre mot de passe. Le lien est valable une heure ; si vous n'êtes pas à l'origine de cette demande, ignorez ce message.",
    cta: "Réinitialiser le mot de passe",
  },
  en: {
    subject: "Password reset",
    title: "Reset your password",
    body: "Click the button below to reset your password. The link is valid for one hour; if you did not request this, ignore this message.",
    cta: "Reset password",
  },
} as const;

export async function sendPasswordResetEmail(
  to: string,
  locale: string,
  resetUrl: string,
): Promise<void> {
  const l = (["ar", "fr", "en"] as const).includes(locale as "ar")
    ? (locale as "ar" | "fr" | "en")
    : "en";
  const s = RESET_STRINGS[l];
  await sendEmail({
    to,
    subject: s.subject,
    html: eventEmailHtml({
      locale: l,
      title: s.title,
      body: s.body,
      linkUrl: resetUrl,
      ctaLabel: s.cta,
    }),
  });
}
