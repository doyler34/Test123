import { prisma } from "@/lib/prisma";

export async function getOrCreateRiskSettings(userId: string) {
  const existing = await prisma.riskSettings.findUnique({ where: { userId } });
  if (existing) return existing;

  return prisma.riskSettings.create({
    data: {
      userId,
      minCashReserve: 2000,
      emergencyFund: 5000,
      maxEquityAllocationPct: 85,
      maxPositionSizePct: 15,
      maxSectorExposurePct: 30,
      maxSpeculativeAllocationPct: 10,
    },
  });
}
