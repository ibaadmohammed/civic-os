import { getServerSession } from "next-auth";
import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
  session: { strategy: "jwt" },
  pages: { signIn: "/" },
  callbacks: {
    async signIn({ user }) {
      if (!user.email) return false;

      const existing = await prisma.user.findUnique({
        where: { email: user.email },
      });

      if (!existing) {
        await prisma.user.create({
          data: {
            name: user.name ?? "Citizen",
            email: user.email,
            passwordHash: "",
            role: "CITIZEN",
          },
        });
      }

      return true;
    },
    async jwt({ token, user, account, profile }) {
      // On first sign-in, Google passes the picture via profile
      if (profile && 'picture' in profile && typeof profile.picture === 'string') {
        token.picture = profile.picture;
      }
      if (user?.image) {
        token.picture = user.image;
      }
      if (user?.email) {
        const dbUser = await prisma.user.findUnique({
          where: { email: user.email },
          select: { id: true, role: true, authorityBody: true },
        });
        if (dbUser) {
          token.id = dbUser.id;
          token.role = dbUser.role;
          token.authorityBody = dbUser.authorityBody ?? null;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role;
        (session.user as any).authorityBody = (token as any).authorityBody ?? null;
        // Restore picture from JWT into session
        (session.user as any).image = token.picture ?? null;
      }
      return session;
    },
  },
};

export function requireServerSession() {
  return getServerSession(authOptions);
}
