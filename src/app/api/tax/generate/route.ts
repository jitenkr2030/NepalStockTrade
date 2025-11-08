import { NextRequest, NextResponse } from 'next/server'

interface Trade {
  id: string
  symbol: string
  quantity: number
  price: number
  type: 'buy' | 'sell'
  timestamp: string
  fees: number
}

interface TaxLot {
  id: string
  symbol: string
  quantity: number
  buyPrice: number
  buyDate: string
  sellPrice?: number
  sellDate?: string
  status: 'open' | 'closed'
}

interface TaxCalculation {
  shortTermGains: number
  longTermGains: number
  shortTermLosses: number
  longTermLosses: number
  totalGains: number
  totalLosses: number
  netGains: number
  taxLiability: number
  effectiveRate: number
}

interface TaxReport {
  id: string
  taxYear: number
  period: {
    start: string
    end: string
  }
  calculations: TaxCalculation
  trades: Trade[]
  taxLots: TaxLot[]
  generatedAt: string
  status: 'draft' | 'final' | 'filed'
}

interface TaxSettings {
  shortTermRate: number
  longTermRate: number
  taxFreeThreshold: number
  filingCurrency: string
}

interface GenerateTaxReportRequest {
  taxYear: number
  settings: TaxSettings
}

// Mock trade data - in production, this would come from your database
const mockTrades: Trade[] = [
  { id: '1', symbol: 'NABIL', quantity: 100, price: 850, type: 'buy', timestamp: '2024-01-15T10:30:00Z', fees: 25 },
  { id: '2', symbol: 'NABIL', quantity: 50, price: 880, type: 'sell', timestamp: '2024-02-20T11:15:00Z', fees: 15 },
  { id: '3', symbol: 'EBL', quantity: 200, price: 450, type: 'buy', timestamp: '2024-03-10T09:45:00Z', fees: 30 },
  { id: '4', symbol: 'EBL', quantity: 100, price: 480, type: 'sell', timestamp: '2024-06-15T10:20:00Z', fees: 20 },
  { id: '5', symbol: 'NABIL', quantity: 150, price: 820, type: 'buy', timestamp: '2024-07-05T10:00:00Z', fees: 35 },
  { id: '6', symbol: 'EBL', quantity: 100, price: 490, type: 'sell', timestamp: '2024-08-20T11:30:00Z', fees: 18 },
  { id: '7', symbol: 'NABIL', quantity: 100, price: 900, type: 'sell', timestamp: '2024-12-10T10:45:00Z', fees: 22 }
]

class TaxCalculator {
  private settings: TaxSettings

  constructor(settings: TaxSettings) {
    this.settings = settings
  }

  private isLongTerm(buyDate: string, sellDate: string): boolean {
    const buy = new Date(buyDate)
    const sell = new Date(sellDate)
    const daysHeld = Math.floor((sell.getTime() - buy.getTime()) / (1000 * 60 * 60 * 24))
    return daysHeld > 365 // Long term if held more than 1 year
  }

  private calculateTaxLots(trades: Trade[]): TaxLot[] {
    const lots: TaxLot[] = []
    const symbolPositions: Record<string, Trade[]> = {}

    // Group trades by symbol
    trades.forEach(trade => {
      if (!symbolPositions[trade.symbol]) {
        symbolPositions[trade.symbol] = []
      }
      symbolPositions[trade.symbol].push(trade)
    })

    // Process each symbol's trades
    Object.entries(symbolPositions).forEach(([symbol, symbolTrades]) => {
      // Sort by timestamp
      symbolTrades.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())

      const openLots: TaxLot[] = []

      symbolTrades.forEach(trade => {
        if (trade.type === 'buy') {
          // Create new tax lot for buy
          const lot: TaxLot = {
            id: `lot-${Date.now()}-${Math.random()}`,
            symbol,
            quantity: trade.quantity,
            buyPrice: trade.price,
            buyDate: trade.timestamp,
            status: 'open'
          }
          openLots.push(lot)
          lots.push(lot)
        } else {
          // Match sell trades with open lots (FIFO)
          let remainingQuantity = trade.quantity
          
          while (remainingQuantity > 0 && openLots.length > 0) {
            const lot = openLots[0]
            
            if (lot.quantity <= remainingQuantity) {
              // Close the entire lot
              lot.sellPrice = trade.price
              lot.sellDate = trade.timestamp
              lot.status = 'closed'
              remainingQuantity -= lot.quantity
              openLots.shift()
            } else {
              // Partially close the lot
              const closedLot: TaxLot = {
                ...lot,
                id: `lot-${Date.now()}-${Math.random()}`,
                quantity: remainingQuantity,
                sellPrice: trade.price,
                sellDate: trade.timestamp,
                status: 'closed'
              }
              
              // Update original lot quantity
              lot.quantity -= remainingQuantity
              
              lots.push(closedLot)
              remainingQuantity = 0
            }
          }
        }
      })
    })

    return lots
  }

  private calculateGainsAndLosses(taxLots: TaxLot[]): TaxCalculation {
    let shortTermGains = 0
    let longTermGains = 0
    let shortTermLosses = 0
    let longTermLosses = 0

    taxLots.forEach(lot => {
      if (lot.status === 'closed' && lot.sellPrice) {
        const gainLoss = (lot.sellPrice - lot.buyPrice) * lot.quantity
        const isLongTerm = this.isLongTerm(lot.buyDate, lot.sellDate!)

        if (gainLoss > 0) {
          if (isLongTerm) {
            longTermGains += gainLoss
          } else {
            shortTermGains += gainLoss
          }
        } else {
          if (isLongTerm) {
            longTermLosses += Math.abs(gainLoss)
          } else {
            shortTermLosses += Math.abs(gainLoss)
          }
        }
      }
    })

    const totalGains = shortTermGains + longTermGains
    const totalLosses = shortTermLosses + longTermLosses
    const netGains = totalGains - totalLosses

    // Calculate tax liability
    const taxableAmount = Math.max(0, netGains - this.settings.taxFreeThreshold)
    const shortTermTax = shortTermGains * (this.settings.shortTermRate / 100)
    const longTermTax = longTermGains * (this.settings.longTermRate / 100)
    const taxLiability = shortTermTax + longTermTax

    // Calculate effective rate
    const effectiveRate = netGains > 0 ? (taxLiability / netGains) * 100 : 0

    return {
      shortTermGains,
      longTermGains,
      shortTermLosses,
      longTermLosses,
      totalGains,
      totalLosses,
      netGains,
      taxLiability,
      effectiveRate: Math.round(effectiveRate * 100) / 100
    }
  }

  generateReport(taxYear: number, trades: Trade[]): TaxReport {
    // Filter trades for the tax year
    const yearStart = new Date(taxYear, 0, 1)
    const yearEnd = new Date(taxYear, 11, 31, 23, 59, 59)
    
    const filteredTrades = trades.filter(trade => {
      const tradeDate = new Date(trade.timestamp)
      return tradeDate >= yearStart && tradeDate <= yearEnd
    })

    // Calculate tax lots
    const taxLots = this.calculateTaxLots(filteredTrades)

    // Calculate gains and losses
    const calculations = this.calculateGainsAndLosses(taxLots)

    return {
      id: `report-${Date.now()}`,
      taxYear,
      period: {
        start: yearStart.toISOString(),
        end: yearEnd.toISOString()
      },
      calculations,
      trades: filteredTrades,
      taxLots,
      generatedAt: new Date().toISOString(),
      status: 'final'
    }
  }
}

export async function POST(request: NextRequest) {
  try {
    const { taxYear, settings }: GenerateTaxReportRequest = await request.json()
    
    // Validate request
    if (!taxYear || !settings) {
      return NextResponse.json(
        { success: false, error: 'Tax year and settings are required' },
        { status: 400 }
      )
    }

    // Create tax calculator
    const calculator = new TaxCalculator(settings)

    // Generate tax report
    const report = calculator.generateReport(taxYear, mockTrades)

    return NextResponse.json({
      success: true,
      data: report,
      message: 'Tax report generated successfully'
    })
  } catch (error) {
    console.error('Error generating tax report:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to generate tax report' },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const taxYear = searchParams.get('year')

    if (taxYear) {
      // Return specific year report if available
      // In production, this would query your database
      return NextResponse.json({
        success: true,
        data: null,
        message: 'No report found for the specified year'
      })
    }

    // Return all available reports
    return NextResponse.json({
      success: true,
      data: [],
      message: 'No tax reports available'
    })
  } catch (error) {
    console.error('Error fetching tax reports:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch tax reports' },
      { status: 500 }
    )
  }
}