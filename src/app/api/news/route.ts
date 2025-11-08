import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

// News Feed Configuration
const NEWS_FEED_CONFIG = {
  sources: [
    {
      name: 'NEPSE Official',
      baseUrl: 'https://api.nepalstock.com/news',
      apiKey: process.env.NEPSE_API_KEY || 'demo-key',
      priority: 1
    },
    {
      name: 'Economic Times Nepal',
      baseUrl: 'https://api.economictimes.com.np/nepse-news',
      apiKey: process.env.ECONOMIC_TIMES_API_KEY || 'demo-key',
      priority: 2
    },
    {
      name: 'Kathmandu Post Business',
      baseUrl: 'https://api.kathmandupost.com/business',
      apiKey: process.env.KATHMANDU_POST_API_KEY || 'demo-key',
      priority: 3
    },
    {
      name: 'Reuters Nepal',
      baseUrl: 'https://api.reuters.com/nepal',
      apiKey: process.env.REUTERS_API_KEY || 'demo-key',
      priority: 4
    }
  ],
  updateInterval: 300000, // 5 minutes
  maxArticlesPerSource: 50,
  sentimentAnalysis: {
    enabled: true,
    provider: 'local' // 'local' or 'external'
  },
  categories: [
    'MARKET_NEWS',
    'COMPANY_NEWS',
    'ECONOMIC_NEWS',
    'REGULATORY_NEWS',
    'SECTOR_NEWS',
    'GLOBAL_NEWS'
  ]
}

// News Article Types
interface NewsArticle {
  id: string
  title: string
  content: string
  summary: string
  source: string
  author: string
  publishedAt: string
  updatedAt: string
  url: string
  imageUrl?: string
  category: string
  tags: string[]
  relevanceScore: number
  sentiment: {
    score: number // -1 to 1 (negative to positive)
    confidence: number // 0 to 1
    label: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL'
  }
  impact: {
    marketImpact: 'HIGH' | 'MEDIUM' | 'LOW'
    affectedStocks: string[]
    affectedSectors: string[]
  }
  metadata: {
    wordCount: number
    readingTime: number
    language: string
    verified: boolean
  }
}

interface NewsFilter {
  category?: string
  source?: string
  sentiment?: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL'
  impact?: 'HIGH' | 'MEDIUM' | 'LOW'
  symbol?: string
  sector?: string
  dateFrom?: string
  dateTo?: string
  keywords?: string[]
  minRelevanceScore?: number
}

interface NewsFeedResponse {
  articles: NewsArticle[]
  total: number
  page: number
  pageSize: number
  hasMore: boolean
  filters: NewsFilter
  trendingTopics: string[]
  marketSentiment: {
    overall: number
    byCategory: Record<string, number>
    bySector: Record<string, number>
  }
}

// Validation schemas
const newsFilterSchema = z.object({
  category: z.enum(NEWS_FEED_CONFIG.categories).optional(),
  source: z.string().optional(),
  sentiment: z.enum(['POSITIVE', 'NEGATIVE', 'NEUTRAL']).optional(),
  impact: z.enum(['HIGH', 'MEDIUM', 'LOW']).optional(),
  symbol: z.string().optional(),
  sector: z.string().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  keywords: z.array(z.string()).optional(),
  minRelevanceScore: z.number().min(0).max(1).optional()
})

// Sentiment Analysis Service
class SentimentAnalysisService {
  private sentimentKeywords = {
    positive: [
      'growth', 'profit', 'increase', 'rise', 'gain', 'positive', 'bullish', 'optimistic',
      'expansion', 'recovery', 'success', 'strong', 'improvement', 'advancement'
    ],
    negative: [
      'loss', 'decline', 'decrease', 'fall', 'drop', 'negative', 'bearish', 'pessimistic',
      'recession', 'crisis', 'failure', 'weak', 'deterioration', 'contraction'
    ]
  }

  private sectorKeywords = {
    banking: ['bank', 'loan', 'interest', 'deposit', 'credit', 'nrb', 'monetary'],
    insurance: ['insurance', 'premium', 'claim', 'policy', 'coverage', 'beema'],
    energy: ['energy', 'power', 'electricity', 'hydro', 'solar', 'electricity'],
    manufacturing: ['manufacturing', 'factory', 'production', 'industrial', 'export'],
    technology: ['technology', 'software', 'digital', 'it', 'innovation', 'startup'],
    tourism: ['tourism', 'hotel', 'travel', 'hospitality', 'mountain', 'trekking']
  }

  analyzeSentiment(text: string): { score: number; confidence: number; label: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL' } {
    const words = text.toLowerCase().split(/\s+/)
    let positiveScore = 0
    let negativeScore = 0
    let totalSentimentWords = 0

    words.forEach(word => {
      if (this.sentimentKeywords.positive.includes(word)) {
        positiveScore++
        totalSentimentWords++
      } else if (this.sentimentKeywords.negative.includes(word)) {
        negativeScore++
        totalSentimentWords++
      }
    })

    if (totalSentimentWords === 0) {
      return { score: 0, confidence: 0.5, label: 'NEUTRAL' }
    }

    const score = (positiveScore - negativeScore) / totalSentimentWords
    const confidence = Math.min(totalSentimentWords / 10, 1) // More words = higher confidence

    let label: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL'
    if (score > 0.1) {
      label = 'POSITIVE'
    } else if (score < -0.1) {
      label = 'NEGATIVE'
    } else {
      label = 'NEUTRAL'
    }

    return { score, confidence, label }
  }

  extractSectors(text: string): string[] {
    const words = text.toLowerCase()
    const foundSectors: string[] = []

    Object.entries(this.sectorKeywords).forEach(([sector, keywords]) => {
      if (keywords.some(keyword => words.includes(keyword))) {
        foundSectors.push(sector)
      }
    })

    return foundSectors
  }

  extractStockSymbols(text: string): string[] {
    // Simple symbol extraction - in real implementation, this would use NLP
    const symbolPattern = /\b([A-Z]{3,4})\b/g
    const matches = text.match(symbolPattern)
    return matches || []
  }
}

// News Aggregation Service
class NewsAggregationService {
  private sentimentService: SentimentAnalysisService
  private articleCache: Map<string, NewsArticle> = new Map()
  private lastUpdate: number = 0

  constructor() {
    this.sentimentService = new SentimentAnalysisService()
  }

  async fetchNewsFromSource(source: any): Promise<NewsArticle[]> {
    try {
      const response = await fetch(`${source.baseUrl}/latest?limit=${NEWS_FEED_CONFIG.maxArticlesPerSource}`, {
        headers: {
          'Authorization': `Bearer ${source.apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 10000
      })

      if (!response.ok) {
        throw new Error(`Failed to fetch from ${source.name}: ${response.status}`)
      }

      const data = await response.json()
      return this.processRawArticles(data.articles || [], source.name)
    } catch (error) {
      console.error(`Error fetching news from ${source.name}:`, error)
      return []
    }
  }

  private processRawArticles(rawArticles: any[], sourceName: string): NewsArticle[] {
    return rawArticles.map(article => {
      const sentiment = this.sentimentService.analyzeSentiment(article.title + ' ' + (article.content || ''))
      const sectors = this.sentimentService.extractSectors(article.title + ' ' + (article.content || ''))
      const symbols = this.sentimentService.extractStockSymbols(article.title + ' ' + (article.content || ''))

      return {
        id: `${sourceName}_${article.id || Date.now()}_${Math.random()}`,
        title: article.title,
        content: article.content || '',
        summary: article.summary || this.generateSummary(article.content || ''),
        source: sourceName,
        author: article.author || 'Unknown',
        publishedAt: article.publishedAt || new Date().toISOString(),
        updatedAt: article.updatedAt || new Date().toISOString(),
        url: article.url,
        imageUrl: article.imageUrl,
        category: this.categorizeArticle(article.title, article.content || ''),
        tags: article.tags || [],
        relevanceScore: this.calculateRelevanceScore(article, sentiment),
        sentiment,
        impact: this.calculateMarketImpact(article, sentiment, sectors, symbols),
        metadata: {
          wordCount: (article.content || '').split(/\s+/).length,
          readingTime: Math.ceil((article.content || '').split(/\s+/).length / 200),
          language: article.language || 'en',
          verified: article.verified || false
        }
      }
    })
  }

  private generateSummary(content: string): string {
    if (content.length <= 200) return content
    return content.substring(0, 200) + '...'
  }

  private categorizeArticle(title: string, content: string): string {
    const text = (title + ' ' + content).toLowerCase()
    
    if (text.includes('market') || text.includes('index') || text.includes('nepse')) {
      return 'MARKET_NEWS'
    }
    if (text.includes('company') || text.includes('corporate') || text.includes('business')) {
      return 'COMPANY_NEWS'
    }
    if (text.includes('economy') || text.includes('gdp') || text.includes('inflation')) {
      return 'ECONOMIC_NEWS'
    }
    if (text.includes('regulation') || text.includes('law') || text.includes('policy')) {
      return 'REGULATORY_NEWS'
    }
    if (text.includes('sector') || text.includes('industry')) {
      return 'SECTOR_NEWS'
    }
    return 'GLOBAL_NEWS'
  }

  private calculateRelevanceScore(article: any, sentiment: any): number {
    let score = 0.5 // Base score
    
    // Boost score for recent articles
    const articleAge = Date.now() - new Date(article.publishedAt).getTime()
    const ageInHours = articleAge / (1000 * 60 * 60)
    if (ageInHours < 1) score += 0.3
    else if (ageInHours < 6) score += 0.2
    else if (ageInHours < 24) score += 0.1
    
    // Boost score based on sentiment strength
    score += Math.abs(sentiment.score) * 0.2
    
    // Boost score for articles with images
    if (article.imageUrl) score += 0.1
    
    // Boost score for verified sources
    if (article.verified) score += 0.1
    
    return Math.min(score, 1.0)
  }

  private calculateMarketImpact(article: any, sentiment: any, sectors: string[], symbols: string[]): any {
    let impactLevel: 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW'
    
    // Determine impact based on sentiment strength and content
    if (Math.abs(sentiment.score) > 0.5 && sentiment.confidence > 0.7) {
      impactLevel = 'HIGH'
    } else if (Math.abs(sentiment.score) > 0.3 && sentiment.confidence > 0.5) {
      impactLevel = 'MEDIUM'
    }
    
    // Check for high-impact keywords
    const highImpactKeywords = ['merger', 'acquisition', 'bankruptcy', 'scandal', 'breakthrough', 'crisis']
    const hasHighImpactKeyword = highImpactKeywords.some(keyword => 
      (article.title + ' ' + (article.content || '')).toLowerCase().includes(keyword)
    )
    
    if (hasHighImpactKeyword) {
      impactLevel = 'HIGH'
    }
    
    return {
      marketImpact: impactLevel,
      affectedStocks: symbols,
      affectedSectors: sectors
    }
  }

  async aggregateNews(filters?: NewsFilter): Promise<NewsFeedResponse> {
    // Check if we need to refresh the cache
    const now = Date.now()
    if (now - this.lastUpdate > NEWS_FEED_CONFIG.updateInterval) {
      await this.refreshNewsCache()
      this.lastUpdate = now
    }

    let articles = Array.from(this.articleCache.values())
    
    // Apply filters
    if (filters) {
      articles = this.applyFilters(articles, filters)
    }
    
    // Sort by relevance score and publication date
    articles.sort((a, b) => {
      if (b.relevanceScore !== a.relevanceScore) {
        return b.relevanceScore - a.relevanceScore
      }
      return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    })

    // Calculate market sentiment
    const marketSentiment = this.calculateMarketSentiment(articles)
    
    // Extract trending topics
    const trendingTopics = this.extractTrendingTopics(articles)

    return {
      articles: articles.slice(0, 20), // Limit to 20 articles per response
      total: articles.length,
      page: 1,
      pageSize: 20,
      hasMore: articles.length > 20,
      filters: filters || {},
      trendingTopics,
      marketSentiment
    }
  }

  private async refreshNewsCache(): Promise<void> {
    this.articleCache.clear()
    
    const fetchPromises = NEWS_FEED_CONFIG.sources.map(source => 
      this.fetchNewsFromSource(source)
    )
    
    const allArticles = await Promise.all(fetchPromises)
    allArticles.flat().forEach(article => {
      this.articleCache.set(article.id, article)
    })
  }

  private applyFilters(articles: NewsArticle[], filters: NewsFilter): NewsArticle[] {
    return articles.filter(article => {
      if (filters.category && article.category !== filters.category) return false
      if (filters.source && article.source !== filters.source) return false
      if (filters.sentiment && article.sentiment.label !== filters.sentiment) return false
      if (filters.impact && article.impact.marketImpact !== filters.impact) return false
      if (filters.symbol && !article.impact.affectedStocks.includes(filters.symbol)) return false
      if (filters.sector && !article.impact.affectedSectors.includes(filters.sector)) return false
      if (filters.dateFrom && new Date(article.publishedAt) < new Date(filters.dateFrom)) return false
      if (filters.dateTo && new Date(article.publishedAt) > new Date(filters.dateTo)) return false
      if (filters.minRelevanceScore && article.relevanceScore < filters.minRelevanceScore) return false
      if (filters.keywords && !filters.keywords.some(keyword => 
        article.title.toLowerCase().includes(keyword.toLowerCase()) ||
        article.content.toLowerCase().includes(keyword.toLowerCase())
      )) return false
      
      return true
    })
  }

  private calculateMarketSentiment(articles: NewsArticle[]): any {
    const sentimentScores = articles.map(a => a.sentiment.score)
    const overall = sentimentScores.reduce((sum, score) => sum + score, 0) / sentimentScores.length || 0
    
    const byCategory: Record<string, number> = {}
    const bySector: Record<string, number> = {}
    
    articles.forEach(article => {
      // By category
      if (!byCategory[article.category]) {
        byCategory[article.category] = []
      }
      byCategory[article.category].push(article.sentiment.score)
      
      // By sector
      article.impact.affectedSectors.forEach(sector => {
        if (!bySector[sector]) {
          bySector[sector] = []
        }
        bySector[sector].push(article.sentiment.score)
      })
    })
    
    // Calculate averages
    Object.keys(byCategory).forEach(category => {
      byCategory[category] = byCategory[category].reduce((sum, score) => sum + score, 0) / byCategory[category].length
    })
    
    Object.keys(bySector).forEach(sector => {
      bySector[sector] = bySector[sector].reduce((sum, score) => sum + score, 0) / bySector[sector].length
    })
    
    return {
      overall,
      byCategory,
      bySector
    }
  }

  private extractTrendingTopics(articles: NewsArticle[]): string[] {
    const wordFrequency: Record<string, number> = {}
    const stopWords = ['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by']
    
    articles.forEach(article => {
      const words = article.title.toLowerCase().split(/\s+/)
      words.forEach(word => {
        if (word.length > 3 && !stopWords.includes(word)) {
          wordFrequency[word] = (wordFrequency[word] || 0) + 1
        }
      })
    })
    
    return Object.entries(wordFrequency)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([word]) => word)
  }
}

// Create singleton instance
const newsAggregationService = new NewsAggregationService()

// API Routes
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    
    // Parse and validate filters
    const filters: NewsFilter = {
      category: searchParams.get('category') || undefined,
      source: searchParams.get('source') || undefined,
      sentiment: searchParams.get('sentiment') as any || undefined,
      impact: searchParams.get('impact') as any || undefined,
      symbol: searchParams.get('symbol') || undefined,
      sector: searchParams.get('sector') || undefined,
      dateFrom: searchParams.get('dateFrom') || undefined,
      dateTo: searchParams.get('dateTo') || undefined,
      minRelevanceScore: searchParams.get('minRelevanceScore') ? parseFloat(searchParams.get('minRelevanceScore')!) : undefined,
      keywords: searchParams.get('keywords') ? searchParams.get('keywords')!.split(',') : undefined
    }

    const validatedFilters = newsFilterSchema.parse(filters)
    
    const action = searchParams.get('action')
    
    switch (action) {
      case 'get-news':
        const newsFeed = await newsAggregationService.aggregateNews(validatedFilters)
        return NextResponse.json(newsFeed)
        
      case 'get-trending':
        const trendingNews = await newsAggregationService.aggregateNews()
        return NextResponse.json({
          trendingTopics: trendingNews.trendingTopics,
          marketSentiment: trendingNews.marketSentiment,
          topArticles: trendingNews.articles.slice(0, 5)
        })
        
      case 'get-sentiment':
        const sentimentData = await newsAggregationService.aggregateNews()
        return NextResponse.json({
          marketSentiment: sentimentData.marketSentiment,
          sentimentDistribution: this.calculateSentimentDistribution(sentimentData.articles)
        })
        
      default:
        return NextResponse.json({ error: 'Invalid action parameter' }, { status: 400 })
    }
  } catch (error) {
    console.error('News Feed API Error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch news feed data' },
      { status: 500 }
    )
  }
}

function calculateSentimentDistribution(articles: NewsArticle[]): any {
  const distribution = {
    POSITIVE: 0,
    NEGATIVE: 0,
    NEUTRAL: 0
  }
  
  articles.forEach(article => {
    distribution[article.sentiment.label]++
  })
  
  const total = articles.length
  return {
    counts: distribution,
    percentages: {
      POSITIVE: (distribution.POSITIVE / total) * 100,
      NEGATIVE: (distribution.NEGATIVE / total) * 100,
      NEUTRAL: (distribution.NEUTRAL / total) * 100
    }
  }
}