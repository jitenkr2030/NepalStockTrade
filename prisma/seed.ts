import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding database...')

  // Create sample users
  const user1 = await prisma.user.upsert({
    where: { email: 'trader@nepse.com' },
    update: {},
    create: {
      email: 'trader@nepse.com',
      name: 'Trader Account',
      role: 'TRADER',
      balance: 1250000,
      margin: 500000,
      dailyLossLimit: 50000,
      positionLimit: 1000000,
      isActive: true,
    },
  })

  const user2 = await prisma.user.upsert({
    where: { email: 'viewer@nepse.com' },
    update: {},
    create: {
      email: 'viewer@nepse.com',
      name: 'Viewer Account',
      role: 'VIEWER',
      balance: 0,
      margin: 0,
      dailyLossLimit: 0,
      positionLimit: 0,
      isActive: true,
    },
  })

  // Create sample stocks
  const stocks = [
    {
      symbol: 'NABIL',
      name: 'Nabil Bank Limited',
      sector: 'Banking',
      currentPrice: 1150.00,
      previousClose: 1093.00,
      open: 1100.00,
      high: 1160.00,
      low: 1095.00,
      volume: 125000,
      marketCap: 24500000000,
    },
    {
      symbol: 'EBL',
      name: 'Everest Bank Limited',
      sector: 'Banking',
      currentPrice: 450.00,
      previousClose: 429.00,
      open: 435.00,
      high: 455.00,
      low: 430.00,
      volume: 89000,
      marketCap: 8900000000,
    },
    {
      symbol: 'NICA',
      name: 'NIC Asia Bank',
      sector: 'Banking',
      currentPrice: 980.00,
      previousClose: 943.00,
      open: 950.00,
      high: 990.00,
      low: 945.00,
      volume: 156000,
      marketCap: 15600000000,
    },
    {
      symbol: 'UPPER',
      name: 'Upper Tamakoshi Hydropower Limited',
      sector: 'Hydro Power',
      currentPrice: 450.00,
      previousClose: 465.00,
      open: 460.00,
      high: 465.00,
      low: 445.00,
      volume: 234000,
      marketCap: 45000000000,
    },
    {
      symbol: 'HHL',
      name: 'Hydroelectricity Investment and Development Company Limited',
      sector: 'Hydro Power',
      currentPrice: 280.00,
      previousClose: 288.00,
      open: 285.00,
      high: 290.00,
      low: 278.00,
      volume: 145000,
      marketCap: 11200000000,
    },
  ]

  for (const stock of stocks) {
    await prisma.stock.upsert({
      where: { symbol: stock.symbol },
      update: stock,
      create: stock,
    })
  }

  // Create sample portfolios
  const portfolio1 = await prisma.portfolio.upsert({
    where: { id: 'portfolio1' },
    update: {},
    create: {
      id: 'portfolio1',
      userId: user1.id,
      name: 'Main Portfolio',
      totalValue: 1250000,
      cashBalance: 150000,
    },
  })

  // Create sample positions
  const positions = [
    {
      userId: user1.id,
      stockSymbol: 'NABIL',
      quantity: 100,
      averagePrice: 1100.00,
      portfolioId: portfolio1.id,
    },
    {
      userId: user1.id,
      stockSymbol: 'EBL',
      quantity: 200,
      averagePrice: 430.00,
      portfolioId: portfolio1.id,
    },
    {
      userId: user1.id,
      stockSymbol: 'NICA',
      quantity: 150,
      averagePrice: 950.00,
      portfolioId: portfolio1.id,
    },
    {
      userId: user1.id,
      stockSymbol: 'UPPER',
      quantity: 300,
      averagePrice: 460.00,
      portfolioId: portfolio1.id,
    },
  ]

  for (const pos of positions) {
    const stock = await prisma.stock.findUnique({
      where: { symbol: pos.stockSymbol },
    })

    if (stock) {
      // Check if position already exists
      const existingPosition = await prisma.position.findFirst({
        where: {
          userId: pos.userId,
          stockId: stock.id,
        },
      })

      if (!existingPosition) {
        await prisma.position.create({
          data: {
            userId: pos.userId,
            stockId: stock.id,
            portfolioId: pos.portfolioId,
            quantity: pos.quantity,
            averagePrice: pos.averagePrice,
            currentPrice: stock.currentPrice,
          },
        })
      }
    }
  }

  // Create sample orders
  const orders = [
    {
      userId: user1.id,
      stockSymbol: 'NABIL',
      type: 'LIMIT',
      side: 'BUY',
      quantity: 100,
      price: 1140.00,
      status: 'PENDING',
    },
    {
      userId: user1.id,
      stockSymbol: 'EBL',
      type: 'LIMIT',
      side: 'SELL',
      quantity: 50,
      price: 455.00,
      status: 'PARTIALLY_FILLED',
      filledQuantity: 30,
    },
    {
      userId: user1.id,
      stockSymbol: 'NICA',
      type: 'STOP_LOSS',
      side: 'SELL',
      quantity: 75,
      price: 970.00,
      status: 'PENDING',
    },
  ]

  for (const order of orders) {
    const stock = await prisma.stock.findUnique({
      where: { symbol: order.stockSymbol },
    })

    if (stock) {
      await prisma.order.create({
        data: {
          userId: order.userId,
          stockId: stock.id,
          type: order.type,
          side: order.side,
          quantity: order.quantity,
          price: order.price,
          status: order.status,
          filledQuantity: order.filledQuantity || 0,
        },
      })
    }
  }

  // Create sample watchlist
  const watchlist = await prisma.watchlist.upsert({
    where: { id: 'watchlist1' },
    update: {},
    create: {
      id: 'watchlist1',
      userId: user1.id,
      name: 'Favorite Stocks',
    },
  })

  // Add stocks to watchlist
  const watchlistStocks = ['NABIL', 'EBL', 'NICA', 'UPPER', 'HHL']
  for (const symbol of watchlistStocks) {
    const stock = await prisma.stock.findUnique({
      where: { symbol },
    })

    if (stock) {
      // Check if watchlist item already exists
      const existingWatchlistItem = await prisma.watchlistItem.findFirst({
        where: {
          watchlistId: watchlist.id,
          stockId: stock.id,
        },
      })

      if (!existingWatchlistItem) {
        await prisma.watchlistItem.create({
          data: {
            watchlistId: watchlist.id,
            stockId: stock.id,
          },
        })
      }
    }
  }

  console.log('Database seeded successfully!')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })