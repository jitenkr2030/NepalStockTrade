import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

// Circuit Breaker Configuration
const CIRCUIT_BREAKER_CONFIG = {
  // Market-wide circuit breakers
  market: {
    level1: { threshold: 0.10, duration: 900000 }, // 10% drop, 15 min halt
    level2: { threshold: 0.15, duration: 1800000 }, // 15% drop, 30 min halt
    level3: { threshold: 0.20, duration: 3600000 }, // 20% drop, 60 min halt
    cooldownPeriod: 300000 // 5 min cooldown between triggers
  },
  
  // Individual stock circuit breakers
  stock: {
    threshold: 0.10, // 10% price movement
    duration: 300000, // 5 min halt
    cooldownPeriod: 180000 // 3 min cooldown
  },
  
  // System circuit breakers
  system: {
    maxOrdersPerSecond: 100,
    maxErrorRate: 0.05, // 5% error rate
    maxLatency: 5000, // 5 seconds
    recoveryTime: 300000 // 5 min recovery time
  },
  
  // Volume circuit breakers
  volume: {
    maxVolumeMultiplier: 5, // 5x average volume
    lookbackPeriod: 3600000, // 1 hour lookback
    cooldownPeriod: 300000 // 5 min cooldown
  }
}

// Circuit Breaker Types
interface CircuitBreakerState {
  status: 'CLOSED' | 'OPEN' | 'HALF_OPEN'
  triggeredAt: string
  triggeredBy: string
  threshold: number
  duration: number
  cooldownUntil: string
  metadata: any
}

interface MarketCircuitBreaker {
  index: string
  currentState: CircuitBreakerState
  historicalTriggers: CircuitBreakerState[]
  lastTriggered: string
  triggerCount: number
}

interface StockCircuitBreaker {
  symbol: string
  currentState: CircuitBreakerState
  historicalTriggers: CircuitBreakerState[]
  lastTriggered: string
  triggerCount: number
  circuitLimit: number
}

interface SystemCircuitBreaker {
  component: string
  currentState: CircuitBreakerState
  metrics: {
    errorRate: number
    latency: number
    throughput: number
  }
  lastHealthCheck: string
}

interface CircuitBreakerResponse {
  marketBreakers: MarketCircuitBreaker[]
  stockBreakers: StockCircuitBreaker[]
  systemBreakers: SystemCircuitBreaker[]
  globalStatus: 'NORMAL' | 'CAUTION' | 'HALTED' | 'EMERGENCY'
  activeBreakers: number
  recommendations: string[]
}

// Validation schemas
const triggerCircuitBreakerSchema = z.object({
  type: z.enum(['market', 'stock', 'system', 'volume']),
  identifier: z.string(), // index name, stock symbol, or component name
  threshold: z.number(),
  reason: z.string(),
  metadata: z.any().optional()
})

const resetCircuitBreakerSchema = z.object({
  type: z.enum(['market', 'stock', 'system']),
  identifier: z.string(),
  reason: z.string()
})

// In-memory storage for circuit breakers
const marketBreakers = new Map<string, MarketCircuitBreaker>()
const stockBreakers = new Map<string, StockCircuitBreaker>()
const systemBreakers = new Map<string, SystemCircuitBreaker>()

// Circuit Breaker Service Class
class CircuitBreakerService {
  private monitoringInterval: NodeJS.Timeout | null = null
  private marketDataCache = new Map<string, any>()
  private volumeHistory = new Map<string, Array<{ timestamp: number; volume: number }>>()

  constructor() {
    this.initializeMonitoring()
    this.initializeDefaultBreakers()
  }

  private initializeMonitoring() {
    // Start monitoring every 30 seconds
    this.monitoringInterval = setInterval(() => {
      this.checkAllCircuitBreakers()
    }, 30000)
  }

  private initializeDefaultBreakers() {
    // Initialize market circuit breakers for major indices
    const indices = ['NEPSE', 'NEPSE Banking', 'NEPSE HydroPower']
    indices.forEach(index => {
      marketBreakers.set(index, {
        index,
        currentState: {
          status: 'CLOSED',
          triggeredAt: '',
          triggeredBy: '',
          threshold: 0,
          duration: 0,
          cooldownUntil: ''
        },
        historicalTriggers: [],
        lastTriggered: '',
        triggerCount: 0
      })
    })
  }

  // Market Circuit Breaker Methods
  async checkMarketCircuitBreaker(index: string, currentPrice: number, previousClose: number): Promise<boolean> {
    const priceChange = (currentPrice - previousClose) / previousClose
    const absoluteChange = Math.abs(priceChange)

    // Check each circuit breaker level
    for (const [level, config] of Object.entries(CIRCUIT_BREAKER_CONFIG.market)) {
      if (absoluteChange >= config.threshold) {
        return await this.triggerMarketCircuitBreaker(index, level, priceChange, config)
      }
    }

    return false
  }

  private async triggerMarketCircuitBreaker(
    index: string, 
    level: string, 
    priceChange: number, 
    config: any
  ): Promise<boolean> {
    const breaker = marketBreakers.get(index)
    if (!breaker) return false

    // Check if in cooldown period
    if (this.isInCooldown(breaker.currentState.cooldownUntil)) {
      return false
    }

    // Trigger circuit breaker
    const newState: CircuitBreakerState = {
      status: 'OPEN',
      triggeredAt: new Date().toISOString(),
      triggeredBy: `market_${level}`,
      threshold: config.threshold,
      duration: config.duration,
      cooldownUntil: new Date(Date.now() + config.duration + CIRCUIT_BREAKER_CONFIG.market.cooldownPeriod).toISOString(),
      metadata: {
        priceChange,
        level,
        index
      }
    }

    breaker.currentState = newState
    breaker.historicalTriggers.push(newState)
    breaker.lastTriggered = newState.triggeredAt
    breaker.triggerCount++

    // Log the trigger
    console.log(`Market circuit breaker triggered for ${index}: ${level} level`)

    // Schedule automatic reset
    setTimeout(() => {
      this.resetMarketCircuitBreaker(index, 'Automatic reset after cooldown period')
    }, config.duration)

    return true
  }

  private resetMarketCircuitBreaker(index: string, reason: string): void {
    const breaker = marketBreakers.get(index)
    if (!breaker) return

    breaker.currentState = {
      status: 'CLOSED',
      triggeredAt: '',
      triggeredBy: '',
      threshold: 0,
      duration: 0,
      cooldownUntil: ''
    }

    console.log(`Market circuit breaker reset for ${index}: ${reason}`)
  }

  // Stock Circuit Breaker Methods
  async checkStockCircuitBreaker(symbol: string, currentPrice: number, previousClose: number): Promise<boolean> {
    const priceChange = Math.abs((currentPrice - previousClose) / previousClose)
    
    if (priceChange >= CIRCUIT_BREAKER_CONFIG.stock.threshold) {
      return await this.triggerStockCircuitBreaker(symbol, priceChange)
    }

    return false
  }

  private async triggerStockCircuitBreaker(symbol: string, priceChange: number): Promise<boolean> {
    const breaker = stockBreakers.get(symbol)
    if (!breaker) {
      // Create new breaker for this stock
      const newBreaker: StockCircuitBreaker = {
        symbol,
        currentState: {
          status: 'CLOSED',
          triggeredAt: '',
          triggeredBy: '',
          threshold: 0,
          duration: 0,
          cooldownUntil: ''
        },
        historicalTriggers: [],
        lastTriggered: '',
        triggerCount: 0,
        circuitLimit: CIRCUIT_BREAKER_CONFIG.stock.threshold
      }
      stockBreakers.set(symbol, newBreaker)
    }

    const breakerData = stockBreakers.get(symbol)!
    
    // Check if in cooldown period
    if (this.isInCooldown(breakerData.currentState.cooldownUntil)) {
      return false
    }

    // Trigger circuit breaker
    const newState: CircuitBreakerState = {
      status: 'OPEN',
      triggeredAt: new Date().toISOString(),
      triggeredBy: 'stock_price_movement',
      threshold: CIRCUIT_BREAKER_CONFIG.stock.threshold,
      duration: CIRCUIT_BREAKER_CONFIG.stock.duration,
      cooldownUntil: new Date(Date.now() + CIRCUIT_BREAKER_CONFIG.stock.duration + CIRCUIT_BREAKER_CONFIG.stock.cooldownPeriod).toISOString(),
      metadata: {
        priceChange,
        symbol
      }
    }

    breakerData.currentState = newState
    breakerData.historicalTriggers.push(newState)
    breakerData.lastTriggered = newState.triggeredAt
    breakerData.triggerCount++

    console.log(`Stock circuit breaker triggered for ${symbol}: ${priceChange.toFixed(2)}% movement`)

    // Schedule automatic reset
    setTimeout(() => {
      this.resetStockCircuitBreaker(symbol, 'Automatic reset after cooldown period')
    }, CIRCUIT_BREAKER_CONFIG.stock.duration)

    return true
  }

  private resetStockCircuitBreaker(symbol: string, reason: string): void {
    const breaker = stockBreakers.get(symbol)
    if (!breaker) return

    breaker.currentState = {
      status: 'CLOSED',
      triggeredAt: '',
      triggeredBy: '',
      threshold: 0,
      duration: 0,
      cooldownUntil: ''
    }

    console.log(`Stock circuit breaker reset for ${symbol}: ${reason}`)
  }

  // System Circuit Breaker Methods
  async checkSystemCircuitBreaker(component: string, metrics: any): Promise<boolean> {
    const config = CIRCUIT_BREAKER_CONFIG.system
    
    let shouldTrigger = false
    let triggerReason = ''

    // Check error rate
    if (metrics.errorRate > config.maxErrorRate) {
      shouldTrigger = true
      triggerReason = `High error rate: ${(metrics.errorRate * 100).toFixed(1)}%`
    }

    // Check latency
    if (metrics.latency > config.maxLatency) {
      shouldTrigger = true
      triggerReason = `High latency: ${metrics.latency}ms`
    }

    // Check throughput (orders per second)
    if (metrics.throughput > config.maxOrdersPerSecond) {
      shouldTrigger = true
      triggerReason = `High throughput: ${metrics.throughput} orders/sec`
    }

    if (shouldTrigger) {
      return await this.triggerSystemCircuitBreaker(component, triggerReason, metrics)
    }

    return false
  }

  private async triggerSystemCircuitBreaker(component: string, reason: string, metrics: any): Promise<boolean> {
    const breaker = systemBreakers.get(component)
    if (!breaker) {
      // Create new breaker for this component
      const newBreaker: SystemCircuitBreaker = {
        component,
        currentState: {
          status: 'CLOSED',
          triggeredAt: '',
          triggeredBy: '',
          threshold: 0,
          duration: 0,
          cooldownUntil: ''
        },
        metrics: {
          errorRate: 0,
          latency: 0,
          throughput: 0
        },
        lastHealthCheck: new Date().toISOString()
      }
      systemBreakers.set(component, newBreaker)
    }

    const breakerData = systemBreakers.get(component)!
    
    // Check if in cooldown period
    if (this.isInCooldown(breakerData.currentState.cooldownUntil)) {
      return false
    }

    // Trigger circuit breaker
    const newState: CircuitBreakerState = {
      status: 'OPEN',
      triggeredAt: new Date().toISOString(),
      triggeredBy: 'system_metrics',
      threshold: 1, // System breakers are binary
      duration: CIRCUIT_BREAKER_CONFIG.system.recoveryTime,
      cooldownUntil: new Date(Date.now() + CIRCUIT_BREAKER_CONFIG.system.recoveryTime).toISOString(),
      metadata: {
        reason,
        metrics,
        component
      }
    }

    breakerData.currentState = newState
    breakerData.metrics = metrics
    breakerData.lastHealthCheck = new Date().toISOString()

    console.log(`System circuit breaker triggered for ${component}: ${reason}`)

    // Schedule automatic reset
    setTimeout(() => {
      this.resetSystemCircuitBreaker(component, 'Automatic reset after recovery period')
    }, CIRCUIT_BREAKER_CONFIG.system.recoveryTime)

    return true
  }

  private resetSystemCircuitBreaker(component: string, reason: string): void {
    const breaker = systemBreakers.get(component)
    if (!breaker) return

    breaker.currentState = {
      status: 'CLOSED',
      triggeredAt: '',
      triggeredBy: '',
      threshold: 0,
      duration: 0,
      cooldownUntil: ''
    }

    console.log(`System circuit breaker reset for ${component}: ${reason}`)
  }

  // Volume Circuit Breaker Methods
  async checkVolumeCircuitBreaker(symbol: string, currentVolume: number): Promise<boolean> {
    const config = CIRCUIT_BREAKER_CONFIG.volume
    const history = this.volumeHistory.get(symbol) || []
    
    // Add current volume to history
    history.push({ timestamp: Date.now(), volume: currentVolume })
    
    // Keep only recent history
    const cutoff = Date.now() - config.lookbackPeriod
    const recentHistory = history.filter(h => h.timestamp > cutoff)
    this.volumeHistory.set(symbol, recentHistory)
    
    if (recentHistory.length < 2) return false
    
    // Calculate average volume
    const avgVolume = recentHistory.reduce((sum, h) => sum + h.volume, 0) / recentHistory.length
    const volumeMultiplier = currentVolume / avgVolume
    
    if (volumeMultiplier > config.maxVolumeMultiplier) {
      return await this.triggerVolumeCircuitBreaker(symbol, volumeMultiplier, avgVolume)
    }

    return false
  }

  private async triggerVolumeCircuitBreaker(symbol: string, multiplier: number, avgVolume: number): Promise<boolean> {
    // Use stock circuit breaker for volume triggers
    const breaker = stockBreakers.get(symbol)
    if (!breaker) return false

    // Check if in cooldown period
    if (this.isInCooldown(breaker.currentState.cooldownUntil)) {
      return false
    }

    // Trigger circuit breaker
    const newState: CircuitBreakerState = {
      status: 'OPEN',
      triggeredAt: new Date().toISOString(),
      triggeredBy: 'volume_spike',
      threshold: CIRCUIT_BREAKER_CONFIG.volume.maxVolumeMultiplier,
      duration: CIRCUIT_BREAKER_CONFIG.stock.duration,
      cooldownUntil: new Date(Date.now() + CIRCUIT_BREAKER_CONFIG.stock.duration + CIRCUIT_BREAKER_CONFIG.stock.cooldownPeriod).toISOString(),
      metadata: {
        volumeMultiplier: multiplier,
        averageVolume: avgVolume,
        symbol
      }
    }

    breaker.currentState = newState
    breaker.historicalTriggers.push(newState)
    breaker.lastTriggered = newState.triggeredAt
    breaker.triggerCount++

    console.log(`Volume circuit breaker triggered for ${symbol}: ${multiplier.toFixed(1)}x average volume`)

    // Schedule automatic reset
    setTimeout(() => {
      this.resetStockCircuitBreaker(symbol, 'Automatic reset after volume cooldown period')
    }, CIRCUIT_BREAKER_CONFIG.stock.duration)

    return true
  }

  // Helper Methods
  private isInCooldown(cooldownUntil: string): boolean {
    if (!cooldownUntil) return false
    return new Date(cooldownUntil) > new Date()
  }

  private checkAllCircuitBreakers(): void {
    // This would be called periodically to check all circuit breakers
    // In a real implementation, this would fetch current market data and check conditions
    console.log('Checking all circuit breakers...')
  }

  // Public API Methods
  async getCircuitBreakerStatus(): Promise<CircuitBreakerResponse> {
    const marketBreakersArray = Array.from(marketBreakers.values())
    const stockBreakersArray = Array.from(stockBreakers.values())
    const systemBreakersArray = Array.from(systemBreakers.values())

    const activeBreakers = [
      ...marketBreakersArray.filter(b => b.currentState.status === 'OPEN'),
      ...stockBreakersArray.filter(b => b.currentState.status === 'OPEN'),
      ...systemBreakersArray.filter(b => b.currentState.status === 'OPEN')
    ].length

    let globalStatus: 'NORMAL' | 'CAUTION' | 'HALTED' | 'EMERGENCY' = 'NORMAL'
    
    if (activeBreakers >= 5) globalStatus = 'EMERGENCY'
    else if (activeBreakers >= 3) globalStatus = 'HALTED'
    else if (activeBreakers >= 1) globalStatus = 'CAUTION'

    const recommendations = this.generateRecommendations(globalStatus, activeBreakers)

    return {
      marketBreakers: marketBreakersArray,
      stockBreakers: stockBreakersArray,
      systemBreakers: systemBreakersArray,
      globalStatus,
      activeBreakers,
      recommendations
    }
  }

  private generateRecommendations(status: string, activeBreakers: number): string[] {
    const recommendations: string[] = []

    switch (status) {
      case 'NORMAL':
        recommendations.push('All systems operating normally')
        break
      case 'CAUTION':
        recommendations.push('Monitor market conditions closely')
        recommendations.push('Consider reducing position sizes')
        break
      case 'HALTED':
        recommendations.push('Trading halted for affected instruments')
        recommendations.push('Wait for circuit breaker reset')
        recommendations.push('Review open positions')
        break
      case 'EMERGENCY':
        recommendations.push('EMERGENCY: Multiple circuit breakers triggered')
        recommendations.push('All trading suspended')
        recommendations.push('Contact support immediately')
        recommendations.push('Review risk exposure')
        break
    }

    if (activeBreakers > 0) {
      recommendations.push(`${activeBreakers} active circuit breaker(s)`)
    }

    return recommendations
  }

  async triggerCircuitBreaker(data: any): Promise<{ success: boolean; message: string }> {
    const { type, identifier, threshold, reason, metadata } = data

    try {
      switch (type) {
        case 'market':
          await this.triggerMarketCircuitBreaker(identifier, 'manual', threshold, {
            threshold,
            duration: CIRCUIT_BREAKER_CONFIG.market.level1.duration,
            cooldownPeriod: CIRCUIT_BREAKER_CONFIG.market.cooldownPeriod
          })
          break
        case 'stock':
          await this.triggerStockCircuitBreaker(identifier, threshold)
          break
        case 'system':
          await this.triggerSystemCircuitBreaker(identifier, reason, metadata || {})
          break
        default:
          return { success: false, message: 'Invalid circuit breaker type' }
      }

      return { success: true, message: `Circuit breaker triggered for ${identifier}` }
    } catch (error) {
      return { success: false, message: `Failed to trigger circuit breaker: ${error}` }
    }
  }

  async resetCircuitBreaker(data: any): Promise<{ success: boolean; message: string }> {
    const { type, identifier, reason } = data

    try {
      switch (type) {
        case 'market':
          this.resetMarketCircuitBreaker(identifier, reason)
          break
        case 'stock':
          this.resetStockCircuitBreaker(identifier, reason)
          break
        case 'system':
          this.resetSystemCircuitBreaker(identifier, reason)
          break
        default:
          return { success: false, message: 'Invalid circuit breaker type' }
      }

      return { success: true, message: `Circuit breaker reset for ${identifier}` }
    } catch (error) {
      return { success: false, message: `Failed to reset circuit breaker: ${error}` }
    }
  }
}

// Create service instance
const circuitBreakerService = new CircuitBreakerService()

// API Routes
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const action = searchParams.get('action')

    switch (action) {
      case 'status':
        const status = await circuitBreakerService.getCircuitBreakerStatus()
        return NextResponse.json(status)

      case 'market':
        const index = searchParams.get('index')
        if (!index) {
          return NextResponse.json({ error: 'Index parameter is required' }, { status: 400 })
        }
        const marketBreaker = marketBreakers.get(index)
        return NextResponse.json(marketBreaker || null)

      case 'stock':
        const symbol = searchParams.get('symbol')
        if (!symbol) {
          return NextResponse.json({ error: 'Symbol parameter is required' }, { status: 400 })
        }
        const stockBreaker = stockBreakers.get(symbol)
        return NextResponse.json(stockBreaker || null)

      case 'system':
        const component = searchParams.get('component')
        if (!component) {
          return NextResponse.json({ error: 'Component parameter is required' }, { status: 400 })
        }
        const systemBreaker = systemBreakers.get(component)
        return NextResponse.json(systemBreaker || null)

      default:
        return NextResponse.json({ error: 'Invalid action parameter' }, { status: 400 })
    }
  } catch (error) {
    console.error('Circuit Breaker API GET Error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch circuit breaker status' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { action } = body

    switch (action) {
      case 'trigger':
        const triggerData = triggerCircuitBreakerSchema.parse(body)
        const triggerResult = await circuitBreakerService.triggerCircuitBreaker(triggerData)
        return NextResponse.json(triggerResult)

      case 'reset':
        const resetData = resetCircuitBreakerSchema.parse(body)
        const resetResult = await circuitBreakerService.resetCircuitBreaker(resetData)
        return NextResponse.json(resetResult)

      case 'check-market':
        const { index, currentPrice, previousClose } = body
        const marketResult = await circuitBreakerService.checkMarketCircuitBreaker(index, currentPrice, previousClose)
        return NextResponse.json({ triggered: marketResult })

      case 'check-stock':
        const { symbol, stockCurrentPrice, stockPreviousClose } = body
        const stockResult = await circuitBreakerService.checkStockCircuitBreaker(symbol, stockCurrentPrice, stockPreviousClose)
        return NextResponse.json({ triggered: stockResult })

      case 'check-volume':
        const { volumeSymbol, currentVolume } = body
        const volumeResult = await circuitBreakerService.checkVolumeCircuitBreaker(volumeSymbol, currentVolume)
        return NextResponse.json({ triggered: volumeResult })

      case 'check-system':
        const { component, metrics } = body
        const systemResult = await circuitBreakerService.checkSystemCircuitBreaker(component, metrics)
        return NextResponse.json({ triggered: systemResult })

      default:
        return NextResponse.json({ error: 'Invalid action parameter' }, { status: 400 })
    }
  } catch (error) {
    console.error('Circuit Breaker API POST Error:', error)
    return NextResponse.json(
      { error: 'Failed to process circuit breaker request' },
      { status: 500 }
    )
  }
}