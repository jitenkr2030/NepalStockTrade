import { db } from '@/lib/db'
import { EnhancedNEPSEAPIClient } from '@/app/api/nepse/route'
import { SmartOrderRouter } from '@/lib/smart-order-router'

// Backtesting Engine Configuration
interface BacktestConfig {
  strategyId: string
  userId: string
  startDate: string
  endDate: string
  initialCapital: number
  symbols: string[]
  timeframe: '1m' | '5m' | '15m' | '30m' | '1h' | '1d'
  commission: number
  slippage: number
  riskManagement: {
    maxPositionSize: number
    maxDrawdown: number
    stopLoss: number
    takeProfit: number
  }
  parameters: Record<string, any>
}

// Backtesting Result Types
interface BacktestResult {
  id: string
  config: BacktestConfig
  summary: {
    totalReturn: number
    totalReturnPercent: number
    annualizedReturn: number
    sharpeRatio: number
    sortinoRatio: number
    maxDrawdown: number
    calmarRatio: number
    winRate: number
    profitFactor: number
    totalTrades: number
    winningTrades: number
    losingTrades: number
    averageWin: number
    averageLoss: number
    largestWin: number
    largestLoss: number
    averageHoldingPeriod: number
    beta: number
    alpha: number
    informationRatio: number
  }
  equity: Array<{
    date: string
    equity: number
    returns: number
    drawdown: number
  }>
  trades: Array<{
    id: string
    symbol: string
    type: 'BUY' | 'SELL'
    quantity: number
    price: number
    timestamp: string
    pnl: number
    cumulativePnl: number
    reason: string
    holdingPeriod: number
  }>
  riskMetrics: {
    var_95: number
    var_99: number
    expectedShortfall: number
    beta: number
    correlation: Record<string, number>
    volatility: number
  }
  drawdownPeriods: Array<{
    startDate: string
    endDate: string
    depth: number
    duration: number
  }>
  performanceBySymbol: Record<string, {
    totalReturn: number
    tradesCount: number
    winRate: number
    sharpeRatio: number
  }>
}

interface StrategySignal {
  timestamp: string
  symbol: string
  action: 'BUY' | 'SELL' | 'HOLD'
  strength: number
  price: number
  confidence: number
  reason: string
}

interface MarketDataPoint {
  timestamp: string
  symbol: string
  open: number
  high: number
  low: number
  close: number
  volume: number
  vwap?: number
  indicators?: Record<string, number>
}

// Comprehensive Backtesting Engine
export class BacktestingEngine {
  private nepseClient: EnhancedNEPSEAPIClient
  private orderRouter: SmartOrderRouter
  private marketDataCache: Map<string, MarketDataPoint[]> = new Map()
  private signalsCache: Map<string, StrategySignal[]> = new Map()

  constructor() {
    this.nepseClient = new EnhancedNEPSEAPIClient()
    this.orderRouter = new SmartOrderRouter()
  }

  // Main backtesting execution method
  async runBacktest(config: BacktestConfig): Promise<BacktestResult> {
    console.log(`Starting backtest for strategy ${config.strategyId}`)
    
    const backtestId = `backtest_${config.strategyId}_${Date.now()}`
    
    try {
      // 1. Fetch and prepare historical data
      const historicalData = await this.fetchHistoricalData(config)
      
      // 2. Generate strategy signals
      const signals = await this.generateStrategySignals(config, historicalData)
      
      // 3. Execute backtest simulation
      const executionResult = await this.executeBacktest(config, historicalData, signals)
      
      // 4. Calculate performance metrics
      const performanceMetrics = this.calculatePerformanceMetrics(executionResult, config)
      
      // 5. Calculate risk metrics
      const riskMetrics = this.calculateRiskMetrics(executionResult, config)
      
      // 6. Analyze drawdowns
      const drawdownPeriods = this.analyzeDrawdowns(executionResult.equity)
      
      // 7. Generate performance by symbol
      const performanceBySymbol = this.calculatePerformanceBySymbol(executionResult.trades, config.symbols)
      
      const result: BacktestResult = {
        id: backtestId,
        config,
        summary: performanceMetrics,
        equity: executionResult.equity,
        trades: executionResult.trades,
        riskMetrics,
        drawdownPeriods,
        performanceBySymbol
      }
      
      // 8. Store results in database
      await this.storeBacktestResult(result)
      
      console.log(`Backtest completed successfully for strategy ${config.strategyId}`)
      return result
      
    } catch (error) {
      console.error(`Backtest failed for strategy ${config.strategyId}:`, error)
      throw error
    }
  }

  // Fetch historical market data
  private async fetchHistoricalData(config: BacktestConfig): Promise<Map<string, MarketDataPoint[]>> {
    const dataMap = new Map<string, MarketDataPoint[]>()
    
    for (const symbol of config.symbols) {
      try {
        // Fetch historical data from database or API
        const marketData = await this.fetchSymbolHistoricalData(symbol, config.startDate, config.endDate, config.timeframe)
        
        // Calculate technical indicators
        const dataWithIndicators = await this.calculateTechnicalIndicators(marketData, config.parameters)
        
        dataMap.set(symbol, dataWithIndicators)
        this.marketDataCache.set(symbol, dataWithIndicators)
        
      } catch (error) {
        console.error(`Failed to fetch historical data for ${symbol}:`, error)
        throw new Error(`Failed to fetch historical data for symbol ${symbol}`)
      }
    }
    
    return dataMap
  }

  // Fetch historical data for a specific symbol
  private async fetchSymbolHistoricalData(
    symbol: string, 
    startDate: string, 
    endDate: string, 
    timeframe: string
  ): Promise<MarketDataPoint[]> {
    
    // Try to fetch from database first
    const dbData = await db.marketData.findMany({
      where: {
        stock: {
          symbol: symbol
        },
        timestamp: {
          gte: new Date(startDate),
          lte: new Date(endDate)
        }
      },
      orderBy: {
        timestamp: 'asc'
      }
    })

    if (dbData.length > 0) {
      return dbData.map(data => ({
        timestamp: data.timestamp.toISOString(),
        symbol,
        open: data.open,
        high: data.high,
        low: data.low,
        close: data.close,
        volume: data.volume,
        vwap: data.vwap || undefined
      }))
    }

    // If no data in database, fetch from NEPSE API (simulated)
    console.log(`No historical data found for ${symbol}, generating synthetic data`)
    return this.generateSyntheticHistoricalData(symbol, startDate, endDate, timeframe)
  }

  // Generate synthetic historical data for testing
  private generateSyntheticHistoricalData(
    symbol: string, 
    startDate: string, 
    endDate: string, 
    timeframe: string
  ): MarketDataPoint[] {
    const data: MarketDataPoint[] = []
    const start = new Date(startDate)
    const end = new Date(endDate)
    let current = new Date(start)
    
    let basePrice = 1000 + Math.random() * 500 // Base price between 1000-1500
    let volatility = 0.02 // 2% daily volatility
    
    while (current <= end) {
      const randomWalk = (Math.random() - 0.5) * volatility
      basePrice = basePrice * (1 + randomWalk)
      
      const dailyVolatility = volatility * basePrice
      const high = basePrice + Math.random() * dailyVolatility
      const low = basePrice - Math.random() * dailyVolatility
      const open = basePrice + (Math.random() - 0.5) * dailyVolatility * 0.5
      const close = basePrice + (Math.random() - 0.5) * dailyVolatility * 0.5
      
      data.push({
        timestamp: current.toISOString(),
        symbol,
        open: Math.max(open, low),
        high: Math.max(high, open, close),
        low: Math.min(low, open, close),
        close: Math.max(close, low),
        volume: Math.floor(Math.random() * 100000) + 10000,
        vwap: (open + high + low + close) / 4
      })
      
      // Move to next time period based on timeframe
      switch (timeframe) {
        case '1m':
          current.setMinutes(current.getMinutes() + 1)
          break
        case '5m':
          current.setMinutes(current.getMinutes() + 5)
          break
        case '15m':
          current.setMinutes(current.getMinutes() + 15)
          break
        case '30m':
          current.setMinutes(current.getMinutes() + 30)
          break
        case '1h':
          current.setHours(current.getHours() + 1)
          break
        case '1d':
          current.setDate(current.getDate() + 1)
          break
      }
    }
    
    return data
  }

  // Calculate technical indicators
  private async calculateTechnicalIndicators(
    data: MarketDataPoint[], 
    parameters: Record<string, any>
  ): Promise<MarketDataPoint[]> {
    
    return data.map((point, index) => {
      const indicators: Record<string, number> = {}
      
      // Simple Moving Average (SMA)
      if (parameters.smaPeriod) {
        indicators.sma = this.calculateSMA(data, index, parameters.smaPeriod)
      }
      
      // Exponential Moving Average (EMA)
      if (parameters.emaPeriod) {
        indicators.ema = this.calculateEMA(data, index, parameters.emaPeriod)
      }
      
      // Relative Strength Index (RSI)
      if (parameters.rsiPeriod) {
        indicators.rsi = this.calculateRSI(data, index, parameters.rsiPeriod)
      }
      
      // MACD
      if (parameters.macdFast && parameters.macdSlow && parameters.macdSignal) {
        const macd = this.calculateMACD(data, index, parameters.macdFast, parameters.macdSlow, parameters.macdSignal)
        indicators.macd = macd.macd
        indicators.macdSignal = macd.signal
        indicators.macdHistogram = macd.histogram
      }
      
      // Bollinger Bands
      if (parameters.bbPeriod && parameters.bbStdDev) {
        const bb = this.calculateBollingerBands(data, index, parameters.bbPeriod, parameters.bbStdDev)
        indicators.bbUpper = bb.upper
        indicators.bbMiddle = bb.middle
        indicators.bbLower = bb.lower
      }
      
      // Volume Weighted Average Price (VWAP)
      indicators.vwap = this.calculateVWAP(data, index)
      
      return {
        ...point,
        indicators
      }
    })
  }

  // Technical indicator calculation methods
  private calculateSMA(data: MarketDataPoint[], index: number, period: number): number {
    if (index < period - 1) return 0
    
    const sum = data.slice(index - period + 1, index + 1).reduce((acc, point) => acc + point.close, 0)
    return sum / period
  }

  private calculateEMA(data: MarketDataPoint[], index: number, period: number): number {
    if (index === 0) return data[0].close
    
    const multiplier = 2 / (period + 1)
    const prevEMA = this.calculateEMA(data, index - 1, period)
    return data[index].close * multiplier + prevEMA * (1 - multiplier)
  }

  private calculateRSI(data: MarketDataPoint[], index: number, period: number): number {
    if (index < period) return 50
    
    const gains: number[] = []
    const losses: number[] = []
    
    for (let i = 1; i <= period; i++) {
      const change = data[index - i].close - data[index - i - 1].close
      if (change > 0) gains.push(change)
      else losses.push(Math.abs(change))
    }
    
    const avgGain = gains.reduce((a, b) => a + b, 0) / period
    const avgLoss = losses.reduce((a, b) => a + b, 0) / period
    
    if (avgLoss === 0) return 100
    
    const rs = avgGain / avgLoss
    return 100 - (100 / (1 + rs))
  }

  private calculateMACD(data: MarketDataPoint[], index: number, fast: number, slow: number, signal: number) {
    const emaFast = this.calculateEMA(data, index, fast)
    const emaSlow = this.calculateEMA(data, index, slow)
    const macd = emaFast - emaSlow
    
    // Calculate signal line (EMA of MACD)
    const macdHistory = []
    for (let i = 0; i <= index; i++) {
      const fastEma = this.calculateEMA(data, i, fast)
      const slowEma = this.calculateEMA(data, i, slow)
      macdHistory.push(fastEma - slowEma)
    }
    
    const signalLine = this.calculateEMA(
      macdHistory.map((value, i) => ({ close: value, timestamp: data[i].timestamp } as MarketDataPoint)),
      index,
      signal
    )
    
    return {
      macd,
      signal: signalLine,
      histogram: macd - signalLine
    }
  }

  private calculateBollingerBands(data: MarketDataPoint[], index: number, period: number, stdDev: number) {
    const sma = this.calculateSMA(data, index, period)
    
    if (index < period - 1) {
      return { upper: sma, middle: sma, lower: sma }
    }
    
    const prices = data.slice(index - period + 1, index + 1).map(p => p.close)
    const mean = prices.reduce((a, b) => a + b, 0) / period
    const variance = prices.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / period
    const standardDeviation = Math.sqrt(variance)
    
    return {
      upper: sma + (standardDeviation * stdDev),
      middle: sma,
      lower: sma - (standardDeviation * stdDev)
    }
  }

  private calculateVWAP(data: MarketDataPoint[], index: number): number {
    if (index === 0) return data[0].close
    
    let cumulativeVolume = 0
    let cumulativeVolumePrice = 0
    
    for (let i = 0; i <= index; i++) {
      cumulativeVolume += data[i].volume
      cumulativeVolumePrice += data[i].volume * data[i].close
    }
    
    return cumulativeVolumePrice / cumulativeVolume
  }

  // Generate strategy signals based on configuration
  private async generateStrategySignals(
    config: BacktestConfig, 
    historicalData: Map<string, MarketDataPoint[]>
  ): Promise<Map<string, StrategySignal[]>> {
    
    const signalsMap = new Map<string, StrategySignal[]>()
    
    for (const symbol of config.symbols) {
      const data = historicalData.get(symbol) || []
      const signals: StrategySignal[] = []
      
      for (let i = 0; i < data.length; i++) {
        const signal = this.generateSignalForDataPoint(data[i], i, data, config)
        if (signal) {
          signals.push(signal)
        }
      }
      
      signalsMap.set(symbol, signals)
      this.signalsCache.set(symbol, signals)
    }
    
    return signalsMap
  }

  // Generate signal for a specific data point
  private generateSignalForDataPoint(
    dataPoint: MarketDataPoint, 
    index: number, 
    data: MarketDataPoint[], 
    config: BacktestConfig
  ): StrategySignal | null {
    
    const { type, parameters } = config
    
    switch (type) {
      case 'MOVING_AVERAGE':
        return this.generateMovingAverageSignal(dataPoint, index, data, parameters)
      
      case 'RSI':
        return this.generateRSISignal(dataPoint, index, data, parameters)
      
      case 'MACD':
        return this.generateMACDSignal(dataPoint, index, data, parameters)
      
      case 'ARBITRAGE':
        return this.generateArbitrageSignal(dataPoint, index, data, parameters)
      
      default:
        return null
    }
  }

  // Strategy signal generation methods
  private generateMovingAverageSignal(
    dataPoint: MarketDataPoint, 
    index: number, 
    data: MarketDataPoint[], 
    parameters: Record<string, any>
  ): StrategySignal | null {
    
    if (!dataPoint.indicators || !dataPoint.indicators.sma) return null
    
    const fastMA = dataPoint.indicators.sma
    const slowMA = this.calculateSMA(data, index, parameters.slowPeriod || 20)
    
    if (index === 0) return null
    
    const prevFastMA = this.calculateSMA(data, index - 1, parameters.fastPeriod || 10)
    const prevSlowMA = this.calculateSMA(data, index - 1, parameters.slowPeriod || 20)
    
    // Golden cross (fast MA crosses above slow MA)
    if (fastMA > slowMA && prevFastMA <= prevSlowMA) {
      return {
        timestamp: dataPoint.timestamp,
        symbol: dataPoint.symbol,
        action: 'BUY',
        strength: Math.abs(fastMA - slowMA) / slowMA,
        price: dataPoint.close,
        confidence: 0.8,
        reason: 'Golden cross - fast MA crossed above slow MA'
      }
    }
    
    // Death cross (fast MA crosses below slow MA)
    if (fastMA < slowMA && prevFastMA >= prevSlowMA) {
      return {
        timestamp: dataPoint.timestamp,
        symbol: dataPoint.symbol,
        action: 'SELL',
        strength: Math.abs(fastMA - slowMA) / slowMA,
        price: dataPoint.close,
        confidence: 0.8,
        reason: 'Death cross - fast MA crossed below slow MA'
      }
    }
    
    return null
  }

  private generateRSISignal(
    dataPoint: MarketDataPoint, 
    index: number, 
    data: MarketDataPoint[], 
    parameters: Record<string, any>
  ): StrategySignal | null {
    
    if (!dataPoint.indicators || !dataPoint.indicators.rsi) return null
    
    const rsi = dataPoint.indicators.rsi
    const oversold = parameters.oversold || 30
    const overbought = parameters.overbought || 70
    
    if (rsi < oversold) {
      return {
        timestamp: dataPoint.timestamp,
        symbol: dataPoint.symbol,
        action: 'BUY',
        strength: (oversold - rsi) / oversold,
        price: dataPoint.close,
        confidence: Math.min((oversold - rsi) / oversold, 1),
        reason: `RSI oversold condition (${rsi.toFixed(2)})`
      }
    }
    
    if (rsi > overbought) {
      return {
        timestamp: dataPoint.timestamp,
        symbol: dataPoint.symbol,
        action: 'SELL',
        strength: (rsi - overbought) / (100 - overbought),
        price: dataPoint.close,
        confidence: Math.min((rsi - overbought) / (100 - overbought), 1),
        reason: `RSI overbought condition (${rsi.toFixed(2)})`
      }
    }
    
    return null
  }

  private generateMACDSignal(
    dataPoint: MarketDataPoint, 
    index: number, 
    data: MarketDataPoint[], 
    parameters: Record<string, any>
  ): StrategySignal | null {
    
    if (!dataPoint.indicators || !dataPoint.indicators.macd || !dataPoint.indicators.macdSignal) return null
    
    const macd = dataPoint.indicators.macd
    const signal = dataPoint.indicators.macdSignal
    const histogram = dataPoint.indicators.macdHistogram
    
    if (index === 0) return null
    
    const prevMACD = data[index - 1].indicators?.macd || 0
    const prevSignal = data[index - 1].indicators?.macdSignal || 0
    const prevHistogram = prevMACD - prevSignal
    
    // MACD crosses above signal line
    if (histogram > 0 && prevHistogram <= 0) {
      return {
        timestamp: dataPoint.timestamp,
        symbol: dataPoint.symbol,
        action: 'BUY',
        strength: Math.abs(histogram),
        price: dataPoint.close,
        confidence: Math.min(Math.abs(histogram) * 10, 1),
        reason: 'MACD bullish crossover'
      }
    }
    
    // MACD crosses below signal line
    if (histogram < 0 && prevHistogram >= 0) {
      return {
        timestamp: dataPoint.timestamp,
        symbol: dataPoint.symbol,
        action: 'SELL',
        strength: Math.abs(histogram),
        price: dataPoint.close,
        confidence: Math.min(Math.abs(histogram) * 10, 1),
        reason: 'MACD bearish crossover'
      }
    }
    
    return null
  }

  private generateArbitrageSignal(
    dataPoint: MarketDataPoint, 
    index: number, 
    data: MarketDataPoint[], 
    parameters: Record<string, any>
  ): StrategySignal | null {
    
    // For arbitrage, we would need multiple symbols and price relationships
    // This is a simplified implementation
    if (index < 10) return null
    
    const currentPrice = dataPoint.close
    const avgPrice = data.slice(index - 10, index).reduce((sum, d) => sum + d.close, 0) / 10
    const deviation = (currentPrice - avgPrice) / avgPrice
    
    const threshold = parameters.threshold || 0.02 // 2% deviation threshold
    
    if (Math.abs(deviation) > threshold) {
      return {
        timestamp: dataPoint.timestamp,
        symbol: dataPoint.symbol,
        action: deviation > 0 ? 'SELL' : 'BUY',
        strength: Math.abs(deviation),
        price: dataPoint.close,
        confidence: Math.min(Math.abs(deviation) / threshold, 1),
        reason: `Price deviation ${((deviation * 100).toFixed(2))}% from mean`
      }
    }
    
    return null
  }

  // Execute backtest simulation
  private async executeBacktest(
    config: BacktestConfig,
    historicalData: Map<string, MarketDataPoint[]>,
    signals: Map<string, StrategySignal[]>
  ): Promise<{
    equity: Array<{ date: string; equity: number; returns: number; drawdown: number }>
    trades: Array<{
      id: string
      symbol: string
      type: 'BUY' | 'SELL'
      quantity: number
      price: number
      timestamp: string
      pnl: number
      cumulativePnl: number
      reason: string
      holdingPeriod: number
    }>
  }> {
    
    const equity: Array<{ date: string; equity: number; returns: number; drawdown: number }> = []
    const trades: any[] = []
    
    let currentEquity = config.initialCapital
    let maxEquity = config.initialCapital
    const positions: Map<string, { quantity: number; avgPrice: number; buyDate: string }> = new Map()
    
    // Combine all signals and sort by timestamp
    const allSignals: StrategySignal[] = []
    signals.forEach((symbolSignals, symbol) => {
      allSignals.push(...symbolSignals)
    })
    allSignals.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
    
    // Process each signal
    for (const signal of allSignals) {
      const dataPoint = this.findDataPointAtTimestamp(historicalData.get(signal.symbol) || [], signal.timestamp)
      if (!dataPoint) continue
      
      const position = positions.get(signal.symbol)
      
      if (signal.action === 'BUY' && (!position || position.quantity === 0)) {
        // Execute buy order
        const positionSize = Math.min(
          config.riskManagement.maxPositionSize * currentEquity,
          currentEquity * 0.2 // Max 20% per position
        )
        
        const quantity = Math.floor(positionSize / dataPoint.close)
        const commission = quantity * dataPoint.close * config.commission
        const totalCost = (quantity * dataPoint.close) + commission
        
        if (totalCost <= currentEquity) {
          positions.set(signal.symbol, {
            quantity,
            avgPrice: dataPoint.close,
            buyDate: signal.timestamp
          })
          
          currentEquity -= totalCost
          
          trades.push({
            id: `trade_${Date.now()}_${Math.random()}`,
            symbol: signal.symbol,
            type: 'BUY',
            quantity,
            price: dataPoint.close,
            timestamp: signal.timestamp,
            pnl: -commission,
            cumulativePnl: config.initialCapital - currentEquity,
            reason: signal.reason,
            holdingPeriod: 0
          })
        }
      } else if (signal.action === 'SELL' && position && position.quantity > 0) {
        // Execute sell order
        const sellPrice = dataPoint.close * (1 - config.slippage)
        const commission = position.quantity * sellPrice * config.commission
        const proceeds = (position.quantity * sellPrice) - commission
        
        const pnl = (position.quantity * sellPrice) - (position.quantity * position.avgPrice) - commission
        currentEquity += proceeds
        
        const holdingPeriod = new Date(signal.timestamp).getTime() - new Date(position.buyDate).getTime()
        
        trades.push({
          id: `trade_${Date.now()}_${Math.random()}`,
          symbol: signal.symbol,
          type: 'SELL',
          quantity: position.quantity,
          price: sellPrice,
          timestamp: signal.timestamp,
          pnl,
          cumulativePnl: currentEquity - config.initialCapital,
          reason: signal.reason,
          holdingPeriod
        })
        
        positions.delete(signal.symbol)
      }
      
      // Update equity curve
      maxEquity = Math.max(maxEquity, currentEquity)
      const drawdown = ((maxEquity - currentEquity) / maxEquity) * 100
      const returns = currentEquity > 0 ? ((currentEquity - config.initialCapital) / config.initialCapital) * 100 : 0
      
      equity.push({
        date: signal.timestamp,
        equity: currentEquity,
        returns,
        drawdown
      })
    }
    
    // Close all remaining positions at the end
    for (const [symbol, position] of positions) {
      const lastDataPoint = historicalData.get(symbol)?.[historicalData.get(symbol)!.length - 1]
      if (lastDataPoint) {
        const sellPrice = lastDataPoint.close * (1 - config.slippage)
        const commission = position.quantity * sellPrice * config.commission
        const proceeds = (position.quantity * sellPrice) - commission
        
        const pnl = (position.quantity * sellPrice) - (position.quantity * position.avgPrice) - commission
        currentEquity += proceeds
        
        const holdingPeriod = new Date(lastDataPoint.timestamp).getTime() - new Date(position.buyDate).getTime()
        
        trades.push({
          id: `trade_${Date.now()}_${Math.random()}`,
          symbol,
          type: 'SELL',
          quantity: position.quantity,
          price: sellPrice,
          timestamp: lastDataPoint.timestamp,
          pnl,
          cumulativePnl: currentEquity - config.initialCapital,
          reason: 'Position closed at end of backtest',
          holdingPeriod
        })
      }
    }
    
    return { equity, trades }
  }

  // Helper method to find data point at specific timestamp
  private findDataPointAtTimestamp(data: MarketDataPoint[], timestamp: string): MarketDataPoint | null {
    const targetTime = new Date(timestamp).getTime()
    
    // Find closest data point
    let closest = data[0]
    let minDiff = Math.abs(new Date(closest.timestamp).getTime() - targetTime)
    
    for (const point of data) {
      const diff = Math.abs(new Date(point.timestamp).getTime() - targetTime)
      if (diff < minDiff) {
        minDiff = diff
        closest = point
      }
    }
    
    return minDiff < 5 * 60 * 1000 ? closest : null // Within 5 minutes
  }

  // Calculate comprehensive performance metrics
  private calculatePerformanceMetrics(
    executionResult: any, 
    config: BacktestConfig
  ): BacktestResult['summary'] {
    
    const { equity, trades } = executionResult
    const initialCapital = config.initialCapital
    const finalEquity = equity.length > 0 ? equity[equity.length - 1].equity : initialCapital
    
    // Basic returns
    const totalReturn = finalEquity - initialCapital
    const totalReturnPercent = (totalReturn / initialCapital) * 100
    
    // Time-based calculations
    const startDate = new Date(config.startDate)
    const endDate = new Date(config.endDate)
    const years = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24 * 365)
    const annualizedReturn = Math.pow(1 + totalReturnPercent / 100, 1 / years) - 1
    
    // Trade statistics
    const winningTrades = trades.filter(t => t.pnl > 0)
    const losingTrades = trades.filter(t => t.pnl < 0)
    const winRate = trades.length > 0 ? (winningTrades.length / trades.length) * 100 : 0
    
    const averageWin = winningTrades.length > 0 ? 
      winningTrades.reduce((sum, t) => sum + t.pnl, 0) / winningTrades.length : 0
    const averageLoss = losingTrades.length > 0 ? 
      losingTrades.reduce((sum, t) => sum + Math.abs(t.pnl), 0) / losingTrades.length : 0
    
    const largestWin = winningTrades.length > 0 ? 
      Math.max(...winningTrades.map(t => t.pnl)) : 0
    const largestLoss = losingTrades.length > 0 ? 
      -Math.min(...losingTrades.map(t => t.pnl)) : 0
    
    // Profit factor
    const totalWins = winningTrades.reduce((sum, t) => sum + t.pnl, 0)
    const totalLosses = losingTrades.reduce((sum, t) => sum + Math.abs(t.pnl), 0)
    const profitFactor = totalLosses > 0 ? totalWins / totalLosses : Infinity
    
    // Risk-adjusted returns
    const returns = equity.map(e => e.returns / 100)
    const avgReturn = returns.reduce((sum, r) => sum + r, 0) / returns.length
    const volatility = Math.sqrt(returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length)
    const sharpeRatio = volatility > 0 ? (avgReturn * Math.sqrt(252)) / volatility : 0 // Annualized
    
    // Sortino ratio (downside volatility only)
    const downsideReturns = returns.filter(r => r < 0)
    const downsideVolatility = downsideReturns.length > 0 ? 
      Math.sqrt(downsideReturns.reduce((sum, r) => sum + Math.pow(r, 2), 0) / downsideReturns.length) : 0
    const sortinoRatio = downsideVolatility > 0 ? (avgReturn * Math.sqrt(252)) / downsideVolatility : 0
    
    // Maximum drawdown
    const maxDrawdown = Math.max(...equity.map(e => e.drawdown))
    const calmarRatio = maxDrawdown > 0 ? Math.abs(annualizedReturn) / (maxDrawdown / 100) : 0
    
    // Average holding period
    const avgHoldingPeriod = trades.length > 0 ? 
      trades.reduce((sum, t) => sum + t.holdingPeriod, 0) / trades.length : 0
    
    // Beta and Alpha (simplified - would need benchmark data)
    const beta = 1.0 // Simplified
    const alpha = annualizedReturn - (0.05 * beta) // Assuming 5% risk-free rate
    const informationRatio = volatility > 0 ? alpha / volatility : 0
    
    return {
      totalReturn,
      totalReturnPercent,
      annualizedReturn: annualizedReturn * 100,
      sharpeRatio,
      sortinoRatio,
      maxDrawdown,
      calmarRatio,
      winRate,
      profitFactor,
      totalTrades: trades.length,
      winningTrades: winningTrades.length,
      losingTrades: losingTrades.length,
      averageWin,
      averageLoss,
      largestWin,
      largestLoss,
      averageHoldingPeriod,
      beta,
      alpha: alpha * 100,
      informationRatio
    }
  }

  // Calculate risk metrics
  private calculateRiskMetrics(
    executionResult: any, 
    config: BacktestConfig
  ): BacktestResult['riskMetrics'] {
    
    const { equity, trades } = executionResult
    const returns = equity.map(e => e.returns / 100)
    
    // Sort returns for VaR calculation
    const sortedReturns = [...returns].sort((a, b) => a - b)
    
    // Value at Risk (VaR)
    const var_95 = sortedReturns[Math.floor(sortedReturns.length * 0.05)] || 0
    const var_99 = sortedReturns[Math.floor(sortedReturns.length * 0.01)] || 0
    
    // Expected Shortfall (CVaR)
    const es_95 = sortedReturns.slice(0, Math.floor(sortedReturns.length * 0.05))
      .reduce((sum, r) => sum + r, 0) / es_95.length || 0
    const es_99 = sortedReturns.slice(0, Math.floor(sortedReturns.length * 0.01))
      .reduce((sum, r) => sum + r, 0) / es_99.length || 0
    
    // Volatility
    const avgReturn = returns.reduce((sum, r) => sum + r, 0) / returns.length
    const volatility = Math.sqrt(returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length)
    
    // Beta (simplified)
    const beta = 1.0
    
    // Correlation matrix (simplified)
    const correlation: Record<string, number> = {}
    config.symbols.forEach(symbol => {
      correlation[symbol] = 0.7 // Simplified correlation
    })
    
    return {
      var_95: var_95 * 100,
      var_99: var_99 * 100,
      expectedShortfall: es_95 * 100,
      beta,
      correlation,
      volatility: volatility * Math.sqrt(252) * 100 // Annualized
    }
  }

  // Analyze drawdown periods
  private analyzeDrawdowns(
    equity: Array<{ date: string; equity: number; returns: number; drawdown: number }>
  ): BacktestResult['drawdownPeriods'] {
    
    const drawdownPeriods: BacktestResult['drawdownPeriods'] = []
    let currentDrawdown: { startDate: string; depth: number } | null = null
    
    for (const point of equity) {
      if (point.drawdown > 1) { // 1% threshold
        if (!currentDrawdown) {
          currentDrawdown = {
            startDate: point.date,
            depth: point.drawdown
          }
        } else {
          currentDrawdown.depth = Math.max(currentDrawdown.depth, point.drawdown)
        }
      } else {
        if (currentDrawdown) {
          drawdownPeriods.push({
            startDate: currentDrawdown.startDate,
            endDate: point.date,
            depth: currentDrawdown.depth,
            duration: new Date(point.date).getTime() - new Date(currentDrawdown.startDate).getTime()
          })
          currentDrawdown = null
        }
      }
    }
    
    return drawdownPeriods
  }

  // Calculate performance by symbol
  private calculatePerformanceBySymbol(
    trades: any[], 
    symbols: string[]
  ): BacktestResult['performanceBySymbol'] {
    
    const performanceBySymbol: BacktestResult['performanceBySymbol'] = {}
    
    for (const symbol of symbols) {
      const symbolTrades = trades.filter(t => t.symbol === symbol)
      
      if (symbolTrades.length === 0) {
        performanceBySymbol[symbol] = {
          totalReturn: 0,
          tradesCount: 0,
          winRate: 0,
          sharpeRatio: 0
        }
        continue
      }
      
      const totalReturn = symbolTrades.reduce((sum, t) => sum + t.pnl, 0)
      const winningTrades = symbolTrades.filter(t => t.pnl > 0)
      const winRate = (winningTrades.length / symbolTrades.length) * 100
      
      // Simplified Sharpe ratio for symbol
      const returns = symbolTrades.map(t => t.pnl / 1000) // Normalize
      const avgReturn = returns.reduce((sum, r) => sum + r, 0) / returns.length
      const volatility = Math.sqrt(returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length)
      const sharpeRatio = volatility > 0 ? avgReturn / volatility : 0
      
      performanceBySymbol[symbol] = {
        totalReturn,
        tradesCount: symbolTrades.length,
        winRate,
        sharpeRatio
      }
    }
    
    return performanceBySymbol
  }

  // Store backtest result in database
  private async storeBacktestResult(result: BacktestResult): Promise<void> {
    try {
      // Store strategy performance
      await db.strategyPerformance.create({
        data: {
          strategyId: result.config.strategyId,
          date: new Date(),
          totalReturn: result.summary.totalReturn,
          sharpeRatio: result.summary.sharpeRatio,
          maxDrawdown: result.summary.maxDrawdown,
          winRate: result.summary.winRate,
          profitFactor: result.summary.profitFactor,
          tradesCount: result.summary.totalTrades
        }
      })
      
      console.log(`Backtest result stored for strategy ${result.config.strategyId}`)
    } catch (error) {
      console.error('Failed to store backtest result:', error)
    }
  }

  // Get backtest history for a strategy
  async getBacktestHistory(strategyId: string): Promise<BacktestResult[]> {
    try {
      const performance = await db.strategyPerformance.findMany({
        where: { strategyId },
        orderBy: { date: 'desc' },
        take: 10
      })
      
      // Convert to BacktestResult format (simplified)
      return performance.map(p => ({
        id: `perf_${p.id}`,
        config: {} as BacktestConfig,
        summary: {
          totalReturn: p.totalReturn,
          totalReturnPercent: 0,
          annualizedReturn: 0,
          sharpeRatio: p.sharpeRatio || 0,
          sortinoRatio: 0,
          maxDrawdown: p.maxDrawdown || 0,
          calmarRatio: 0,
          winRate: p.winRate || 0,
          profitFactor: p.profitFactor || 0,
          totalTrades: p.tradesCount || 0,
          winningTrades: 0,
          losingTrades: 0,
          averageWin: 0,
          averageLoss: 0,
          largestWin: 0,
          largestLoss: 0,
          averageHoldingPeriod: 0,
          beta: 0,
          alpha: 0,
          informationRatio: 0
        },
        equity: [],
        trades: [],
        riskMetrics: {
          var_95: 0,
          var_99: 0,
          expectedShortfall: 0,
          beta: 0,
          correlation: {},
          volatility: 0
        },
        drawdownPeriods: [],
        performanceBySymbol: {}
      }))
    } catch (error) {
      console.error('Failed to fetch backtest history:', error)
      return []
    }
  }

  // Compare multiple strategies
  async compareStrategies(strategyIds: string[], config: Omit<BacktestConfig, 'strategyId'>): Promise<{
    comparison: Array<{
      strategyId: string
      performance: BacktestResult['summary']
      rank: number
    }>
    winner: string
  }> {
    
    const results = await Promise.all(
      strategyIds.map(async (strategyId) => {
        const backtestConfig: BacktestConfig = { ...config, strategyId }
        const result = await this.runBacktest(backtestConfig)
        return { strategyId, performance: result.summary }
      })
    )
    
    // Rank strategies by Sharpe ratio
    const ranked = results
      .map(r => ({ ...r, rank: 0 }))
      .sort((a, b) => b.performance.sharpeRatio - a.performance.sharpeRatio)
      .map((item, index) => ({ ...item, rank: index + 1 }))
    
    return {
      comparison: ranked,
      winner: ranked[0]?.strategyId || ''
    }
  }
}

// Create singleton instance
export const backtestingEngine = new BacktestingEngine()