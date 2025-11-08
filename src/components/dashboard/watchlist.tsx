"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Star, StarOff, Search, Plus, TrendingUp, TrendingDown } from "lucide-react"
import { useState } from "react"

const watchlistData = [
  {
    symbol: "NABIL",
    name: "Nabil Bank",
    price: 1150.00,
    change: 5.2,
    changeValue: 56.80,
    volume: "125K",
    isFavorite: true
  },
  {
    symbol: "EBL",
    name: "Everest Bank",
    price: 450.00,
    change: 4.8,
    changeValue: 20.64,
    volume: "89K",
    isFavorite: true
  },
  {
    symbol: "NICA",
    name: "NIC Asia",
    price: 980.00,
    change: 3.9,
    changeValue: 36.66,
    volume: "156K",
    isFavorite: true
  },
  {
    symbol: "UPPER",
    name: "Upper Tamakoshi",
    price: 450.00,
    change: -3.2,
    changeValue: -14.88,
    volume: "234K",
    isFavorite: false
  },
  {
    symbol: "HHL",
    name: "Hydroelectricity",
    price: 280.00,
    change: -2.8,
    changeValue: -8.06,
    volume: "145K",
    isFavorite: true
  },
  {
    symbol: "API",
    name: "API Power",
    price: 180.00,
    change: -2.5,
    changeValue: -4.62,
    volume: "89K",
    isFavorite: false
  },
  {
    symbol: "CHCL",
    name: "Chilime Hydro",
    price: 220.00,
    change: -2.1,
    changeValue: -4.71,
    volume: "112K",
    isFavorite: true
  },
  {
    symbol: "SBIL",
    name: "Sanima Bank",
    price: 320.00,
    change: 3.5,
    changeValue: 10.82,
    volume: "67K",
    isFavorite: false
  }
]

export function Watchlist() {
  const [searchTerm, setSearchTerm] = useState("")
  const [watchlist, setWatchlist] = useState(watchlistData)

  const filteredWatchlist = watchlist.filter(item =>
    item.symbol.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.name.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const toggleFavorite = (symbol: string) => {
    setWatchlist(prev =>
      prev.map(item =>
        item.symbol === symbol
          ? { ...item, isFavorite: !item.isFavorite }
          : item
      )
    )
  }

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
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Star className="h-5 w-5" />
            <span>Watchlist</span>
          </div>
          <Button variant="outline" size="sm">
            <Plus className="h-4 w-4 mr-2" />
            Add Stock
          </Button>
        </CardTitle>
        <CardDescription>
          Track your favorite stocks and market movements
        </CardDescription>
      </CardHeader>
      <CardContent>
        {/* Search Bar */}
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <Input
            type="text"
            placeholder="Search stocks..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Watchlist Table */}
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {filteredWatchlist.map((item) => (
            <div
              key={item.symbol}
              className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              {/* Left side - Symbol and Name */}
              <div className="flex items-center space-x-3 flex-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => toggleFavorite(item.symbol)}
                  className="p-0 h-6 w-6"
                >
                  {item.isFavorite ? (
                    <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                  ) : (
                    <StarOff className="h-4 w-4 text-gray-400" />
                  )}
                </Button>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2">
                    <span className="font-semibold text-sm">{item.symbol}</span>
                    <Badge 
                      variant={item.change >= 0 ? "default" : "destructive"}
                      className="text-xs"
                    >
                      {item.change >= 0 ? "+" : ""}{item.change}%
                    </Badge>
                  </div>
                  <p className="text-xs text-gray-500 truncate">{item.name}</p>
                </div>
              </div>

              {/* Middle - Price and Change */}
              <div className="text-right flex-1">
                <div className="font-semibold text-sm">
                  {formatCurrency(item.price)}
                </div>
                <div className={`flex items-center justify-end space-x-1 text-xs ${
                  item.change >= 0 ? 'text-green-600' : 'text-red-600'
                }`}>
                  {item.change >= 0 ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )}
                  <span>
                    {item.change >= 0 ? '+' : ''}{formatCurrency(item.changeValue)}
                  </span>
                </div>
              </div>

              {/* Right side - Volume and Actions */}
              <div className="text-right flex-1">
                <div className="text-xs text-gray-500">Vol: {item.volume}</div>
                <div className="flex space-x-1 mt-1">
                  <Button variant="outline" size="sm" className="text-xs h-6 px-2">
                    Buy
                  </Button>
                  <Button variant="outline" size="sm" className="text-xs h-6 px-2">
                    Sell
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Empty State */}
        {filteredWatchlist.length === 0 && (
          <div className="text-center py-8">
            <StarOff className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
              No stocks found
            </h3>
            <p className="text-gray-500 dark:text-gray-400 mb-4">
              {searchTerm ? "No stocks match your search." : "Add stocks to your watchlist to track them."}
            </p>
            <Button variant="outline">
              <Plus className="h-4 w-4 mr-2" />
              Add Stock
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}