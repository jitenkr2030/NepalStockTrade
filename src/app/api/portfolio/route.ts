import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

// Sample portfolio data - in a real implementation, this would come from the database
const samplePortfolio = {
  totalValue: 1250000,
  cashBalance: 150000,
  investedValue: 1100000,
  totalReturn: 15420,
  totalReturnPercent: 1.24,
  dailyChange: 15200,
  dailyChangePercent: 1.23,
  holdings: [
    {
      symbol: "NABIL",
      name: "Nabil Bank",
      quantity: 100,
      avgPrice: 1100,
      currentPrice: 1150,
      value: 115000,
      return: 5000,
      returnPercent: 4.55,
      weight: 9.2
    },
    {
      symbol: "EBL",
      name: "Everest Bank",
      quantity: 200,
      avgPrice: 430,
      currentPrice: 450,
      value: 90000,
      return: 4000,
      returnPercent: 4.65,
      weight: 7.2
    },
    {
      symbol: "NICA",
      name: "NIC Asia",
      quantity: 150,
      avgPrice: 950,
      currentPrice: 980,
      value: 147000,
      return: 4500,
      returnPercent: 3.16,
      weight: 11.76
    },
    {
      symbol: "UPPER",
      name: "Upper Tamakoshi",
      quantity: 300,
      avgPrice: 460,
      currentPrice: 450,
      value: 135000,
      return: -3000,
      returnPercent: -2.17,
      weight: 10.8
    }
  ],
  assetAllocation: [
    { sector: "Banking", percentage: 45 },
    { sector: "Hydro Power", percentage: 35 },
    { sector: "Insurance", percentage: 20 }
  ]
}

// GET /api/portfolio - Get portfolio summary
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    
    if (!userId) {
      return NextResponse.json(
        { error: 'User ID is required' },
        { status: 400 }
      )
    }
    
    // In a real implementation, you would fetch from the database
    // For now, we'll return sample data
    
    return NextResponse.json(samplePortfolio)
  } catch (error) {
    console.error('Error fetching portfolio:', error)
    return NextResponse.json(
      { error: 'Failed to fetch portfolio' },
      { status: 500 }
    )
  }
}

// POST /api/portfolio - Update portfolio (add/remove holdings)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { userId, action, symbol, quantity, price } = body
    
    if (!userId || !action || !symbol || !quantity) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }
    
    // In a real implementation, you would update the database
    // For now, we'll just return success
    
    const response = {
      message: 'Portfolio updated successfully',
      action,
      symbol,
      quantity,
      timestamp: new Date().toISOString()
    }
    
    return NextResponse.json(response)
  } catch (error) {
    console.error('Error updating portfolio:', error)
    return NextResponse.json(
      { error: 'Failed to update portfolio' },
      { status: 500 }
    )
  }
}