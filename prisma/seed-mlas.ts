import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

type MlaSeedRow = {
  acId: string;
  constituency: string;
  name: string;
  party: string;
  yearsInOffice: number | null;
  photoUrl: string | null;
};

const prisma = new PrismaClient();

function normalizeKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/\((sc|st)\)/g, "")
    .replace(/[^a-z0-9]/g, "");
}

async function main() {
  const jsonPath = path.join(process.cwd(), "public/data/telangana-mlas.json");
  const raw = fs.readFileSync(jsonPath, "utf8");
  const mlas: MlaSeedRow[] = JSON.parse(raw);

  let created = 0;
  let updated = 0;

  const existingMlas = await prisma.mla.findMany();
  const byConstituency = new Map<string, (typeof existingMlas)[number]>();
  for (const row of existingMlas) {
    if (row.constituency) {
      byConstituency.set(normalizeKey(row.constituency), row);
    }
  }

  const mlaIdByConstituency = new Map<string, { id: string; name: string; constituency: string }>();

  for (const entry of mlas) {
    const key = normalizeKey(entry.constituency);
    const existing = byConstituency.get(key);

    if (existing) {
      const saved = await prisma.mla.update({
        where: { id: existing.id },
        data: {
          name: entry.name,
          party: entry.party,
          photoUrl: entry.photoUrl,
          yearsInOffice: entry.yearsInOffice,
          constituency: entry.constituency,
        },
      });
      updated += 1;
      mlaIdByConstituency.set(key, {
        id: saved.id,
        name: saved.name,
        constituency: saved.constituency ?? entry.constituency,
      });
    } else {
      const saved = await prisma.mla.create({
        data: {
          name: entry.name,
          party: entry.party,
          photoUrl: entry.photoUrl,
          yearsInOffice: entry.yearsInOffice,
          constituency: entry.constituency,
        },
      });
      created += 1;
      mlaIdByConstituency.set(key, {
        id: saved.id,
        name: saved.name,
        constituency: saved.constituency ?? entry.constituency,
      });
    }
  }

  // Backfill assignedMlaId on existing reports
  const reportsToBackfill = await prisma.report.findMany({
    where: {
      OR: [{ assignedMlaId: null }, { constituencyName: { not: null } }],
    },
    select: {
      id: true,
      assignedMlaId: true,
      constituencyName: true,
      mlaName: true,
    },
  });

  let backfilled = 0;
  for (const report of reportsToBackfill) {
    if (report.assignedMlaId) continue;
    if (!report.constituencyName) continue;

    const match = mlaIdByConstituency.get(normalizeKey(report.constituencyName));
    if (!match) continue;

    await prisma.report.update({
      where: { id: report.id },
      data: {
        assignedMlaId: match.id,
        mlaName: report.mlaName ?? match.name,
        constituencyName: match.constituency,
      },
    });
    backfilled += 1;
  }

  console.log(
    JSON.stringify(
      {
        seededTotal: mlas.length,
        created,
        updated,
        backfilledReports: backfilled,
      },
      null,
      2
    )
  );
}

main()
  .catch((err) => {
    console.error("Failed to seed MLAs:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
