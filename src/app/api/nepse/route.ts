import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

// Enhanced NEPSE API Configuration
const NEPSE_API_CONFIG = {
  baseUrl: process.env.NEPSE_API_BASE_URL || 'https://api.nepalstock.com',
  apiKey: process.env.NEPSE_API_KEY || 'demo-key',
  timeout: 15000, // 15 seconds
  retryAttempts: 5,
  rateLimit: {
    requests: 100, // requests per minute
    window: 60000 // 1 minute window
  },
  wsUrl: process.env.NEPSE_WS_URL || 'wss://ws.nepalstock.com',
  connectionPool: {
    min: 2,
    max: 10,
    idleTimeout: 30000
  }
}

// Enhanced NEPSE Market Data Types
interface NEPSEMarketData {
  index: string
  value: number
  change: number
  changePercent: number
  volume: number
  high: number
  low: number
  open: number
  previousClose: number
  timestamp: string
  marketStatus: 'OPEN' | 'CLOSED' | 'PRE_OPEN' | 'POST_CLOSE'
  circuitLimit?: number
}

interface NEPSEStockData {
  symbol: string
  name: string
  lastPrice: number
  change: number
  changePercent: number
  volume: number
  bid: number
  ask: number
  high: number
  low: number
  open: number
  previousClose: number
  timestamp: string
  marketCap: number
  peRatio?: number
  dividendYield?: number
  sector: string
  circuitLimit: number
  isCircuitHit: boolean
}

interface NEPSEOrderRequest {
  symbol: string
  side: 'BUY' | 'SELL'
  quantity: number
  orderType: 'MARKET' | 'LIMIT' | 'STOP_LOSS' | 'STOP_LIMIT' | 'ICEBERG' | 'TWAP'
  price?: number
  stopPrice?: number
  validity: 'DAY' | 'IOC' | 'FOK' | 'GTC'
  userId: string
  brokerId?: string
  disclosedQuantity?: number
  icebergLegs?: number
  twapStartTime?: string
  twapEndTime?: string
}

interface NEPSEOrderResponse {
  orderId: string
  status: 'PENDING' | 'FILLED' | 'PARTIALLY_FILLED' | 'CANCELLED' | 'REJECTED' | 'EXPIRED'
  filledQuantity: number
  remainingQuantity: number
  averagePrice: number
  timestamp: string
  exchangeOrderId?: string
  rejectionReason?: string
  fills: Array<{
    quantity: number
    price: number
    timestamp: string
    exchangeOrderId: string
  }>
  commissions: {
    brokerage: number
    sebon: number
    dp: number
    total: number
  }
}

// Real-time data types
interface RealTimeQuote {
  symbol: string
  lastPrice: number
  bid: number
  ask: number
  volume: number
  timestamp: string
  tradeCount: number
  vwap: number
}

interface MarketDepth {
  symbol: string
  bids: Array<{ price: number; quantity: number; orders: number }>
  asks: Array<{ price: number; quantity: number; orders: number }>
  timestamp: string
}

// Enhanced validation schemas
const marketDataSchema = z.object({
  symbol: z.string().min(1),
  index: z.string().optional(),
  timeframe: z.enum(['1m', '5m', '15m', '30m', '1h', '1d']).default('1d'),
  includeDepth: z.boolean().default(false),
  includeRealTime: z.boolean().default(false)
})

const orderRequestSchema = z.object({
  symbol: z.string().min(1),
  side: z.enum(['BUY', 'SELL']),
  quantity: z.number().positive(),
  orderType: z.enum(['MARKET', 'LIMIT', 'STOP_LOSS', 'STOP_LIMIT', 'ICEBERG', 'TWAP']),
  price: z.number().optional(),
  stopPrice: z.number().optional(),
  validity: z.enum(['DAY', 'IOC', 'FOK', 'GTC']).default('DAY'),
  userId: z.string().min(1),
  brokerId: z.string().optional(),
  disclosedQuantity: z.number().optional(),
  icebergLegs: z.number().min(1).max(10).optional(),
  twapStartTime: z.string().optional(),
  twapEndTime: z.string().optional()
})

// Rate limiting and connection management
class RateLimiter {
  private requests: Array<{ timestamp: number }> = []
  private maxRequests: number
  private windowMs: number

  constructor(maxRequests: number, windowMs: number) {
    this.maxRequests = maxRequests
    this.windowMs = windowMs
  }

  async waitForAvailability(): Promise<void> {
    const now = Date.now()
    const windowStart = now - this.windowMs
    
    // Clean old requests
    this.requests = this.requests.filter(req => req.timestamp > windowStart)
    
    if (this.requests.length >= this.maxRequests) {
      const oldestRequest = this.requests[0]
      const waitTime = this.windowMs - (now - oldestRequest.timestamp)
      
      if (waitTime > 0) {
        await new Promise(resolve => setTimeout(resolve, waitTime))
      }
    }
    
    this.requests.push({ timestamp: now })
  }
}

// Enhanced NEPSE API Client Class
class EnhancedNEPSEAPIClient {
  private baseUrl: string
  private apiKey: string
  private rateLimiter: RateLimiter
  private wsConnections: Map<string, WebSocket> = new Map()
  private reconnectAttempts: Map<string, number> = new Map()
  private connectionPool: any[] = []
  private activeConnections: number = 0

  constructor(baseUrl: string = NEPSE_API_CONFIG.baseUrl, apiKey: string = NEPSE_API_CONFIG.apiKey) {
    this.baseUrl = baseUrl
    this.apiKey = apiKey
    this.rateLimiter = new RateLimiter(NEPSE_API_CONFIG.rateLimit.requests, NEPSE_API_CONFIG.rateLimit.window)
    this.initializeConnectionPool()
  }

  private initializeConnectionPool() {
    // Initialize connection pool for better performance
    for (let i = 0; i < NEPSE_API_CONFIG.connectionPool.min; i++) {
      this.createConnection()
    }
  }

  private async createConnection(): Promise<any> {
    // Mock connection creation - in real implementation, this would create actual connections
    const connection = {
      id: `conn_${Date.now()}_${Math.random()}`,
      created: Date.now(),
      lastUsed: Date.now(),
      busy: false,
      health: 'healthy'
    }
    
    this.connectionPool.push(connection)
    this.activeConnections++
    
    return connection
  }

  private async getConnection(): Promise<any> {
    // Find available connection
    let connection = this.connectionPool.find(conn => !conn.busy)
    
    if (!connection && this.activeConnections < NEPSE_API_CONFIG.connectionPool.max) {
      connection = await this.createConnection()
    }
    
    if (!connection) {
      throw new Error('No available connections in pool')
    }
    
    connection.busy = true
    connection.lastUsed = Date.now()
    
    return connection
  }

  private releaseConnection(connection: any) {
    connection.busy = false
    connection.lastUsed = Date.now()
  }

  private async makeRequest(endpoint: string, options: RequestInit = {}, retryCount = 0): Promise<any> {
    await this.rateLimiter.waitForAvailability()
    
    const url = `${this.baseUrl}${endpoint}`
    const connection = await this.getConnection()
    
    const defaultOptions: RequestInit = {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
        'User-Agent': 'NEPSE-Trading-Platform/2.0',
        'X-Request-ID': `req_${Date.now()}_${Math.random()}`,
        'X-Retry-Count': retryCount.toString()
      },
      ...options
    }

    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), NEPSE_API_CONFIG.timeout)
      
      const response = await fetch(url, {
        ...defaultOptions,
        signal: controller.signal
      })
      
      clearTimeout(timeoutId)
      this.releaseConnection(connection)
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(`NEPSE API Error: ${response.status} ${response.statusText} - ${errorData.message || ''}`)
      }

      const data = await response.json()
      
      // Log successful request for analytics
      this.logRequest(endpoint, options, response.status, data)
      
      return data
    } catch (error) {
      this.releaseConnection(connection)
      
      if (retryCount < NEPSE_API_CONFIG.retryAttempts && this.shouldRetry(error)) {
        console.log(`Retrying request (${retryCount + 1}/${NEPSE_API_CONFIG.retryAttempts}):`, endpoint)
        await this.delay(1000 * (retryCount + 1)) // Exponential backoff
        return this.makeRequest(endpoint, options, retryCount + 1)
      }
      
      console.error('NEPSE API Request Failed:', error)
      throw error
    }
  }

  private shouldRetry(error: any): boolean {
    // Retry on network errors, timeouts, and 5xx server errors
    return error.name === 'AbortError' || 
           error.name === 'NetworkError' ||
           (error.message && error.message.includes('5'))
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  private logRequest(endpoint: string, options: RequestInit, status: number, response: any) {
    // Log request for monitoring and analytics
    console.log(`NEPSE API Request: ${endpoint} - Status: ${status}`)
  }

  // Real-time WebSocket connections
  async connectWebSocket(symbol: string, callback: (data: any) => void): Promise<void> {
    const wsUrl = `${NEPSE_API_CONFIG.wsUrl}/quotes/${symbol}`
    
    try {
      const ws = new WebSocket(wsUrl)
      
      ws.onopen = () => {
        console.log(`WebSocket connected for ${symbol}`)
        this.wsConnections.set(symbol, ws)
        this.reconnectAttempts.set(symbol, 0)
        
        // Subscribe to real-time data
        ws.send(JSON.stringify({
          action: 'subscribe',
          symbols: [symbol],
          data: ['quote', 'trade', 'depth']
        }))
      }
      
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          callback(data)
        } catch (error) {
          console.error('Error parsing WebSocket message:', error)
        }
      }
      
      ws.onerror = (error) => {
        console.error(`WebSocket error for ${symbol}:`, error)
        this.handleWebSocketError(symbol, callback)
      }
      
      ws.onclose = () => {
        console.log(`WebSocket closed for ${symbol}`)
        this.handleWebSocketError(symbol, callback)
      }
      
    } catch (error) {
      console.error(`Failed to connect WebSocket for ${symbol}:`, error)
      this.handleWebSocketError(symbol, callback)
    }
  }

  private handleWebSocketError(symbol: string, callback: (data: any) => void) {
    const attempts = this.reconnectAttempts.get(symbol) || 0
    
    if (attempts < 5) {
      this.reconnectAttempts.set(symbol, attempts + 1)
      const delay = Math.min(1000 * Math.pow(2, attempts), 30000) // Exponential backoff, max 30s
      
      setTimeout(() => {
        console.log(`Reconnecting WebSocket for ${symbol} (attempt ${attempts + 1})`)
        this.connectWebSocket(symbol, callback)
      }, delay)
    } else {
      console.error(`Max reconnection attempts reached for ${symbol}`)
    }
  }

  disconnectWebSocket(symbol: string) {
    const ws = this.wsConnections.get(symbol)
    if (ws) {
      ws.close()
      this.wsConnections.delete(symbol)
      this.reconnectAttempts.delete(symbol)
    }
  }

  // Enhanced Market Data APIs
  async getMarketIndex(index: string = 'NEPSE'): Promise<NEPSEMarketData> {
    const data = await this.makeRequest(`/market/indices/${index}`)
    return {
      index: data.index,
      value: data.value,
      change: data.change,
      changePercent: data.changePercent,
      volume: data.volume,
      high: data.high,
      low: data.low,
      open: data.open,
      previousClose: data.previousClose,
      timestamp: data.timestamp,
      marketStatus: data.marketStatus || 'CLOSED',
      circuitLimit: data.circuitLimit
    }
  }

  async getAllIndices(): Promise<NEPSEMarketData[]> {
    const data = await this.makeRequest('/market/indices')
    return data.map((item: any) => ({
      index: item.index,
      value: item.value,
      change: item.change,
      changePercent: item.changePercent,
      volume: item.volume,
      high: item.high,
      low: item.low,
      open: item.open,
      previousClose: item.previousClose,
      timestamp: item.timestamp,
      marketStatus: item.marketStatus || 'CLOSED',
      circuitLimit: item.circuitLimit
    }))
  }

  async getStockData(symbol: string, includeDepth: boolean = false): Promise<NEPSEStockData> {
    const endpoint = includeDepth ? `/market/stocks/${symbol}?includeDepth=true` : `/market/stocks/${symbol}`
    const data = await this.makeRequest(endpoint)
    return {
      symbol: data.symbol,
      name: data.name,
      lastPrice: data.lastPrice,
      change: data.change,
      changePercent: data.changePercent,
      volume: data.volume,
      bid: data.bid,
      ask: data.ask,
      high: data.high,
      low: data.low,
      open: data.open,
      previousClose: data.previousClose,
      timestamp: data.timestamp,
      marketCap: data.marketCap || 0,
      peRatio: data.peRatio,
      dividendYield: data.dividendYield,
      sector: data.sector || 'Unknown',
      circuitLimit: data.circuitLimit || 10,
      isCircuitHit: data.isCircuitHit || false
    }
  }

  async getRealTimeQuote(symbol: string): Promise<RealTimeQuote> {
    const data = await this.makeRequest(`/market/stocks/${symbol}/realtime`)
    return {
      symbol: data.symbol,
      lastPrice: data.lastPrice,
      bid: data.bid,
      ask: data.ask,
      volume: data.volume,
      timestamp: data.timestamp,
      tradeCount: data.tradeCount || 0,
      vwap: data.vwap || 0
    }
  }

  async getMarketDepth(symbol: string): Promise<MarketDepth> {
    const data = await this.makeRequest(`/market/stocks/${symbol}/depth`)
    return {
      symbol: data.symbol,
      bids: data.bids || [],
      asks: data.asks || [],
      timestamp: data.timestamp
    }
  }

  async getTopGainers(limit: number = 10): Promise<NEPSEStockData[]> {
    const data = await this.makeRequest(`/market/top-gainers?limit=${limit}`)
    return data.map((item: any) => ({
      symbol: item.symbol,
      name: item.name,
      lastPrice: item.lastPrice,
      change: item.change,
      changePercent: item.changePercent,
      volume: item.volume,
      bid: item.bid,
      ask: item.ask,
      high: item.high,
      low: item.low,
      open: item.open,
      previousClose: item.previousClose,
      timestamp: item.timestamp,
      marketCap: item.marketCap || 0,
      peRatio: item.peRatio,
      dividendYield: item.dividendYield,
      sector: item.sector || 'Unknown',
      circuitLimit: item.circuitLimit || 10,
      isCircuitHit: item.isCircuitHit || false
    }))
  }

  async getTopLosers(limit: number = 10): Promise<NEPSEStockData[]> {
    const data = await this.makeRequest(`/market/top-losers?limit=${limit}`)
    return data.map((item: any) => ({
      symbol: item.symbol,
      name: item.name,
      lastPrice: item.lastPrice,
      change: item.change,
      changePercent: item.changePercent,
      volume: data.volume,
      bid: item.bid,
      ask: data.ask,
      high: item.high,
      low: item.low,
      open: item.open,
      previousClose: item.previousClose,
      timestamp: item.timestamp,
      marketCap: item.marketCap || 0,
      peRatio: item.peRatio,
      dividendYield: item.dividendYield,
      sector: item.sector || 'Unknown',
      circuitLimit: item.circuitLimit || 10,
      isCircuitHit: item.isCircuitHit || false
    }))
  }

  async getMostActive(limit: number = 10): Promise<NEPSEStockData[]> {
    const data = await this.makeRequest(`/market/most-active?limit=${limit}`)
    return data.map((item: any) => ({
      symbol: item.symbol,
      name: item.name,
      lastPrice: item.lastPrice,
      change: item.change,
      changePercent: item.changePercent,
      volume: item.volume,
      bid: item.bid,
      ask: item.ask,
      high: item.high,
      low: item.low,
      open: item.open,
      previousClose: item.previousClose,
      timestamp: item.timestamp,
      marketCap: item.marketCap || 0,
      peRatio: item.peRatio,
      dividendYield: item.dividendYield,
      sector: item.sector || 'Unknown',
      circuitLimit: item.circuitLimit || 10,
      isCircuitHit: item.isCircuitHit || false
    }))
  }

  async getMarketStatus(): Promise<{
    status: 'OPEN' | 'CLOSED' | 'PRE_OPEN' | 'POST_CLOSE'
    nextOpen: string
    nextClose: string
    holidays: Array<{ date: string; description: string }>
  }> {
    const data = await this.makeRequest('/market/status')
    return {
      status: data.status,
      nextOpen: data.nextOpen,
      nextClose: data.nextClose,
      holidays: data.holidays || []
    }
  }

  // Enhanced Order Management APIs
  async placeOrder(orderRequest: NEPSEOrderRequest): Promise<NEPSEOrderResponse> {
    const validatedRequest = orderRequestSchema.parse(orderRequest)
    const data = await this.makeRequest('/orders', {
      method: 'POST',
      body: JSON.stringify(validatedRequest)
    })
    
    return {
      orderId: data.orderId,
      status: data.status,
      filledQuantity: data.filledQuantity,
      remainingQuantity: data.remainingQuantity,
      averagePrice: data.averagePrice,
      timestamp: data.timestamp,
      exchangeOrderId: data.exchangeOrderId,
      rejectionReason: data.rejectionReason,
      fills: data.fills || [],
      commissions: {
        brokerage: data.commissions?.brokerage || 0,
        sebon: data.commissions?.sebon || 0,
        dp: data.commissions?.dp || 0,
        total: data.commissions?.total || 0
      }
    }
  }

  async modifyOrder(orderId: string, modifications: Partial<NEPSEOrderRequest>): Promise<NEPSEOrderResponse> {
    const data = await this.makeRequest(`/orders/${orderId}`, {
      method: 'PUT',
      body: JSON.stringify(modifications)
    })
    
    return {
      orderId: data.orderId,
      status: data.status,
      filledQuantity: data.filledQuantity,
      remainingQuantity: data.remainingQuantity,
      averagePrice: data.averagePrice,
      timestamp: data.timestamp,
      exchangeOrderId: data.exchangeOrderId,
      rejectionReason: data.rejectionReason,
      fills: data.fills || [],
      commissions: {
        brokerage: data.commissions?.brokerage || 0,
        sebon: data.commissions?.sebon || 0,
        dp: data.commissions?.dp || 0,
        total: data.commissions?.total || 0
      }
    }
  }

  async cancelOrder(orderId: string): Promise<NEPSEOrderResponse> {
    const data = await this.makeRequest(`/orders/${orderId}`, {
      method: 'DELETE'
    })
    
    return {
      orderId: data.orderId,
      status: data.status,
      filledQuantity: data.filledQuantity,
      remainingQuantity: data.remainingQuantity,
      averagePrice: data.averagePrice,
      timestamp: data.timestamp,
      exchangeOrderId: data.exchangeOrderId,
      rejectionReason: data.rejectionReason,
      fills: data.fills || [],
      commissions: {
        brokerage: data.commissions?.brokerage || 0,
        sebon: data.commissions?.sebon || 0,
        dp: data.commissions?.dp || 0,
        total: data.commissions?.total || 0
      }
    }
  }

  async getOrderStatus(orderId: string): Promise<NEPSEOrderResponse> {
    const data = await this.makeRequest(`/orders/${orderId}`)
    return {
      orderId: data.orderId,
      status: data.status,
      filledQuantity: data.filledQuantity,
      remainingQuantity: data.remainingQuantity,
      averagePrice: data.averagePrice,
      timestamp: data.timestamp,
      exchangeOrderId: data.exchangeOrderId,
      rejectionReason: data.rejectionReason,
      fills: data.fills || [],
      commissions: {
        brokerage: data.commissions?.brokerage || 0,
        sebon: data.commissions?.sebon || 0,
        dp: data.commissions?.dp || 0,
        total: data.commissions?.total || 0
      }
    }
  }

  async getOrderHistory(userId: string, limit: number = 50): Promise<NEPSEOrderResponse[]> {
    const data = await this.makeRequest(`/orders/history?userId=${userId}&limit=${limit}`)
    return data.map((item: any) => ({
      orderId: item.orderId,
      status: item.status,
      filledQuantity: item.filledQuantity,
      remainingQuantity: item.remainingQuantity,
      averagePrice: item.averagePrice,
      timestamp: item.timestamp,
      exchangeOrderId: item.exchangeOrderId,
      rejectionReason: item.rejectionReason,
      fills: item.fills || [],
      commissions: {
        brokerage: item.commissions?.brokerage || 0,
        sebon: item.commissions?.sebon || 0,
        dp: item.commissions?.dp || 0,
        total: item.commissions?.total || 0
      }
    }))
  }

  // Enhanced Account and Portfolio APIs
  async getAccountBalance(userId: string): Promise<{
    availableBalance: number
    marginUsed: number
    totalBalance: number
    marginAvailable: number
    collateralValue: number
    accountStatus: 'ACTIVE' | 'SUSPENDED' | 'CLOSED'
  }> {
    const data = await this.makeRequest(`/accounts/${userId}/balance`)
    return {
      availableBalance: data.availableBalance,
      marginUsed: data.marginUsed,
      totalBalance: data.totalBalance,
      marginAvailable: data.marginAvailable,
      collateralValue: data.collateralValue,
      accountStatus: data.accountStatus
    }
  }

  async getPortfolio(userId: string): Promise<{
    positions: Array<{
      symbol: string
      quantity: number
      averagePrice: number
      currentPrice: number
      pnl: number
      pnlPercent: number
      sector: string
      marketValue: number
      dayChange: number
      dayChangePercent: number
    }>
    totalValue: number
    totalPnL: number
    totalPnLPercent: number
    dayPnL: number
    dayPnLPercent: number
    cashBalance: number
    marginUtilization: number
  }> {
    const data = await this.makeRequest(`/accounts/${userId}/portfolio`)
    return {
      positions: data.positions.map((pos: any) => ({
        symbol: pos.symbol,
        quantity: pos.quantity,
        averagePrice: pos.averagePrice,
        currentPrice: pos.currentPrice,
        pnl: pos.pnl,
        pnlPercent: pos.pnlPercent,
        sector: pos.sector || 'Unknown',
        marketValue: pos.marketValue,
        dayChange: pos.dayChange,
        dayChangePercent: pos.dayChangePercent
      })),
      totalValue: data.totalValue,
      totalPnL: data.totalPnL,
      totalPnLPercent: data.totalPnLPercent,
      dayPnL: data.dayPnL,
      dayPnLPercent: data.dayPnLPercent,
      cashBalance: data.cashBalance,
      marginUtilization: data.marginUtilization
    }
  }

  async getTradeHistory(userId: string, limit: number = 100): Promise<Array<{
    tradeId: string
    symbol: string
    side: 'BUY' | 'SELL'
    quantity: number
    price: number
    timestamp: string
    settlementDate: string
    commission: number
    orderId: string
  }>> {
    const data = await this.makeRequest(`/accounts/${userId}/trades?limit=${limit}`)
    return data.map((item: any) => ({
      tradeId: item.tradeId,
      symbol: item.symbol,
      side: item.side,
      quantity: item.quantity,
      price: item.price,
      timestamp: item.timestamp,
      settlementDate: item.settlementDate,
      commission: item.commission,
      orderId: item.orderId
    }))
  }

  // Enhanced Historical Data APIs
  async getHistoricalData(symbol: string, period: string = '1d', interval: string = '1m'): Promise<Array<{
    timestamp: string
    open: number
    high: number
    low: number
    close: number
    volume: number
    trades: number
    vwap: number
  }>> {
    const data = await this.makeRequest(`/market/stocks/${symbol}/history?period=${period}&interval=${interval}`)
    return data.map((item: any) => ({
      timestamp: item.timestamp,
      open: item.open,
      high: item.high,
      low: item.low,
      close: item.close,
      volume: item.volume,
      trades: item.trades || 0,
      vwap: item.vwap || 0
    }))
  }

  async getCorporateActions(symbol?: string): Promise<Array<{
    symbol: string
    actionType: 'DIVIDEND' | 'BONUS' | 'SPLIT' | 'RIGHTS' | 'MERGER'
    announcementDate: string
    exDate: string
    recordDate: string
    paymentDate: string
    details: any
  }>> {
    const endpoint = symbol ? `/market/corporate-actions?symbol=${symbol}` : '/market/corporate-actions'
    const data = await this.makeRequest(endpoint)
    return data.map((item: any) => ({
      symbol: item.symbol,
      actionType: item.actionType,
      announcementDate: item.announcementDate,
      exDate: item.exDate,
      recordDate: item.recordDate,
      paymentDate: item.paymentDate,
      details: item.details
    }))
  }

  // System Health and Monitoring
  async getSystemHealth(): Promise<{
    status: 'HEALTHY' | 'DEGRADED' | 'DOWN'
    latency: number
    uptime: number
    lastUpdate: string
    components: Array<{
      name: string
      status: 'HEALTHY' | 'DEGRADED' | 'DOWN'
      latency: number
    }>
  }> {
    const data = await this.makeRequest('/system/health')
    return {
      status: data.status,
      latency: data.latency,
      uptime: data.uptime,
      lastUpdate: data.lastUpdate,
      components: data.components || []
    }
  }

  // Performance Analytics
  async getPerformanceMetrics(userId: string, period: string = '1m'): Promise<{
    totalReturn: number
    totalReturnPercent: number
    sharpeRatio: number
    maxDrawdown: number
    winRate: number
    profitFactor: number
    totalTrades: number
    profitableTrades: number
    averageTrade: number
    bestTrade: number
    worstTrade: number
  }> {
    const data = await this.makeRequest(`/analytics/performance?userId=${userId}&period=${period}`)
    return {
      totalReturn: data.totalReturn,
      totalReturnPercent: data.totalReturnPercent,
      sharpeRatio: data.sharpeRatio,
      maxDrawdown: data.maxDrawdown,
      winRate: data.winRate,
      profitFactor: data.profitFactor,
      totalTrades: data.totalTrades,
      profitableTrades: data.profitableTrades,
      averageTrade: data.averageTrade,
      bestTrade: data.bestTrade,
      worstTrade: data.worstTrade
    }
  }
}

// Create singleton instance
const enhancedNepseApiClient = new EnhancedNEPSEAPIClient()

// Enhanced API Routes
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const action = searchParams.get('action')
    const symbol = searchParams.get('symbol')
    const index = searchParams.get('index')
    const userId = searchParams.get('userId')

    switch (action) {
      case 'market-index':
        if (!index) {
          return NextResponse.json({ error: 'Index parameter is required' }, { status: 400 })
        }
        const marketData = await enhancedNepseApiClient.getMarketIndex(index as string)
        return NextResponse.json(marketData)

      case 'all-indices':
        const allIndices = await enhancedNepseApiClient.getAllIndices()
        return NextResponse.json(allIndices)

      case 'stock-data':
        if (!symbol) {
          return NextResponse.json({ error: 'Symbol parameter is required' }, { status: 400 })
        }
        const includeDepth = searchParams.get('includeDepth') === 'true'
        const stockData = await enhancedNepseApiClient.getStockData(symbol as string, includeDepth)
        return NextResponse.json(stockData)

      case 'realtime-quote':
        if (!symbol) {
          return NextResponse.json({ error: 'Symbol parameter is required' }, { status: 400 })
        }
        const realTimeQuote = await enhancedNepseApiClient.getRealTimeQuote(symbol as string)
        return NextResponse.json(realTimeQuote)

      case 'market-depth':
        if (!symbol) {
          return NextResponse.json({ error: 'Symbol parameter is required' }, { status: 400 })
        }
        const marketDepth = await enhancedNepseApiClient.getMarketDepth(symbol as string)
        return NextResponse.json(marketDepth)

      case 'top-gainers':
        const limit = parseInt(searchParams.get('limit') || '10')
        const gainers = await enhancedNepseApiClient.getTopGainers(limit)
        return NextResponse.json(gainers)

      case 'top-losers':
        const losersLimit = parseInt(searchParams.get('limit') || '10')
        const losers = await enhancedNepseApiClient.getTopLosers(losersLimit)
        return NextResponse.json(losers)

      case 'most-active':
        const activeLimit = parseInt(searchParams.get('limit') || '10')
        const mostActive = await enhancedNepseApiClient.getMostActive(activeLimit)
        return NextResponse.json(mostActive)

      case 'market-status':
        const marketStatus = await enhancedNepseApiClient.getMarketStatus()
        return NextResponse.json(marketStatus)

      case 'historical-data':
        if (!symbol) {
          return NextResponse.json({ error: 'Symbol parameter is required' }, { status: 400 })
        }
        const period = searchParams.get('period') || '1d'
        const interval = searchParams.get('interval') || '1m'
        const historical = await enhancedNepseApiClient.getHistoricalData(symbol as string, period, interval)
        return NextResponse.json(historical)

      case 'corporate-actions':
        const corpActions = await enhancedNepseApiClient.getCorporateActions(symbol as string)
        return NextResponse.json(corpActions)

      case 'system-health':
        const systemHealth = await enhancedNepseApiClient.getSystemHealth()
        return NextResponse.json(systemHealth)

      case 'performance-metrics':
        if (!userId) {
          return NextResponse.json({ error: 'User ID parameter is required' }, { status: 400 })
        }
        const perfPeriod = searchParams.get('period') || '1m'
        const performance = await enhancedNepseApiClient.getPerformanceMetrics(userId as string, perfPeriod)
        return NextResponse.json(performance)

      default:
        return NextResponse.json({ error: 'Invalid action parameter' }, { status: 400 })
    }
  } catch (error) {
    console.error('Enhanced NEPSE API GET Error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch data from Enhanced NEPSE API' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { action, ...data } = body

    switch (action) {
      case 'place-order':
        const orderResponse = await enhancedNepseApiClient.placeOrder(data)
        return NextResponse.json(orderResponse)

      case 'modify-order':
        if (!data.orderId) {
          return NextResponse.json({ error: 'Order ID is required' }, { status: 400 })
        }
        const modifiedOrder = await enhancedNepseApiClient.modifyOrder(data.orderId, data)
        return NextResponse.json(modifiedOrder)

      case 'cancel-order':
        if (!data.orderId) {
          return NextResponse.json({ error: 'Order ID is required' }, { status: 400 })
        }
        const cancelledOrder = await enhancedNepseApiClient.cancelOrder(data.orderId)
        return NextResponse.json(cancelledOrder)

      case 'get-order-status':
        if (!data.orderId) {
          return NextResponse.json({ error: 'Order ID is required' }, { status: 400 })
        }
        const orderStatus = await enhancedNepseApiClient.getOrderStatus(data.orderId)
        return NextResponse.json(orderStatus)

      case 'get-order-history':
        if (!data.userId) {
          return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
        }
        const orderHistory = await enhancedNepseApiClient.getOrderHistory(data.userId, data.limit || 50)
        return NextResponse.json(orderHistory)

      case 'get-account-balance':
        if (!data.userId) {
          return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
        }
        const balance = await enhancedNepseApiClient.getAccountBalance(data.userId)
        return NextResponse.json(balance)

      case 'get-portfolio':
        if (!data.userId) {
          return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
        }
        const portfolio = await enhancedNepseApiClient.getPortfolio(data.userId)
        return NextResponse.json(portfolio)

      case 'get-trade-history':
        if (!data.userId) {
          return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
        }
        const tradeHistory = await enhancedNepseApiClient.getTradeHistory(data.userId, data.limit || 100)
        return NextResponse.json(tradeHistory)

      case 'connect-websocket':
        if (!data.symbol) {
          return NextResponse.json({ error: 'Symbol parameter is required' }, { status: 400 })
        }
        // This would typically be handled differently in a real implementation
        return NextResponse.json({ message: 'WebSocket connection initiated' })

      case 'disconnect-websocket':
        if (!data.symbol) {
          return NextResponse.json({ error: 'Symbol parameter is required' }, { status: 400 })
        }
        enhancedNepseApiClient.disconnectWebSocket(data.symbol)
        return NextResponse.json({ message: 'WebSocket connection closed' })

      default:
        return NextResponse.json({ error: 'Invalid action parameter' }, { status: 400 })
    }
  } catch (error) {
    console.error('Enhanced NEPSE API POST Error:', error)
    return NextResponse.json(
      { error: 'Failed to process request with Enhanced NEPSE API' },
      { status: 500 }
    )
  }
}

// Export the EnhancedNEPSEAPIClient class for use in other modules
export { EnhancedNEPSEAPIClient }