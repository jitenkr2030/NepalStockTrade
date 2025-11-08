"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { TrendingUp, TrendingDown, PieChart, DollarSign, Percent, Activity } from "lucide-react"
import { useWebSocket } from "@/hooks/use-websocket"
import { useEffect, useState } from "react"

const portfolioData = {
  totalValue: 1250000,
  cashBalance: 150000,
  investedValue: 1100000,
  totalReturn: 15420,
  totalReturnPercent: 1.24,
  dailyChange: 15200,
  dailyChangePercent: 1.23
}

const holdings = [
  {
    symbol: "NABIL",
    name: "Nabil Bank",
    quantity: 100,
    avgPrice: 1100,
    currentPrice: 1150,
    value: 115000,
    return: 5000,
    returnPercent: 4.55,
    weight: 9.2
  },
  {
    symbol: "EBL",
    name: "Everest Bank",
    quantity: 200,
    avgPrice: 430,
    currentPrice: 450,
    value: 90000,
    return: 4000,
    returnPercent: 4.65,
    weight: 7.2
  },
  {
    symbol: "NICA",
    name: "NIC Asia",
    quantity: 150,
    avgPrice: 950,
    currentPrice: 980,
    value: 147000,
    return: 4500,
    returnPercent: 3.16,
    weight: 11.76
  },
  {
    symbol: "UPPER",
    name: "Upper Tamakoshi",
    quantity: 300,
    avgPrice: 460,
    currentPrice: 450,
    value: 135000,
    return: -3000,
    returnPercent: -2.17,
    weight: 10.8
  }
]

export function PortfolioSummary() {
  const { portfolioUpdate } = useWebSocket()
  const [currentPortfolio, setCurrentPortfolio] = useState(portfolioData)

  useEffect(() => {
    if (portfolioUpdate) {
      setCurrentPortfolio(prev => ({
        ...prev,
        totalValue: portfolioUpdate.totalValue,
        dailyChange: portfolioUpdate.dailyChange,
        dailyChangePercent: (portfolioUpdate.dailyChange / (portfolioUpdate.totalValue - portfolioUpdate.dailyChange)) * 100
      }))
    }
  }, [portfolioUpdate])

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'NPR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <PieChart className="h-5 w-5" />
          <span>Portfolio Summary</span>
          {portfolioUpdate && (
            <Badge variant="outline" className="text-xs">
              <Activity className="w-3 h-3 mr-1" />
              Live
            </Badge>
          )}
        </CardTitle>
        <CardDescription>
          Your investment portfolio overview
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Portfolio Value */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-500">Total Value</span>
            <span className="text-lg font-bold">{formatCurrency(currentPortfolio.totalValue)}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-500">Cash Balance</span>
            <span className="text-sm font-medium">{formatCurrency(currentPortfolio.cashBalance)}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-500">Invested</span>
            <span className="text-sm font-medium">{formatCurrency(currentPortfolio.investedValue)}</span>
          </div>
        </div>

        {/* Returns */}
        <div className="border-t pt-4 space-y-3">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-2">
              <TrendingUp className="h-4 w-4 text-green-600" />
              <span className="text-sm text-gray-500">Total Return</span>
            </div>
            <div className="text-right">
              <span className="text-sm font-medium text-green-600">
                +{formatCurrency(currentPortfolio.totalReturn)}
              </span>
              <span className="text-xs text-green-600 ml-1">
                (+{currentPortfolio.totalReturnPercent.toFixed(2)}%)
              </span>
            </div>
          </div>
          
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-2">
              <span className="text-sm text-gray-500">Today's Change</span>
            </div>
            <div className="text-right">
              <span className={`text-sm font-medium ${currentPortfolio.dailyChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {currentPortfolio.dailyChange >= 0 ? '+' : ''}{formatCurrency(currentPortfolio.dailyChange)}
              </span>
              <span className={`text-xs ml-1 ${currentPortfolio.dailyChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                ({currentPortfolio.dailyChange >= 0 ? '+' : ''}{currentPortfolio.dailyChangePercent.toFixed(2)}%)
              </span>
            </div>
          </div>
        </div>

        {/* Top Holdings */}
        <div className="border-t pt-4">
          <h4 className="text-sm font-semibold mb-3">Top Holdings</h4>
          <div className="space-y-3">
            {holdings.slice(0, 3).map((holding) => (
              <div key={holding.symbol} className="space-y-2">
                <div className="flex justify-between items-center">
                  <div>
                    <span className="font-medium text-sm">{holding.symbol}</span>
                    <span className="text-xs text-gray-500 ml-2">
                      {holding.quantity} shares
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-medium">
                      {formatCurrency(holding.value)}
                    </span>
                    <div className={`text-xs ${holding.return >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {holding.return >= 0 ? '+' : ''}{formatCurrency(holding.return)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <Progress value={holding.weight} className="flex-1 h-2" />
                  <span className="text-xs text-gray-500">{holding.weight.toFixed(1)}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Asset Allocation */}
        <div className="border-t pt-4">
          <h4 className="text-sm font-semibold mb-3">Asset Allocation</h4>
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-sm">Banking</span>
              <span className="text-sm font-medium">45%</span>
            </div>
            <Progress value={45} className="h-2" />
            
            <div className="flex justify-between items-center">
              <span className="text-sm">Hydro Power</span>
              <span className="text-sm font-medium">35%</span>
            </div>
            <Progress value={35} className="h-2" />
            
            <div className="flex justify-between items-center">
              <span className="text-sm">Insurance</span>
              <span className="text-sm font-medium">20%</span>
            </div>
            <Progress value={20} className="h-2" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}