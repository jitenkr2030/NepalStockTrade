import { NextRequest, NextResponse } from 'next/server'
import { authenticate } from '../auth/verify/route'

// Sample users data - in a real implementation, this would come from the database
const sampleUsers = [
  {
    id: "user1",
    email: "trader@nepse.com",
    password: "$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.", // password
    name: "Trader Account",
    role: "TRADER",
    balance: 1250000,
    margin: 500000,
    dailyLossLimit: 50000,
    positionLimit: 1000000,
    isActive: true,
    createdAt: "2024-01-01T00:00:00Z",
    updatedAt: "2024-01-01T00:00:00Z"
  },
  {
    id: "user2",
    email: "viewer@nepse.com",
    password: "$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.", // password
    name: "Viewer Account",
    role: "VIEWER",
    balance: 0,
    margin: 0,
    dailyLossLimit: 0,
    positionLimit: 0,
    isActive: true,
    createdAt: "2024-01-01T00:00:00Z",
    updatedAt: "2024-01-01T00:00:00Z"
  }
]

// Sample daily P&L tracking - in a real implementation, this would come from the database
const dailyPnL = {
  "user1": {
    date: new Date().toDateString(),
    startingBalance: 1250000,
    currentLoss: 0,
    trades: []
  },
  "user2": {
    date: new Date().toDateString(),
    startingBalance: 0,
    currentLoss: 0,
    trades: []
  }
}

// Sample positions tracking - in a real implementation, this would come from the database
const positions = {
  "user1": [
    {
      symbol: "NABIL",
      quantity: 100,
      averagePrice: 1100,
      currentValue: 1150,
      totalValue: 115000
    },
    {
      symbol: "EBL",
      quantity: 200,
      averagePrice: 430,
      currentValue: 450,
      totalValue: 90000
    }
  ],
  "user2": []
}

// Risk management functions
const checkDailyLossLimit = (userId: string, potentialLoss: number) => {
  const user = sampleUsers.find(u => u.id === userId)
  if (!user || user.dailyLossLimit === 0) return { allowed: true }
  
  const pnlData = dailyPnL[userId as keyof typeof dailyPnL]
  if (!pnlData) return { allowed: true }
  
  const totalLossAfterTrade = pnlData.currentLoss + potentialLoss
  const allowed = totalLossAfterTrade <= user.dailyLossLimit
  
  return {
    allowed,
    currentLoss: pnlData.currentLoss,
    limit: user.dailyLossLimit,
    projectedLoss: totalLossAfterTrade
  }
}

const checkPositionLimit = (userId: string, orderValue: number, currentPositions: any[] = []) => {
  const user = sampleUsers.find(u => u.id === userId)
  if (!user || user.positionLimit === 0) return { allowed: true }
  
  const totalCurrentValue = currentPositions.reduce((sum, pos) => sum + pos.totalValue, 0)
  const totalValueAfterOrder = totalCurrentValue + orderValue
  const allowed = totalValueAfterOrder <= user.positionLimit
  
  return {
    allowed,
    currentValue: totalCurrentValue,
    limit: user.positionLimit,
    projectedValue: totalValueAfterOrder
  }
}

const checkOrderSizeLimit = (userId: string, orderValue: number) => {
  const user = sampleUsers.find(u => u.id === userId)
  if (!user) return { allowed: false }
  
  // Maximum order size is 20% of total balance
  const maxOrderSize = user.balance * 0.2
  const allowed = orderValue <= maxOrderSize
  
  return {
    allowed,
    maxOrderSize,
    orderValue
  }
}

const checkBuyingPower = (userId: string, orderValue: number) => {
  const user = sampleUsers.find(u => u.id === userId)
  if (!user) return { allowed: false }
  
  const availableBalance = user.balance + user.margin
  const allowed = orderValue <= availableBalance
  
  return {
    allowed,
    availableBalance,
    required: orderValue
  }
}

// GET /api/risk/check - Check all risk limits for a potential order
export async function POST(request: NextRequest) {
  try {
    const user = authenticate(request)
    if (!user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      )
    }
    
    const body = await request.json()
    const { symbol, side, quantity, price } = body
    
    if (!symbol || !side || !quantity || !price) {
      return NextResponse.json(
        { error: 'Missing required fields: symbol, side, quantity, price' },
        { status: 400 }
      )
    }
    
    const orderValue = quantity * price
    const currentPositions = positions[user.id as keyof typeof positions] || []
    
    // Perform all risk checks
    const dailyLossCheck = checkDailyLossLimit(user.id, orderValue * 0.05) // Assume 5% potential loss
    const positionLimitCheck = checkPositionLimit(user.id, orderValue, currentPositions)
    const orderSizeCheck = checkOrderSizeLimit(user.id, orderValue)
    const buyingPowerCheck = checkBuyingPower(user.id, orderValue)
    
    // Combine all checks
    const allChecks = [
      { type: 'daily_loss_limit', ...dailyLossCheck },
      { type: 'position_limit', ...positionLimitCheck },
      { type: 'order_size_limit', ...orderSizeCheck },
      { type: 'buying_power', ...buyingPowerCheck }
    ]
    
    const failedChecks = allChecks.filter(check => !check.allowed)
    const orderAllowed = failedChecks.length === 0
    
    return NextResponse.json({
      orderAllowed,
      checks: allChecks,
      failedChecks,
      riskLevel: failedChecks.length === 0 ? 'LOW' : failedChecks.length === 1 ? 'MEDIUM' : 'HIGH'
    })
  } catch (error) {
    console.error('Risk check error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// GET /api/risk/limits - Get user's risk limits
export async function GET(request: NextRequest) {
  try {
    const user = authenticate(request)
    if (!user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      )
    }
    
    const pnlData = dailyPnL[user.id as keyof typeof dailyPnL]
    const currentPositionValue = positions[user.id as keyof typeof positions]?.reduce((sum, pos) => sum + pos.totalValue, 0) || 0
    
    return NextResponse.json({
      dailyLossLimit: user.dailyLossLimit,
      positionLimit: user.positionLimit,
      currentDailyLoss: pnlData?.currentLoss || 0,
      currentPositionValue: currentPositionValue,
      availableBalance: user.balance + user.margin,
      maxOrderSize: user.balance * 0.2,
      riskUtilization: {
        dailyLoss: user.dailyLossLimit > 0 ? ((pnlData?.currentLoss || 0) / user.dailyLossLimit) * 100 : 0,
        position: user.positionLimit > 0 ? (currentPositionValue / user.positionLimit) * 100 : 0
      }
    })
  } catch (error) {
    console.error('Get risk limits error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PUT /api/risk/limits - Update user's risk limits
export async function PUT(request: NextRequest) {
  try {
    const user = authenticate(request)
    if (!user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      )
    }
    
    const body = await request.json()
    const { dailyLossLimit, positionLimit } = body
    
    // Update user limits
    const userIndex = sampleUsers.findIndex(u => u.id === user.id)
    if (userIndex === -1) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }
    
    if (dailyLossLimit !== undefined && dailyLossLimit >= 0) {
      sampleUsers[userIndex].dailyLossLimit = dailyLossLimit
    }
    
    if (positionLimit !== undefined && positionLimit >= 0) {
      sampleUsers[userIndex].positionLimit = positionLimit
    }
    
    sampleUsers[userIndex].updatedAt = new Date().toISOString()
    
    return NextResponse.json({
      message: 'Risk limits updated successfully',
      dailyLossLimit: sampleUsers[userIndex].dailyLossLimit,
      positionLimit: sampleUsers[userIndex].positionLimit
    })
  } catch (error) {
    console.error('Update risk limits error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST /api/risk/alerts - Create risk alerts
export async function PATCH(request: NextRequest) {
  try {
    const user = authenticate(request)
    if (!user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      )
    }
    
    const body = await request.json()
    const { type, threshold, message } = body
    
    // In a real implementation, this would save alerts to the database
    // For now, we'll just return success
    
    return NextResponse.json({
      message: 'Risk alert created successfully',
      alert: {
        id: Date.now().toString(),
        userId: user.id,
        type,
        threshold,
        message,
        createdAt: new Date().toISOString(),
        active: true
      }
    })
  } catch (error) {
    console.error('Create risk alert error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}