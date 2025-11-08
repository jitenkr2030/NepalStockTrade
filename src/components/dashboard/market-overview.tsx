"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TrendingUp, TrendingDown, BarChart3, Clock } from "lucide-react"
import { useWebSocket } from "@/hooks/use-websocket"
import { useEffect, useState } from "react"

export function MarketOverview() {
  const { marketData } = useWebSocket()
  const [indices, setIndices] = useState<any[]>([])
  const [topGainers, setTopGainers] = useState<any[]>([])
  const [topLosers, setTopLosers] = useState<any[]>([])

  useEffect(() => {
    if (marketData) {
      // Process indices
      setIndices(marketData.indices.map(index => ({
        name: index.name,
        value: index.value,
        change: index.change,
        changeValue: (index.value * index.change) / 100,
        volume: index.volume,
        isPositive: index.change > 0
      })))

      // Process stocks and separate gainers and losers
      const sortedStocks = [...marketData.stocks].sort((a, b) => b.change - a.change)
      setTopGainers(sortedStocks.slice(0, 4).map(stock => ({
        symbol: stock.symbol,
        name: getStockName(stock.symbol),
        price: stock.price,
        change: stock.change,
        volume: stock.volume
      })))

      const sortedLosers = [...marketData.stocks].sort((a, b) => a.change - b.change)
      setTopLosers(sortedLosers.slice(0, 4).map(stock => ({
        symbol: stock.symbol,
        name: getStockName(stock.symbol),
        price: stock.price,
        change: stock.change,
        volume: stock.volume
      })))
    }
  }, [marketData])

  const getStockName = (symbol: string) => {
    const stockNames: { [key: string]: string } = {
      "NABIL": "Nabil Bank",
      "EBL": "Everest Bank",
      "NICA": "NIC Asia",
      "UPPER": "Upper Tamakoshi",
      "HHL": "Hydroelectricity",
      "API": "API Power",
      "CHCL": "Chilime Hydro",
      "SBIL": "Sanima Bank"
    }
    return stockNames[symbol] || symbol
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <BarChart3 className="h-5 w-5" />
          <span>Market Overview</span>
          {marketData && (
            <Badge variant="outline" className="text-xs">
              <Clock className="w-3 h-3 mr-1" />
              Live
            </Badge>
          )}
        </CardTitle>
        <CardDescription>
          Real-time Nepal Stock Exchange market data
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="indices" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="indices">Indices</TabsTrigger>
            <TabsTrigger value="gainers">Top Gainers</TabsTrigger>
            <TabsTrigger value="losers">Top Losers</TabsTrigger>
          </TabsList>
          
          <TabsContent value="indices" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {indices.map((index) => (
                <div key={index.name} className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <h3 className="font-semibold">{index.name}</h3>
                    <p className="text-sm text-gray-500">Volume: {index.volume}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold">{index.value.toFixed(2)}</p>
                    <div className={`flex items-center space-x-1 ${index.isPositive ? 'text-green-600' : 'text-red-600'}`}>
                      {index.isPositive ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                      <span className="text-sm font-medium">
                        {index.isPositive ? '+' : ''}{index.change.toFixed(2)}% ({index.isPositive ? '+' : ''}{index.changeValue.toFixed(2)})
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>
          
          <TabsContent value="gainers" className="space-y-4">
            <div className="space-y-3">
              {topGainers.map((stock) => (
                <div key={stock.symbol} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2">
                      <span className="font-semibold">{stock.symbol}</span>
                      <Badge variant="secondary" className="text-green-600">
                        +{stock.change.toFixed(2)}%
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-500">{stock.name}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">₹{stock.price.toFixed(2)}</p>
                    <p className="text-sm text-gray-500">{stock.volume}</p>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>
          
          <TabsContent value="losers" className="space-y-4">
            <div className="space-y-3">
              {topLosers.map((stock) => (
                <div key={stock.symbol} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2">
                      <span className="font-semibold">{stock.symbol}</span>
                      <Badge variant="secondary" className="text-red-600">
                        {stock.change.toFixed(2)}%
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-500">{stock.name}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">₹{stock.price.toFixed(2)}</p>
                    <p className="text-sm text-gray-500">{stock.volume}</p>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}