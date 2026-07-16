import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { getSettings } from "@/lib/settings";
import { prisma } from "@/lib/db";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      clientId: process.env.GOOGLE_OAUTH_CLIENT_ID,
      clientSecret: process.env.GOOGLE_OAUTH_CLIENT_SECRET,
      authorization: {
        params: {
          // Read-only calendar access alongside login. offline + consent
          // guarantees a refresh token the server can use for the TV display.
          scope:
            "openid profile email https://www.googleapis.com/auth/calendar.readonly",
          access_type: "offline",
          prompt: "consent",
        },
      },
    }),
  ],
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  callbacks: {
    async signIn({ user }) {
      const email = user.email?.toLowerCase();
      if (!email) return false;
      const { allowlist } = await getSettings();
      return allowlist.includes(email);
    },
    async jwt({ token, account }) {
      // First sign-in only: persist the refresh token and make sure this
      // account's primary calendar is on the dashboard.
      const email = token.email?.toLowerCase();
      if (account?.provider === "google" && email) {
        if (account.refresh_token) {
          await prisma.googleAccount.upsert({
            where: { email },
            update: { refreshToken: account.refresh_token },
            create: { email, refreshToken: account.refresh_token },
          });
        }
        await prisma.calendarConfig.upsert({
          where: { googleId: email },
          update: { accountEmail: email },
          create: {
            googleId: email, // a Google account's primary calendar id is its email
            name: `${token.name ?? email}'s calendar`,
            accountEmail: email,
          },
        });
      }
      return token;
    },
  },
});

/** Throws-free session guard for API routes. */
export async function requireSession() {
  const session = await auth();
  if (!session?.user?.email) return null;
  return session;
}
