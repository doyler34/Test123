import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.APP_USER_EMAIL;
  const password = process.env.APP_USER_PASSWORD;
  if (!email || !password) {
    throw new Error(
      "APP_USER_EMAIL and APP_USER_PASSWORD must be set (see .env.example) before seeding.",
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash },
    create: { email, passwordHash, name: "Personal Investor" },
  });

  const targetDate = new Date();
  targetDate.setMonth(targetDate.getMonth() + 36);

  await prisma.goalSettings.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      currentSavings: 6000,
      currentPortfolioValue: 4200,
      monthlyContribution: 650,
      targetAmountLow: 40000,
      targetAmountHigh: 50000,
      targetDate,
      expectedAnnualReturnPct: 6,
      cashInterestRatePct: 3,
      inflationAssumptionPct: 2,
      investmentFeesPct: 0.4,
      estimatedTaxPct: 5,
    },
  });

  await prisma.riskSettings.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      minCashReserve: 2000,
      emergencyFund: 5000,
      maxEquityAllocationPct: 85,
      maxPositionSizePct: 15,
      maxSectorExposurePct: 30,
      maxSpeculativeAllocationPct: 10,
      riskReductionStartDate: new Date(
        targetDate.getFullYear(),
        targetDate.getMonth() - 12,
        targetDate.getDate(),
      ),
    },
  });

  const existingHoldings = await prisma.holding.count({ where: { userId: user.id } });
  if (existingHoldings === 0) {
    await prisma.holding.createMany({
      data: [
        {
          userId: user.id,
          ticker: "VWCE",
          name: "Vanguard FTSE All-World UCITS ETF",
          exchange: "XETRA",
          assetType: "ETF",
          quantity: 28,
          avgCost: 108.4,
          currentPrice: 118.75,
          currency: "EUR",
          purchaseDate: new Date("2024-03-15"),
          broker: "Degiro",
          fees: 12,
          thesis:
            "Core low-cost global equity holding for long-term compounding; broad diversification reduces single-stock risk while the 3-year goal is pursued.",
          targetAllocationPct: 40,
          sector: "Diversified",
          country: "Global",
        },
        {
          userId: user.id,
          ticker: "MSFT",
          name: "Microsoft Corporation",
          exchange: "NASDAQ",
          assetType: "STOCK",
          quantity: 6,
          avgCost: 340.2,
          currentPrice: 402.1,
          currency: "USD",
          purchaseDate: new Date("2024-06-10"),
          broker: "Trading212",
          fees: 3,
          thesis:
            "High-quality compounder with durable cloud/enterprise software moat, strong FCF generation and disciplined capital allocation.",
          targetAllocationPct: 15,
          sector: "Technology",
          country: "United States",
        },
        {
          userId: user.id,
          ticker: "NOVN",
          name: "Novo Nordisk A/S",
          exchange: "CPH",
          assetType: "STOCK",
          quantity: 10,
          avgCost: 98.5,
          currentPrice: 86.2,
          currency: "EUR",
          purchaseDate: new Date("2024-09-02"),
          broker: "Degiro",
          fees: 4,
          thesis:
            "Leading GLP-1 franchise with structural demand tailwinds; position sized moderately given valuation and competitive risk.",
          targetAllocationPct: 12,
          sector: "Healthcare",
          country: "Denmark",
        },
      ],
    });
  }

  const existingCash = await prisma.cashAccount.count({ where: { userId: user.id } });
  if (existingCash === 0) {
    await prisma.cashAccount.createMany({
      data: [
        {
          userId: user.id,
          name: "Emergency fund (Revolut savings)",
          balance: 5000,
          currency: "EUR",
          interestRatePct: 3,
          isEmergencyFund: true,
        },
        {
          userId: user.id,
          name: "Goal cash buffer",
          balance: 1000,
          currency: "EUR",
          interestRatePct: 3,
          isEmergencyFund: false,
        },
      ],
    });
  }

  const existingWatchlists = await prisma.watchlist.count({ where: { userId: user.id } });
  if (existingWatchlists === 0) {
    const watchlist = await prisma.watchlist.create({
      data: { userId: user.id, name: "Long-term compounders" },
    });

    const item = await prisma.watchlistItem.create({
      data: {
        watchlistId: watchlist.id,
        ticker: "ASML",
        name: "ASML Holding N.V.",
        reason: "Dominant, arguably irreplaceable position in EUV lithography for leading-edge chips.",
        buyRangeLow: 650,
        buyRangeHigh: 720,
        currentValuationNote: "Trading above historical average forward P/E; watching for a pullback.",
        mainRisks:
          "China export restrictions, cyclicality of semiconductor capex, customer concentration (TSMC, Samsung, Intel).",
        expectedHoldingPeriod: "5+ years",
        researchStatus: "IN_PROGRESS",
        convictionLevel: "MEDIUM",
      },
    });

    await prisma.journalEntry.create({
      data: {
        userId: user.id,
        watchlistItemId: item.id,
        ticker: "ASML",
        decision: "HOLD",
        reasoning:
          "Reviewed Q2 order backlog and EUV shipment cadence; thesis intact but valuation not yet attractive for a full position.",
        evidence: "Company Q2 earnings release and investor presentation (see IR site).",
        risksConsidered: "Export controls, capex cyclicality, high valuation multiple.",
        expectedOutcome: "Re-evaluate for entry if price retraces toward buy range or after next earnings.",
        invalidationConditions:
          "Loss of EUV monopoly position, sustained order cancellations, or structural margin compression.",
      },
    });
  }

  console.log(`Seeded personal account for ${email}.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
