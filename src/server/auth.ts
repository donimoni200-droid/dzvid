import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";

import { db } from "@/server/db";
import type { Role } from "@prisma/client";

/**
 * Auth.js v5 with a Credentials provider and JWT sessions.
 * (A credentials provider requires the JWT strategy; the Prisma adapter is
 * therefore not used — users, verification codes and reset tokens live in
 * Prisma and are managed by the server actions in src/server/actions/auth.ts.)
 *
 * IMPORTANT: the authorize() callback ONLY verifies email + password.
 * "Email not verified" and "account suspended" are checked in the login
 * server action, so users always get a precise, translated error message.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt" },
  pages: {
    // Never used directly (middleware + layouts guard routes), but kept as a
    // safe fallback for any next-auth internal redirect.
    signIn: "/login",
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (raw) => {
        const email = String(raw?.email ?? "")
          .trim()
          .toLowerCase();
        const password = String(raw?.password ?? "");
        if (!email || !password) return null;

        const user = await db.user.findUnique({ where: { email } });
        if (!user || user.status === "SUSPENDED") return null;

        const passwordOk = await bcrypt.compare(password, user.passwordHash);
        if (!passwordOk) return null;

        return {
          id: user.id,
          email: user.email,
          name: null,
          role: user.role,
          locale: user.locale,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        // next-auth resolves a nested @auth/core copy, so JWT module
        // augmentation cannot reach this parameter — cast instead.
        const u = user as { id?: string; role: Role; locale: string };
        token.uid = u.id;
        token.role = u.role;
        token.locale = u.locale;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        const t = token as unknown as {
          uid?: string;
          role?: Role;
          locale?: string;
        };
        session.user.id = t.uid ?? token.sub ?? "";
        session.user.role = t.role ?? "CREATOR";
        session.user.locale = t.locale ?? "ar";
      }
      return session;
    },
  },
});
