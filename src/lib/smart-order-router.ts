import { db } from '@/lib/db'
import { EnhancedNEPSEAPIClient } from '@/app/api/nepse/route'

// Circuit Breaker Implementation
class CircuitBreaker {
  private failureCount: number = 0
  private lastFailureTime: number = 0
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED'
  private threshold: number = 5
  private timeout: number = 60000 // 1 minute

  constructor(threshold: number = 5, timeout: number = 60000) {
    this.threshold = threshold
    this.timeout = timeout
  }

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.state === 'OPEN') {
      if (Date.now() - this.lastFailureTime > this.timeout) {
        this.state = 'HALF_OPEN'
      } else {
        throw new Error('Circuit breaker is OPEN - service unavailable')
      }
    }

    try {
      const result = await operation()
      this.onSuccess()
      return result
    } catch (error) {
      this.onFailure()
      throw error
    }
  }

  private onSuccess() {
    this.failureCount = 0
    this.state = 'CLOSED'
  }

  private onFailure() {
    this.failureCount++
    this.lastFailureTime = Date.now()
    
    if (this.failureCount >= this.threshold) {
      this.state = 'OPEN'
    }
  }

  getState(): string {
    return this.state
  }

  reset() {
    this.failureCount = 0
    this.state = 'CLOSED'
    this.lastFailureTime = 0
  }
}

// Order Routing Types
interface OrderRoute {
  brokerId: string
  brokerName: string
  priority: number
  commission: number
  latency: number
  successRate: number
  maxOrderSize: number
  supportedMarkets: string[]
  isActive: boolean
  specialCapabilities?: string[]
}

interface RoutingDecision {
  selectedBroker: OrderRoute
  alternativeBrokers: OrderRoute[]
  reason: string
  estimatedCost: number
  estimatedTime: number
  marketImpact?: any
  confidence?: number
  riskFactors?: string[]
}

interface LiquidityPool {
  exchange: string
  symbol: string
  bid: number
  ask: number
  volume: number
  timestamp: string
}

// Enhanced Smart Order Router Class
export class SmartOrderRouter {
  private nepseClient: EnhancedNEPSEAPIClient
  private brokers: OrderRoute[]
  private liquidityPools: Map<string, LiquidityPool[]>
  private routingAnalytics: Map<string, any>
  private circuitBreaker: CircuitBreaker

  constructor() {
    this.nepseClient = new EnhancedNEPSEAPIClient()
    this.brokers = []
    this.liquidityPools = new Map()
    this.routingAnalytics = new Map()
    this.circuitBreaker = new CircuitBreaker()
    this.initializeBrokers()
  }

  private initializeBrokers() {
    // Initialize with sample broker configurations
    this.brokers = [
      {
        brokerId: 'broker1',
        brokerName: 'Global Securities',
        priority: 1,
        commission: 0.001, // 0.1%
        latency: 50, // 50ms
        successRate: 0.98,
        maxOrderSize: 10000000,
        supportedMarkets: ['NEPSE', 'ALL'],
        isActive: true
      },
      {
        brokerId: 'broker2',
        brokerName: 'Nepal Investment',
        priority: 2,
        commission: 0.0015, // 0.15%
        latency: 75, // 75ms
        successRate: 0.96,
        maxOrderSize: 5000000,
        supportedMarkets: ['NEPSE', 'ALL'],
        isActive: true
      },
      {
        brokerId: 'broker3',
        brokerName: 'Himalayan Capital',
        priority: 3,
        commission: 0.002, // 0.2%
        latency: 100, // 100ms
        successRate: 0.94,
        maxOrderSize: 8000000,
        supportedMarkets: ['NEPSE', 'ALL'],
        isActive: true
      }
    ]
  }

  // Enhanced routing decision function with advanced features
  async routeOrder(orderRequest: any): Promise<RoutingDecision> {
    const {
      symbol,
      quantity,
      orderType,
      price,
      userId,
      isUrgent = false,
      maxSlippage = 0.02 // 2% default max slippage
    } = orderRequest

    // Check circuit breaker before processing
    if (this.circuitBreaker.getState() === 'OPEN') {
      throw new Error('Smart Order Router is currently unavailable due to system issues')
    }

    return this.circuitBreaker.execute(async () => {
      // Get current market data with enhanced information
      const marketData = await this.nepseClient.getStockData(symbol, true)
      
      // Get real-time market depth for liquidity analysis
      const marketDepth = await this.nepseClient.getMarketDepth(symbol)
      
      // Get available liquidity pools from multiple venues
      const liquidityPools = await this.getLiquidityPools(symbol)
      
      // Calculate market impact
      const marketImpact = this.calculateMarketImpact(orderRequest, marketDepth, liquidityPools)
      
      // Filter eligible brokers based on order requirements
      const eligibleBrokers = this.brokers.filter(broker => 
        broker.isActive && 
        broker.maxOrderSize >= quantity &&
        broker.supportedMarkets.includes('NEPSE') &&
        this.isBrokerSuitableForOrder(broker, orderRequest, marketImpact)
      )

      if (eligibleBrokers.length === 0) {
        throw new Error('No eligible brokers available for this order')
      }

      // Enhanced broker scoring with multiple factors
      const brokerScores = await Promise.all(
        eligibleBrokers.map(async (broker) => {
          const score = await this.calculateEnhancedBrokerScore(
            broker, 
            orderRequest, 
            marketData, 
            liquidityPools,
            marketImpact
          )
          return { broker, score }
        })
      )

      // Sort by score (lower is better)
      brokerScores.sort((a, b) => a.score - b.score)

      const selectedBroker = brokerScores[0].broker
      const alternativeBrokers = brokerScores.slice(1, 3).map(item => item.broker)

      // Generate routing explanation
      const routingReason = this.getEnhancedRoutingReason(
        brokerScores[0].score, 
        orderRequest, 
        marketImpact,
        selectedBroker
      )

      const routingDecision: RoutingDecision = {
        selectedBroker,
        alternativeBrokers,
        reason: routingReason,
        estimatedCost: this.calculateEstimatedCost(selectedBroker, orderRequest),
        estimatedTime: this.calculateEstimatedExecutionTime(selectedBroker, orderRequest, marketImpact),
        marketImpact,
        confidence: this.calculateRoutingConfidence(brokerScores[0].score, marketImpact),
        riskFactors: this.assessRoutingRisks(orderRequest, selectedBroker, marketData)
      }

      // Store routing analytics
      this.storeRoutingAnalytics(orderRequest, routingDecision)

      return routingDecision
    })
  }

  // Enhanced broker scoring with multiple factors
  private async calculateEnhancedBrokerScore(
    broker: OrderRoute, 
    orderRequest: any, 
    marketData: any,
    liquidityPools: LiquidityPool[],
    marketImpact: any
  ): Promise<number> {
    let score = 0

    // 1. Cost factor (25% weight)
    const cost = this.calculateEstimatedCost(broker, orderRequest)
    const costScore = (cost / orderRequest.quantity) * 1000 // Normalize to basis points
    score += costScore * 0.25

    // 2. Latency factor (20% weight)
    score += broker.latency * 0.2

    // 3. Success rate factor (15% weight)
    score += (1 - broker.successRate) * 1000 * 0.15

    // 4. Liquidity factor (15% weight)
    const liquidityScore = await this.calculateEnhancedLiquidityScore(broker, liquidityPools, orderRequest)
    score += liquidityScore * 0.15

    // 5. Market impact factor (10% weight)
    const impactScore = marketImpact.estimatedImpact * 1000
    score += impactScore * 0.1

    // 6. Broker reliability factor (10% weight)
    const reliabilityScore = this.calculateBrokerReliabilityScore(broker)
    score += reliabilityScore * 0.1

    // 7. Priority factor (5% weight)
    score += (broker.priority - 1) * 5

    // 8. Recent performance factor (bonus/penalty)
    const recentPerformance = this.getRecentBrokerPerformance(broker.brokerId)
    score += recentPerformance * 50

    return score
  }

  // Calculate market impact of the order
  private calculateMarketImpact(orderRequest: any, marketDepth: MarketDepth, liquidityPools: LiquidityPool[]): any {
    const { symbol, quantity, side } = orderRequest
    
    // Calculate impact based on order book depth
    let cumulativeQuantity = 0
    let weightedPrice = 0
    let impactPrice = 0
    
    const relevantLevels = side === 'BUY' ? marketDepth.asks : marketDepth.bids
    
    for (const level of relevantLevels) {
      if (cumulativeQuantity < quantity) {
        const levelQuantity = Math.min(level.quantity, quantity - cumulativeQuantity)
        weightedPrice += level.price * levelQuantity
        cumulativeQuantity += levelQuantity
        impactPrice = level.price
      } else {
        break
      }
    }
    
    const averagePrice = weightedPrice / Math.min(cumulativeQuantity, quantity)
    const midPrice = (marketDepth.bids[0]?.price + marketDepth.asks[0]?.price) / 2 || 0
    const priceImpact = Math.abs(averagePrice - midPrice) / midPrice
    
    return {
      estimatedImpact: priceImpact,
      estimatedSlippage: priceImpact,
      confidence: cumulativeQuantity >= quantity ? 1 : cumulativeQuantity / quantity,
      averageExecutionPrice: averagePrice,
      marketDepthUtilization: cumulativeQuantity / quantity
    }
  }

  // Enhanced liquidity scoring
  private async calculateEnhancedLiquidityScore(
    broker: OrderRoute, 
    liquidityPools: LiquidityPool[], 
    orderRequest: any
  ): Promise<number> {
    if (liquidityPools.length === 0) return 1000
    
    const { quantity } = orderRequest
    let totalAvailableLiquidity = 0
    let weightedLiquidityScore = 0
    
    for (const pool of liquidityPools) {
      const availableLiquidity = Math.min(pool.volume, quantity)
      totalAvailableLiquidity += availableLiquidity
      
      // Score based on proximity to current market price
      const priceScore = this.calculatePriceProximityScore(pool, orderRequest)
      weightedLiquidityScore += availableLiquidity * priceScore
    }
    
    const liquidityRatio = totalAvailableLiquidity / quantity
    const normalizedScore = Math.max(0, 1000 - (1000 / Math.max(liquidityRatio, 0.1)))
    
    return normalizedScore
  }

  // Calculate price proximity score for liquidity
  private calculatePriceProximityScore(pool: LiquidityPool, orderRequest: any): number {
    // This would calculate how close the liquidity price is to the desired execution price
    // For now, return a neutral score
    return 1.0
  }

  // Calculate broker reliability score
  private calculateBrokerReliabilityScore(broker: OrderRoute): number {
    // Factors: uptime, error rate, compliance history, etc.
    const uptimeScore = broker.successRate * 100
    const errorRateScore = (1 - broker.successRate) * 200
    const complianceScore = 100 // Assuming good compliance
    
    return (uptimeScore - errorRateScore + complianceScore) / 3
  }

  // Get recent broker performance
  private getRecentBrokerPerformance(brokerId: string): number {
    // This would fetch recent performance metrics from the database
    // For now, return neutral performance
    return 0
  }

  // Check if broker is suitable for the order
  private isBrokerSuitableForOrder(broker: OrderRoute, orderRequest: any, marketImpact: any): boolean {
    const { orderType, quantity, isUrgent } = orderRequest
    
    // Check if broker supports the order type
    if (orderType === 'ICEBERG' || orderType === 'TWAP') {
      return broker.specialCapabilities?.includes(orderType) || false
    }
    
    // For urgent orders, prioritize low latency
    if (isUrgent && broker.latency > 100) {
      return false
    }
    
    // For large orders, check if broker can handle the size without excessive impact
    if (quantity > 1000000 && marketImpact.estimatedImpact > 0.05) {
      return broker.maxOrderSize >= quantity * 1.5 // Buffer for large orders
    }
    
    return true
  }

  // Calculate estimated execution time
  private calculateEstimatedExecutionTime(broker: OrderRoute, orderRequest: any, marketImpact: any): number {
    let baseTime = broker.latency
    
    // Add time based on order complexity
    if (orderRequest.orderType === 'ICEBERG') {
      baseTime += 5000 // Additional time for iceberg execution
    } else if (orderRequest.orderType === 'TWAP') {
      baseTime += orderRequest.twapDuration || 300000 // TWAP duration
    }
    
    // Add time based on market impact
    baseTime += marketImpact.estimatedImpact * 10000
    
    return baseTime
  }

  // Calculate routing confidence
  private calculateRoutingConfidence(score: number, marketImpact: any): number {
    // Higher score = lower confidence
    const maxScore = 1000
    const normalizedScore = Math.min(score, maxScore) / maxScore
    const baseConfidence = 1 - normalizedScore
    
    // Adjust based on market impact
    const impactAdjustment = Math.max(0, 1 - marketImpact.estimatedImpact * 10)
    
    return Math.max(0, Math.min(1, baseConfidence * impactAdjustment))
  }

  // Assess routing risks
  private assessRoutingRisks(orderRequest: any, broker: OrderRoute, marketData: any): string[] {
    const risks: string[] = []
    
    // Market volatility risk
    if (marketData.changePercent > 5) {
      risks.push('HIGH_VOLATILITY')
    }
    
    // Liquidity risk
    if (orderRequest.quantity > marketData.volume * 0.1) {
      risks.push('LIQUIDITY_RISK')
    }
    
    // Circuit breaker risk
    if (marketData.isCircuitHit) {
      risks.push('CIRCUIT_BREAKER_ACTIVE')
    }
    
    // Broker capacity risk
    if (orderRequest.quantity > broker.maxOrderSize * 0.8) {
      risks.push('BROKER_CAPACITY_LIMIT')
    }
    
    return risks
  }

  // Enhanced routing reason explanation
  private getEnhancedRoutingReason(
    score: number, 
    orderRequest: any, 
    marketImpact: any,
    broker: OrderRoute
  ): string {
    if (score < 100) {
      return `Optimal routing: ${broker.brokerName} provides best combination of cost, speed, and reliability for this ${orderRequest.orderType} order`
    }
    
    if (score < 200) {
      return `Good routing: ${broker.brokerName} selected based on competitive pricing and acceptable execution time`
    }
    
    if (score < 300) {
      return `Fair routing: ${broker.brokerName} chosen with consideration for market impact and liquidity constraints`
    }
    
    return `Basic routing: Limited options available, ${broker.brokerName} selected as best available option`
  }

  // Store routing analytics
  private storeRoutingAnalytics(orderRequest: any, routingDecision: RoutingDecision) {
    const analyticsKey = `${orderRequest.symbol}_${Date.now()}`
    this.routingAnalytics.set(analyticsKey, {
      orderRequest,
      routingDecision,
      timestamp: new Date().toISOString()
    })
  }

  // Calculate broker score for routing decision
  private calculateBrokerScore(
    broker: OrderRoute, 
    orderRequest: any, 
    marketData: any,
    liquidityPools: LiquidityPool[]
  ): number {
    let score = 0

    // 1. Cost factor (40% weight)
    const cost = this.calculateEstimatedCost(broker, orderRequest)
    const costScore = (cost / orderRequest.quantity) * 1000 // Normalize to basis points
    score += costScore * 0.4

    // 2. Latency factor (30% weight)
    score += broker.latency * 0.3

    // 3. Success rate factor (20% weight)
    score += (1 - broker.successRate) * 1000 * 0.2

    // 4. Liquidity factor (10% weight)
    const liquidityScore = this.calculateLiquidityScore(broker, liquidityPools)
    score += liquidityScore * 0.1

    // 5. Priority factor (bonus for higher priority)
    score += (broker.priority - 1) * 10

    return score
  }

  // Calculate estimated cost including commission
  private calculateEstimatedCost(broker: OrderRoute, orderRequest: any): number {
    const { quantity, price } = orderRequest
    const orderValue = quantity * (price || 0)
    const commission = orderValue * broker.commission
    return commission
  }

  // Calculate liquidity score
  private calculateLiquidityScore(broker: OrderRoute, liquidityPools: LiquidityPool[]): number {
    if (liquidityPools.length === 0) return 1000 // High score if no liquidity data
    
    const bestLiquidity = liquidityPools.reduce((best, current) => 
      current.volume > best.volume ? current : best
    )
    
    // Lower score is better (more liquidity)
    return Math.max(0, 1000 - bestLiquidity.volume / 1000)
  }

  // Get routing reason explanation
  private getRoutingReason(score: number, orderRequest: any): string {
    if (score < 100) return 'Optimal routing: Best cost and latency combination'
    if (score < 200) return 'Good routing: Balanced cost and speed'
    if (score < 300) return 'Fair routing: Acceptable cost and speed'
    return 'Basic routing: Limited options available'
  }

  // Get liquidity pools for a symbol
  private async getLiquidityPools(symbol: string): Promise<LiquidityPool[]> {
    try {
      // In a real implementation, this would fetch from multiple exchanges
      const mockLiquidityPools: LiquidityPool[] = [
        {
          exchange: 'NEPSE',
          symbol,
          bid: 1000,
          ask: 1002,
          volume: 50000,
          timestamp: new Date().toISOString()
        },
        {
          exchange: 'Secondary',
          symbol,
          bid: 999,
          ask: 1003,
          volume: 30000,
          timestamp: new Date().toISOString()
        }
      ]
      
      this.liquidityPools.set(symbol, mockLiquidityPools)
      return mockLiquidityPools
    } catch (error) {
      console.error('Error fetching liquidity pools:', error)
      return []
    }
  }

  // Execute order through selected broker
  async executeRoutedOrder(routingDecision: RoutingDecision, orderRequest: any): Promise<any> {
    const { selectedBroker } = routingDecision
    
    try {
      // Add broker-specific information to order
      const enhancedOrder = {
        ...orderRequest,
        brokerId: selectedBroker.brokerId,
        brokerName: selectedBroker.brokerName,
        routingInfo: {
          decision: routingDecision,
          timestamp: new Date().toISOString()
        }
      }

      // Execute order through NEPSE API
      const result = await this.nepseClient.placeOrder(enhancedOrder)

      // Log routing decision for analytics
      await this.logRoutingDecision(routingDecision, orderRequest, result)

      return {
        ...result,
        routing: routingDecision
      }
    } catch (error) {
      // If primary broker fails, try alternative brokers
      console.error(`Primary broker ${selectedBroker.brokerName} failed, trying alternatives...`)
      
      for (const altBroker of routingDecision.alternativeBrokers) {
        try {
          const altOrder = {
            ...orderRequest,
            brokerId: altBroker.brokerId,
            brokerName: altBroker.brokerName
          }
          
          const altResult = await this.nepseClient.placeOrder(altOrder)
          
          return {
            ...altResult,
            routing: {
              ...routingDecision,
              selectedBroker: altBroker,
              reason: `Failed with ${selectedBroker.brokerName}, succeeded with ${altBroker.brokerName}`
            }
          }
        } catch (altError) {
          console.error(`Alternative broker ${altBroker.brokerName} also failed`)
          continue
        }
      }

      throw new Error('All brokers failed to execute the order')
    }
  }

  // Log routing decision for analytics
  private async logRoutingDecision(
    routingDecision: RoutingDecision, 
    orderRequest: any, 
    result: any
  ) {
    try {
      await db.routingLog.create({
        data: {
          userId: orderRequest.userId,
          symbol: orderRequest.symbol,
          orderType: orderRequest.orderType,
          quantity: orderRequest.quantity,
          price: orderRequest.price,
          selectedBroker: routingDecision.selectedBroker.brokerId,
          alternativeBrokers: routingDecision.alternativeBrokers.map(b => b.brokerId),
          routingReason: routingDecision.reason,
          estimatedCost: routingDecision.estimatedCost,
          estimatedTime: routingDecision.estimatedTime,
          actualCost: this.calculateActualCost(result),
          actualTime: Date.now() - new Date(orderRequest.timestamp || Date.now()).getTime(),
          success: result.status !== 'REJECTED',
          timestamp: new Date()
        }
      })
    } catch (error) {
      console.error('Error logging routing decision:', error)
    }
  }

  // Calculate actual execution cost
  private calculateActualCost(result: any): number {
    // This would calculate the actual cost based on execution details
    return result.commission || 0
  }

  // Get routing analytics
  async getRoutingAnalytics(userId?: string) {
    const where: any = {}
    if (userId) {
      where.userId = userId
    }

    const routingLogs = await db.routingLog.findMany({
      where,
      orderBy: { timestamp: 'desc' },
      take: 1000
    })

    const analytics = {
      totalOrders: routingLogs.length,
      successfulOrders: routingLogs.filter(log => log.success).length,
      averageCost: routingLogs.reduce((sum, log) => sum + log.actualCost, 0) / routingLogs.length,
      averageTime: routingLogs.reduce((sum, log) => sum + log.actualTime, 0) / routingLogs.length,
      brokerUsage: {} as Record<string, number>,
      costEfficiency: {} as Record<string, number>
    }

    // Calculate broker usage statistics
    routingLogs.forEach(log => {
      analytics.brokerUsage[log.selectedBroker] = (analytics.brokerUsage[log.selectedBroker] || 0) + 1
      
      if (!analytics.costEfficiency[log.selectedBroker]) {
        analytics.costEfficiency[log.selectedBroker] = []
      }
      analytics.costEfficiency[log.selectedBroker].push({
        estimated: log.estimatedCost,
        actual: log.actualCost
      })
    })

    return analytics
  }

  // Update broker performance metrics
  async updateBrokerPerformance(brokerId: string, performance: {
    successRate?: number
    latency?: number
    commission?: number
  }) {
    const brokerIndex = this.brokers.findIndex(b => b.brokerId === brokerId)
    if (brokerIndex !== -1) {
      this.brokers[brokerIndex] = {
        ...this.brokers[brokerIndex],
        ...performance
      }
    }
  }

  // Get broker status
  getBrokerStatus() {
    return this.brokers.map(broker => ({
      ...broker,
      status: broker.isActive ? 'ACTIVE' : 'INACTIVE',
      performance: {
        successRate: broker.successRate,
        latency: broker.latency,
        commission: broker.commission
      }
    }))
  }
}

// Create singleton instance
export const smartOrderRouter = new SmartOrderRouter()