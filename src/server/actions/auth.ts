"use server";

import { createHash, randomBytes, randomInt } from "crypto";
import { headers } from "next/headers";
import { getLocale } from "next-intl/server";
import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";

import { db } from "@/server/db";
import { auth, signIn, signOut } from "@/server/auth";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { sendPasswordResetEmail, sendVerificationCodeEmail } from "@/server/emails";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "@/lib/schemas";
import { fail, success, zodError, type ActionResult } from "./helpers";

/**
 * Auth server actions. Passwords are bcrypt-hashed; verification codes are
 * 6-digit numbers stored as SHA-256 hashes with a 15-minute expiry and
 * single-use semantics. Reset tokens are 64-hex-char strings, hashed at rest.
 */

const CODE_TTL_MS = 15 * 60 * 1000;
const RESET_TTL_MS = 60 * 60 * 1000;

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

async function issueVerificationCode(userId: string, email: string, locale: string) {
  // Invalidate previous codes, then issue a fresh one.
  await db.emailVerificationCode.updateMany({
    where: { userId, usedAt: null },
    data: { usedAt: new Date() },
  });
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.emailVerificationCode.create({
    data: {
      userId,
      codeHash: sha256(code),
      expiresAt: new Date(Date.now() + CODE_TTL_MS),
    },
  });
  await sendVerificationCodeEmail(email, locale, code);
}

export async function registerAction(
  input: unknown,
  locale: string,
): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));

  const ip = clientIp(await headers());
  if (!rateLimit(`register:${ip}`, 5, 3600_000).ok) {
    return fail("form.errors.tooManyAttempts");
  }

  const { email, password, role } = parsed.data;
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) return fail("form.errors.emailTaken");

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await db.user.create({
    data: { email, passwordHash, role, locale },
  });

  await issueVerificationCode(user.id, user.email, user.locale);
  return success();
}

export async function resendVerificationCodeAction(
  email: string,
): Promise<ActionResult> {
  const ip = clientIp(await headers());
  if (!rateLimit(`resend:${ip}:${email}`, 3, 600_000).ok) {
    return fail("form.errors.tooManyAttempts");
  }
  const user = await db.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!user || user.emailVerifiedAt) return success();
  await issueVerificationCode(user.id, user.email, user.locale);
  return success();
}

export async function verifyEmailAction(input: unknown): Promise<ActionResult> {
  const parsed = verifyEmailSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));

  const { email, code } = parsed.data;
  const ip = clientIp(await headers());
  if (!rateLimit(`verify:${ip}:${email}`, 10, 600_000).ok) {
    return fail("form.errors.tooManyAttempts");
  }

  const user = await db.user.findUnique({ where: { email } });
  if (!user) return fail("form.errors.invalidCode");
  if (user.emailVerifiedAt) return success();

  const candidate = await db.emailVerificationCode.findFirst({
    where: { userId: user.id, usedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { expiresAt: "desc" },
  });
  if (!candidate || candidate.codeHash !== sha256(code)) {
    return fail("form.errors.invalidCode");
  }

  await db.$transaction([
    db.emailVerificationCode.update({
      where: { id: candidate.id },
      data: { usedAt: new Date() },
    }),
    db.user.update({
      where: { id: user.id },
      data: { emailVerifiedAt: new Date() },
    }),
  ]);
  return success();
}

export async function loginAction(
  input: unknown,
): Promise<ActionResult<{ redirect: string }>> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));

  const { email, password } = parsed.data;
  const ip = clientIp(await headers());
  if (!rateLimit(`login:${ip}:${email}`, 8, 900_000).ok) {
    return fail("form.errors.tooManyAttempts");
  }

  const user = await db.user.findUnique({ where: { email } });
  if (!user) return fail("form.errors.invalidCredentials");
  if (user.status === "SUSPENDED") return fail("form.errors.accountSuspended");
  if (!user.emailVerifiedAt) return fail("form.errors.emailNotVerified");

  const passwordOk = await bcrypt.compare(password, user.passwordHash);
  if (!passwordOk) return fail("form.errors.invalidCredentials");

  try {
    await signIn("credentials", { email, password, redirectTo: undefined });
  } catch (err) {
    if (err instanceof AuthError) return fail("form.errors.invalidCredentials");
    // redirect() throws NEXT_REDIRECT — swallow it, it means success.
    if (!(err instanceof Error && err.message === "NEXT_REDIRECT")) throw err;
  }

  // Where to go after login: onboarding when the profile is missing.
  const profile =
    user.role === "CREATOR"
      ? await db.creatorProfile.findUnique({ where: { userId: user.id } })
      : user.role === "BRAND"
        ? await db.brandProfile.findUnique({ where: { userId: user.id } })
        : null;
  const locale = user.locale || (await getLocale());
  const home =
    user.role === "ADMIN"
      ? "admin"
      : user.role === "BRAND"
        ? profile
          ? "brand"
          : "brand/onboarding"
        : profile
          ? "creator"
          : "creator/onboarding";
  return success({ redirect: `/${locale}/${home}` } as { redirect: string });
}

export async function logoutAction(): Promise<void> {
  const locale = await getLocale();
  await signOut({ redirectTo: `/${locale}` });
}

export async function forgotPasswordAction(
  input: unknown,
): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));

  const { email } = parsed.data;
  const ip = clientIp(await headers());
  if (!rateLimit(`forgot:${ip}:${email}`, 3, 900_000).ok) {
    return fail("form.errors.tooManyAttempts");
  }

  const user = await db.user.findUnique({ where: { email } });
  // Never reveal whether the account exists.
  if (user && user.emailVerifiedAt) {
    const token = randomBytes(32).toString("hex");
    await db.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + RESET_TTL_MS),
      },
    });
    const appUrl = process.env.APP_URL ?? "http://localhost:3000";
    await sendPasswordResetEmail(
      user.email,
      user.locale,
      `${appUrl}/${user.locale}/reset-password?token=${token}`,
    );
  }
  return success();
}

export async function resetPasswordAction(
  input: unknown,
): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));

  const { token, password } = parsed.data;
  const ip = clientIp(await headers());
  if (!rateLimit(`reset:${ip}`, 10, 900_000).ok) {
    return fail("form.errors.tooManyAttempts");
  }

  const record = await db.passwordResetToken.findFirst({
    where: { tokenHash: sha256(token), usedAt: null, expiresAt: { gt: new Date() } },
  });
  if (!record) return fail("form.errors.invalidResetLink");

  const passwordHash = await bcrypt.hash(password, 12);
  await db.$transaction([
    db.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    db.user.update({
      where: { id: record.userId },
      data: { passwordHash },
    }),
  ]);
  return success();
}

/** Session snapshot for client components (header dropdown etc.). */
export async function getMySessionAction() {
  const session = await auth();
  return session;
}
