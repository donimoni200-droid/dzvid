import type { DefaultSession } from "next-auth";
import type { Role } from "@prisma/client";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role;
      locale: string;
    } & DefaultSession["user"];
  }

  interface User {
    role?: Role;
    locale?: string;
  }
}

// next-auth/jwt re-exports @auth/core/jwt — augment the source module.
declare module "@auth/core/jwt" {
  interface JWT {
    uid?: string;
    role?: Role;
    locale?: string;
  }
}
