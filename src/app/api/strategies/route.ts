import { NextRequest, NextResponse } from 'next/server'

interface StrategyBlock {
  id: string
  type: 'indicator' | 'condition' | 'action' | 'logic'
  title: string
  description: string
  category: string
  parameters: Record<string, any>
  config?: any
}

interface StrategyFlow {
  id: string
  blocks: StrategyBlock[]
  connections: Array<{ from: string; to: string }>
  name: string
  description: string
  createdAt?: string
  updatedAt?: string
}

// In-memory storage for strategies (in production, use a database)
let strategies: StrategyFlow[] = []

export async function GET(request: NextRequest) {
  try {
    return NextResponse.json({
      success: true,
      data: strategies
    })
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to fetch strategies' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const strategy: StrategyFlow = await request.json()
    
    // Validate strategy
    if (!strategy.name || !strategy.blocks || strategy.blocks.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Invalid strategy data' },
        { status: 400 }
      )
    }

    // Add timestamps
    const now = new Date().toISOString()
    strategy.createdAt = now
    strategy.updatedAt = now

    // Generate ID if not provided
    if (!strategy.id) {
      strategy.id = `strategy-${Date.now()}`
    }

    // Save strategy
    strategies.push(strategy)

    return NextResponse.json({
      success: true,
      data: strategy
    })
  } catch (error) {
    console.error('Error saving strategy:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to save strategy' },
      { status: 500 }
    )
  }
}