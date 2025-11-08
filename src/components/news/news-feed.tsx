"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ScrollArea } from "@/components/ui/scroll-area"
import { 
  TrendingUp, 
  TrendingDown, 
  Minus, 
  Clock, 
  Search, 
  Filter,
  Newspaper,
  BarChart3,
  Heart,
  Share2,
  ExternalLink
} from "lucide-react"
import { formatDistanceToNow } from "date-fns"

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
    score: number
    confidence: number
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

interface NewsFeedResponse {
  articles: NewsArticle[]
  total: number
  page: number
  pageSize: number
  hasMore: boolean
  filters: any
  trendingTopics: string[]
  marketSentiment: {
    overall: number
    byCategory: Record<string, number>
    bySector: Record<string, number>
  }
}

export function NewsFeed() {
  const [newsData, setNewsData] = useState<NewsFeedResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState({
    category: '',
    sentiment: '',
    impact: '',
    symbol: '',
    sector: '',
    keywords: ''
  })
  const [activeTab, setActiveTab] = useState('latest')

  useEffect(() => {
    fetchNews()
  }, [filters])

  const fetchNews = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.append(key, value)
      })
      params.append('action', 'get-news')

      const response = await fetch(`/api/news?${params}`)
      const data = await response.json()
      setNewsData(data)
    } catch (error) {
      console.error('Error fetching news:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchTrending = async () => {
    try {
      const response = await fetch('/api/news?action=get-trending')
      const data = await response.json()
      setNewsData(data)
    } catch (error) {
      console.error('Error fetching trending news:', error)
    }
  }

  const getSentimentIcon = (sentiment: string) => {
    switch (sentiment) {
      case 'POSITIVE':
        return <TrendingUp className="h-4 w-4 text-green-600" />
      case 'NEGATIVE':
        return <TrendingDown className="h-4 w-4 text-red-600" />
      default:
        return <Minus className="h-4 w-4 text-gray-600" />
    }
  }

  const getSentimentColor = (sentiment: string) => {
    switch (sentiment) {
      case 'POSITIVE':
        return 'bg-green-100 text-green-800 border-green-200'
      case 'NEGATIVE':
        return 'bg-red-100 text-red-800 border-red-200'
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const getImpactColor = (impact: string) => {
    switch (impact) {
      case 'HIGH':
        return 'bg-red-100 text-red-800 border-red-200'
      case 'MEDIUM':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      default:
        return 'bg-blue-100 text-blue-800 border-blue-200'
    }
  }

  const formatTimeAgo = (dateString: string) => {
    try {
      return formatDistanceToNow(new Date(dateString), { addSuffix: true })
    } catch {
      return 'Unknown time'
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">NEPSE News Feed</h2>
          <p className="text-muted-foreground">Stay updated with the latest market news and analysis</p>
        </div>
        <Button onClick={fetchNews} variant="outline">
          <Newspaper className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Market Sentiment Overview */}
      {newsData?.marketSentiment && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Market Sentiment
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold">
                  {newsData.marketSentiment.overall > 0 ? '+' : ''}
                  {(newsData.marketSentiment.overall * 100).toFixed(1)}%
                </div>
                <div className="text-sm text-muted-foreground">Overall Sentiment</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {Object.values(newsData.marketSentiment.byCategory).filter(s => s > 0).length}
                </div>
                <div className="text-sm text-muted-foreground">Positive Categories</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">
                  {Object.values(newsData.marketSentiment.byCategory).filter(s => s < 0).length}
                </div>
                <div className="text-sm text-muted-foreground">Negative Categories</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Category</label>
              <Select value={filters.category} onValueChange={(value) => setFilters({...filters, category: value})}>
                <SelectTrigger>
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Categories</SelectItem>
                  <SelectItem value="MARKET_NEWS">Market News</SelectItem>
                  <SelectItem value="COMPANY_NEWS">Company News</SelectItem>
                  <SelectItem value="ECONOMIC_NEWS">Economic News</SelectItem>
                  <SelectItem value="REGULATORY_NEWS">Regulatory News</SelectItem>
                  <SelectItem value="SECTOR_NEWS">Sector News</SelectItem>
                  <SelectItem value="GLOBAL_NEWS">Global News</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <label className="text-sm font-medium mb-2 block">Sentiment</label>
              <Select value={filters.sentiment} onValueChange={(value) => setFilters({...filters, sentiment: value})}>
                <SelectTrigger>
                  <SelectValue placeholder="All Sentiments" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Sentiments</SelectItem>
                  <SelectItem value="POSITIVE">Positive</SelectItem>
                  <SelectItem value="NEGATIVE">Negative</SelectItem>
                  <SelectItem value="NEUTRAL">Neutral</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <label className="text-sm font-medium mb-2 block">Impact</label>
              <Select value={filters.impact} onValueChange={(value) => setFilters({...filters, impact: value})}>
                <SelectTrigger>
                  <SelectValue placeholder="All Impact Levels" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Impact Levels</SelectItem>
                  <SelectItem value="HIGH">High Impact</SelectItem>
                  <SelectItem value="MEDIUM">Medium Impact</SelectItem>
                  <SelectItem value="LOW">Low Impact</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <label className="text-sm font-medium mb-2 block">Stock Symbol</label>
              <Input
                placeholder="e.g., NABIL"
                value={filters.symbol}
                onChange={(e) => setFilters({...filters, symbol: e.target.value})}
              />
            </div>
            
            <div>
              <label className="text-sm font-medium mb-2 block">Sector</label>
              <Input
                placeholder="e.g., Banking"
                value={filters.sector}
                onChange={(e) => setFilters({...filters, sector: e.target.value})}
              />
            </div>
            
            <div>
              <label className="text-sm font-medium mb-2 block">Keywords</label>
              <Input
                placeholder="Search keywords"
                value={filters.keywords}
                onChange={(e) => setFilters({...filters, keywords: e.target.value})}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="latest">Latest News</TabsTrigger>
          <TabsTrigger value="trending">Trending</TabsTrigger>
          <TabsTrigger value="high-impact">High Impact</TabsTrigger>
        </TabsList>

        <TabsContent value="latest" className="space-y-4">
          <div className="grid gap-4">
            {newsData?.articles.map((article) => (
              <NewsArticleCard key={article.id} article={article} />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="trending" className="space-y-4">
          <div className="mb-4">
            <h3 className="text-lg font-semibold mb-2">Trending Topics</h3>
            <div className="flex flex-wrap gap-2">
              {newsData?.trendingTopics.map((topic, index) => (
                <Badge key={index} variant="secondary">
                  #{topic}
                </Badge>
              ))}
            </div>
          </div>
          <div className="grid gap-4">
            {newsData?.articles
              .filter(article => article.relevanceScore > 0.7)
              .map((article) => (
                <NewsArticleCard key={article.id} article={article} />
              ))}
          </div>
        </TabsContent>

        <TabsContent value="high-impact" className="space-y-4">
          <div className="grid gap-4">
            {newsData?.articles
              .filter(article => article.impact.marketImpact === 'HIGH')
              .map((article) => (
                <NewsArticleCard key={article.id} article={article} />
              ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function NewsArticleCard({ article }: { article: NewsArticle }) {
  const getSentimentIcon = (sentiment: string) => {
    switch (sentiment) {
      case 'POSITIVE':
        return <TrendingUp className="h-4 w-4 text-green-600" />
      case 'NEGATIVE':
        return <TrendingDown className="h-4 w-4 text-red-600" />
      default:
        return <Minus className="h-4 w-4 text-gray-600" />
    }
  }

  const getSentimentColor = (sentiment: string) => {
    switch (sentiment) {
      case 'POSITIVE':
        return 'bg-green-100 text-green-800 border-green-200'
      case 'NEGATIVE':
        return 'bg-red-100 text-red-800 border-red-200'
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const getImpactColor = (impact: string) => {
    switch (impact) {
      case 'HIGH':
        return 'bg-red-100 text-red-800 border-red-200'
      case 'MEDIUM':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      default:
        return 'bg-blue-100 text-blue-800 border-blue-200'
    }
  }

  const formatTimeAgo = (dateString: string) => {
    try {
      return formatDistanceToNow(new Date(dateString), { addSuffix: true })
    } catch {
      return 'Unknown time'
    }
  }

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-6">
        <div className="flex gap-4">
          {article.imageUrl && (
            <div className="flex-shrink-0">
              <img
                src={article.imageUrl}
                alt={article.title}
                className="w-24 h-24 object-cover rounded-lg"
              />
            </div>
          )}
          
          <div className="flex-1 space-y-3">
            <div className="flex items-start justify-between">
              <div className="space-y-2 flex-1">
                <h3 className="text-lg font-semibold leading-tight hover:text-primary cursor-pointer">
                  {article.title}
                </h3>
                
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {formatTimeAgo(article.publishedAt)}
                  </span>
                  <span>•</span>
                  <span>{article.source}</span>
                  <span>•</span>
                  <span>{article.metadata.readingTime} min read</span>
                </div>
              </div>
              
              <div className="flex gap-2">
                <Button size="sm" variant="ghost">
                  <Heart className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="ghost">
                  <Share2 className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="ghost" asChild>
                  <a href={article.url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </Button>
              </div>
            </div>
            
            <p className="text-muted-foreground line-clamp-2">
              {article.summary}
            </p>
            
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className={getSentimentColor(article.sentiment.label)}>
                {getSentimentIcon(article.sentiment.label)}
                <span className="ml-1">{article.sentiment.label}</span>
              </Badge>
              
              <Badge variant="outline" className={getImpactColor(article.impact.marketImpact)}>
                {article.impact.marketImpact} Impact
              </Badge>
              
              <Badge variant="outline">
                {article.category.replace('_', ' ')}
              </Badge>
              
              {article.metadata.verified && (
                <Badge variant="outline" className="bg-green-100 text-green-800 border-green-200">
                  Verified
                </Badge>
              )}
              
              {article.impact.affectedStocks.length > 0 && (
                <div className="flex gap-1">
                  {article.impact.affectedStocks.slice(0, 3).map((stock) => (
                    <Badge key={stock} variant="secondary" className="text-xs">
                      {stock}
                    </Badge>
                  ))}
                  {article.impact.affectedStocks.length > 3 && (
                    <Badge variant="secondary" className="text-xs">
                      +{article.impact.affectedStocks.length - 3}
                    </Badge>
                  )}
                </div>
              )}
            </div>
            
            {article.tags.length > 0 && (
              <div className="flex gap-1 flex-wrap">
                {article.tags.slice(0, 5).map((tag) => (
                  <Badge key={tag} variant="outline" className="text-xs">
                    #{tag}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}