import { prisma } from "@/server/db/prisma";

export async function listMlas() {
  return prisma.mla.findMany({
    select: { id: true, name: true, constituency: true },
    orderBy: { name: "asc" },
  });
}
