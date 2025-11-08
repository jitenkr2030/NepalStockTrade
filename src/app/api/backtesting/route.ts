import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { backtestingEngine } from '@/lib/backtesting-engine'
import { db } from '@/lib/db'

// Backtest Configuration Schema
const backtestConfigSchema = z.object({
  strategyId: z.string().min(1),
  userId: z.string().min(1),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  initialCapital: z.number().positive(),
  symbols: z.array(z.string().min(1)).min(1),
  timeframe: z.enum(['1m', '5m', '15m', '30m', '1h', '1d']).default('1d'),
  commission: z.number().min(0).max(1).default(0.001),
  slippage: z.number().min(0).max(1).default(0.0005),
  riskManagement: z.object({
    maxPositionSize: z.number().min(0).max(1).default(0.1),
    maxDrawdown: z.number().min(0).max(1).default(0.2),
    stopLoss: z.number().min(0).max(1).default(0.05),
    takeProfit: z.number().min(0).max(1).default(0.1)
  }).default({
    maxPositionSize: 0.1,
    maxDrawdown: 0.2,
    stopLoss: 0.05,
    takeProfit: 0.1
  }),
  parameters: z.record(z.any()).default({})
})

// Strategy Configuration Schema
const strategyConfigSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  type: z.enum(['MOVING_AVERAGE', 'RSI', 'MACD', 'ARBITRAGE', 'CUSTOM']),
  config: z.record(z.any()).default({}),
  isActive: z.boolean().default(true),
  isPaperTrading: z.boolean().default(false)
})

// Backtest Comparison Schema
const backtestComparisonSchema = z.object({
  strategyIds: z.array(z.string().min(1)).min(2),
  userId: z.string().min(1),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  initialCapital: z.number().positive(),
  symbols: z.array(z.string().min(1)).min(1),
  timeframe: z.enum(['1m', '5m', '15m', '30m', '1h', '1d']).default('1d'),
  commission: z.number().min(0).max(1).default(0.001),
  slippage: z.number().min(0).max(1).default(0.0005),
  riskManagement: z.object({
    maxPositionSize: z.number().min(0).max(1).default(0.1),
    maxDrawdown: z.number().min(0).max(1).default(0.2),
    stopLoss: z.number().min(0).max(1).default(0.05),
    takeProfit: z.number().min(0).max(1).default(0.1)
  }).default({
    maxPositionSize: 0.1,
    maxDrawdown: 0.2,
    stopLoss: 0.05,
    takeProfit: 0.1
  }),
  parameters: z.record(z.any()).default({})
})

// API Routes
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const action = searchParams.get('action')
    const strategyId = searchParams.get('strategyId')
    const userId = searchParams.get('userId')

    switch (action) {
      case 'get-history':
        if (!strategyId) {
          return NextResponse.json({ error: 'Strategy ID is required' }, { status: 400 })
        }
        const history = await backtestingEngine.getBacktestHistory(strategyId)
        return NextResponse.json(history)

      case 'get-strategies':
        if (!userId) {
          return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
        }
        const strategies = await db.strategy.findMany({
          where: { userId },
          include: {
            performance: {
              orderBy: { date: 'desc' },
              take: 5
            }
          },
          orderBy: { updatedAt: 'desc' }
        })
        return NextResponse.json(strategies)

      case 'get-performance':
        if (!strategyId) {
          return NextResponse.json({ error: 'Strategy ID is required' }, { status: 400 })
        }
        const performance = await db.strategyPerformance.findMany({
          where: { strategyId },
          orderBy: { date: 'desc' },
          take: 50
        })
        return NextResponse.json(performance)

      case 'get-available-symbols':
        // Get available symbols from the database
        const stocks = await db.stock.findMany({
          where: { isActive: true },
          select: { symbol: true, name: true, sector: true },
          orderBy: { symbol: 'asc' },
          take: 100
        })
        return NextResponse.json(stocks)

      case 'get-backtest-status':
        if (!strategyId) {
          return NextResponse.json({ error: 'Strategy ID is required' }, { status: 400 })
        }
        // Check if there's a recent backtest running
        const recentPerformance = await db.strategyPerformance.findFirst({
          where: { strategyId },
          orderBy: { date: 'desc' }
        })
        
        return NextResponse.json({
          isRunning: false, // Simplified for now
          lastBacktest: recentPerformance?.date || null,
          status: 'ready'
        })

      default:
        return NextResponse.json({ error: 'Invalid action parameter' }, { status: 400 })
    }
  } catch (error) {
    console.error('Backtesting API GET Error:', error)
    return NextResponse.json(
      { error: 'Failed to process backtesting request' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { action } = body

    switch (action) {
      case 'run-backtest':
        // Validate backtest configuration
        const validatedConfig = backtestConfigSchema.parse(body.config)
        
        // Verify strategy exists and belongs to user
        const strategy = await db.strategy.findFirst({
          where: {
            id: validatedConfig.strategyId,
            userId: validatedConfig.userId
          }
        })
        
        if (!strategy) {
          return NextResponse.json({ error: 'Strategy not found or access denied' }, { status: 404 })
        }
        
        // Run backtest
        console.log(`Starting backtest for strategy ${validatedConfig.strategyId}`)
        const result = await backtestingEngine.runBacktest(validatedConfig)
        
        return NextResponse.json({
          success: true,
          backtestId: result.id,
          summary: result.summary,
          message: 'Backtest completed successfully'
        })

      case 'create-strategy':
        // Validate strategy configuration
        const validatedStrategy = strategyConfigSchema.parse(body)
        
        // Create strategy in database
        const newStrategy = await db.strategy.create({
          data: {
            userId: body.userId,
            name: validatedStrategy.name,
            description: validatedStrategy.description,
            type: validatedStrategy.type,
            config: JSON.stringify(validatedStrategy.config),
            isActive: validatedStrategy.isActive,
            isPaperTrading: validatedStrategy.isPaperTrading
          }
        })
        
        return NextResponse.json({
          success: true,
          strategy: newStrategy,
          message: 'Strategy created successfully'
        })

      case 'update-strategy':
        const { strategyId, ...updateData } = body
        
        if (!strategyId) {
          return NextResponse.json({ error: 'Strategy ID is required' }, { status: 400 })
        }
        
        // Update strategy
        const updatedStrategy = await db.strategy.update({
          where: { id: strategyId },
          data: {
            name: updateData.name,
            description: updateData.description,
            type: updateData.type,
            config: updateData.config ? JSON.stringify(updateData.config) : undefined,
            isActive: updateData.isActive,
            isPaperTrading: updateData.isPaperTrading,
            updatedAt: new Date()
          }
        })
        
        return NextResponse.json({
          success: true,
          strategy: updatedStrategy,
          message: 'Strategy updated successfully'
        })

      case 'delete-strategy':
        const deleteStrategyId = body.strategyId
        
        if (!deleteStrategyId) {
          return NextResponse.json({ error: 'Strategy ID is required' }, { status: 400 })
        }
        
        // Delete strategy and related data
        await db.strategyPerformance.deleteMany({
          where: { strategyId: deleteStrategyId }
        })
        
        await db.strategy.delete({
          where: { id: deleteStrategyId }
        })
        
        return NextResponse.json({
          success: true,
          message: 'Strategy deleted successfully'
        })

      case 'compare-strategies':
        // Validate comparison configuration
        const validatedComparison = backtestComparisonSchema.parse(body)
        
        // Verify all strategies exist and belong to user
        const strategies = await db.strategy.findMany({
          where: {
            id: { in: validatedComparison.strategyIds },
            userId: validatedComparison.userId
          }
        })
        
        if (strategies.length !== validatedComparison.strategyIds.length) {
          return NextResponse.json({ error: 'One or more strategies not found or access denied' }, { status: 404 })
        }
        
        // Run comparison
        const comparison = await backtestingEngine.compareStrategies(
          validatedComparison.strategyIds,
          {
            userId: validatedComparison.userId,
            startDate: validatedComparison.startDate,
            endDate: validatedComparison.endDate,
            initialCapital: validatedComparison.initialCapital,
            symbols: validatedComparison.symbols,
            timeframe: validatedComparison.timeframe,
            commission: validatedComparison.commission,
            slippage: validatedComparison.slippage,
            riskManagement: validatedComparison.riskManagement,
            parameters: validatedComparison.parameters
          }
        )
        
        return NextResponse.json({
          success: true,
          comparison,
          message: 'Strategy comparison completed successfully'
        })

      case 'optimize-parameters':
        // Parameter optimization request
        const { strategyId: optStrategyId, parameterRanges, optimizationConfig } = body
        
        if (!optStrategyId) {
          return NextResponse.json({ error: 'Strategy ID is required' }, { status: 400 })
        }
        
        // This would trigger parameter optimization (simplified response for now)
        return NextResponse.json({
          success: true,
          optimizationId: `opt_${Date.now()}`,
          message: 'Parameter optimization started',
          estimatedTime: '2-5 minutes'
        })

      case 'export-backtest':
        const { backtestId, format } = body
        
        if (!backtestId) {
          return NextResponse.json({ error: 'Backtest ID is required' }, { status: 400 })
        }
        
        // Generate export data (simplified)
        const exportData = {
          backtestId,
          exportFormat: format || 'json',
          timestamp: new Date().toISOString(),
          downloadUrl: `/api/backtesting/download/${backtestId}.${format || 'json'}`
        }
        
        return NextResponse.json({
          success: true,
          export: exportData,
          message: 'Export prepared successfully'
        })

      case 'validate-configuration':
        // Validate backtest configuration without running
        try {
          const configToValidate = backtestConfigSchema.parse(body.config)
          
          // Additional validation logic
          const startDate = new Date(configToValidate.startDate)
          const endDate = new Date(configToValidate.endDate)
          
          if (startDate >= endDate) {
            return NextResponse.json({ 
              valid: false, 
              errors: ['Start date must be before end date'] 
            })
          }
          
          if (configToValidate.symbols.length > 20) {
            return NextResponse.json({ 
              valid: false, 
              errors: ['Maximum 20 symbols allowed per backtest'] 
            })
          }
          
          const daysDiff = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)
          if (daysDiff > 365 * 5) { // 5 years max
            return NextResponse.json({ 
              valid: false, 
              errors: ['Backtest period cannot exceed 5 years'] 
            })
          }
          
          return NextResponse.json({
            valid: true,
            message: 'Configuration is valid',
            estimatedDuration: this.estimateBacktestDuration(configToValidate)
          })
          
        } catch (validationError) {
          return NextResponse.json({ 
            valid: false, 
            errors: [validationError.message] 
          })
        }

      default:
        return NextResponse.json({ error: 'Invalid action parameter' }, { status: 400 })
    }
  } catch (error) {
    console.error('Backtesting API POST Error:', error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: 'Validation failed',
        details: error.errors
      }, { status: 400 })
    }
    
    return NextResponse.json(
      { error: 'Failed to process backtesting request' },
      { status: 500 }
    )
  }
}

// Helper function to estimate backtest duration
function estimateBacktestDuration(config: any): string {
  const startDate = new Date(config.startDate)
  const endDate = new Date(config.endDate)
  const daysDiff = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)
  const symbolCount = config.symbols.length
  
  // Rough estimation based on data points
  let dataPoints = 0
  switch (config.timeframe) {
    case '1m':
      dataPoints = daysDiff * 24 * 60 * symbolCount
      break
    case '5m':
      dataPoints = daysDiff * 24 * 12 * symbolCount
      break
    case '15m':
      dataPoints = daysDiff * 24 * 4 * symbolCount
      break
    case '30m':
      dataPoints = daysDiff * 24 * 2 * symbolCount
      break
    case '1h':
      dataPoints = daysDiff * 24 * symbolCount
      break
    case '1d':
      dataPoints = daysDiff * symbolCount
      break
  }
  
  // Estimate processing time (rough approximation)
  const estimatedSeconds = dataPoints / 1000 // 1000 data points per second
  
  if (estimatedSeconds < 60) {
    return `${Math.ceil(estimatedSeconds)} seconds`
  } else if (estimatedSeconds < 3600) {
    return `${Math.ceil(estimatedSeconds / 60)} minutes`
  } else {
    return `${Math.ceil(estimatedSeconds / 3600)} hours`
  }
}