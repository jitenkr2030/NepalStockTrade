import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { EnhancedNEPSEAPIClient } from '@/app/api/nepse/route'

// Initialize the enhanced NEPSE API client
const enhancedNepseApiClient = new EnhancedNEPSEAPIClient()

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type')
    const symbol = searchParams.get('symbol')
    const includeRealTime = searchParams.get('realtime') === 'true'

    // Use enhanced NEPSE API client to fetch real market data
    switch (type) {
      case 'indices':
        const indices = await enhancedNepseApiClient.getAllIndices()
        return NextResponse.json(indices.map(index => ({
          name: index.index,
          value: index.value,
          change: index.changePercent,
          changeValue: index.change,
          volume: formatVolume(index.volume),
          isPositive: index.change > 0,
          marketStatus: index.marketStatus,
          circuitLimit: index.circuitLimit
        })))

      case 'gainers':
        const gainers = await enhancedNepseApiClient.getTopGainers(10)
        return NextResponse.json(gainers.map(stock => ({
          symbol: stock.symbol,
          name: stock.name,
          price: stock.lastPrice,
          change: stock.changePercent,
          volume: formatVolume(stock.volume),
          isPositive: true
        })))

      case 'losers':
        const losers = await enhancedNepseApiClient.getTopLosers(10)
        return NextResponse.json(losers.map(stock => ({
          symbol: stock.symbol,
          name: stock.name,
          price: stock.lastPrice,
          change: stock.changePercent,
          volume: formatVolume(stock.volume),
          isPositive: false
        })))

      case 'stock':
        if (!symbol) {
          return NextResponse.json({ error: 'Symbol parameter is required' }, { status: 400 })
        }
        const stockData = await enhancedNepseApiClient.getStockData(symbol, includeRealTime)
        return NextResponse.json({
          symbol: stockData.symbol,
          name: stockData.name,
          lastPrice: stockData.lastPrice,
          change: stockData.changePercent,
          changeValue: stockData.change,
          volume: formatVolume(stockData.volume),
          bid: stockData.bid,
          ask: stockData.ask,
          high: stockData.high,
          low: stockData.low,
          open: stockData.open,
          previousClose: stockData.previousClose,
          marketCap: stockData.marketCap,
          peRatio: stockData.peRatio,
          dividendYield: stockData.dividendYield,
          sector: stockData.sector,
          circuitLimit: stockData.circuitLimit,
          isCircuitHit: stockData.isCircuitHit,
          isPositive: stockData.change > 0
        })

      case 'realtime':
        if (!symbol) {
          return NextResponse.json({ error: 'Symbol parameter is required' }, { status: 400 })
        }
        const realTimeData = await enhancedNepseApiClient.getRealTimeQuote(symbol)
        return NextResponse.json({
          symbol: realTimeData.symbol,
          lastPrice: realTimeData.lastPrice,
          bid: realTimeData.bid,
          ask: realTimeData.ask,
          volume: formatVolume(realTimeData.volume),
          timestamp: realTimeData.timestamp,
          tradeCount: realTimeData.tradeCount,
          vwap: realTimeData.vwap
        })

      case 'depth':
        if (!symbol) {
          return NextResponse.json({ error: 'Symbol parameter is required' }, { status: 400 })
        }
        const depthData = await enhancedNepseApiClient.getMarketDepth(symbol)
        return NextResponse.json(depthData)

      case 'market-status':
        const marketStatus = await enhancedNepseApiClient.getMarketStatus()
        return NextResponse.json(marketStatus)

      case 'most-active':
        const mostActive = await enhancedNepseApiClient.getMostActive(10)
        return NextResponse.json(mostActive.map(stock => ({
          symbol: stock.symbol,
          name: stock.name,
          price: stock.lastPrice,
          change: stock.changePercent,
          volume: formatVolume(stock.volume),
          isPositive: stock.change > 0
        })))

      default:
        // Return comprehensive market overview
        const [allIndices, topGainers, topLosers, activeStocks, status] = await Promise.all([
          enhancedNepseApiClient.getAllIndices(),
          enhancedNepseApiClient.getTopGainers(5),
          enhancedNepseApiClient.getTopLosers(5),
          enhancedNepseApiClient.getMostActive(5),
          enhancedNepseApiClient.getMarketStatus()
        ])

        return NextResponse.json({
          indices: allIndices.map(index => ({
            name: index.index,
            value: index.value,
            change: index.changePercent,
            changeValue: index.change,
            volume: formatVolume(index.volume),
            isPositive: index.change > 0,
            marketStatus: index.marketStatus,
            circuitLimit: index.circuitLimit
          })),
          topGainers: topGainers.map(stock => ({
            symbol: stock.symbol,
            name: stock.name,
            price: stock.lastPrice,
            change: stock.changePercent,
            volume: formatVolume(stock.volume),
            isPositive: true
          })),
          topLosers: topLosers.map(stock => ({
            symbol: stock.symbol,
            name: stock.name,
            price: stock.lastPrice,
            change: stock.changePercent,
            volume: formatVolume(stock.volume),
            isPositive: false
          })),
          mostActive: activeStocks.map(stock => ({
            symbol: stock.symbol,
            name: stock.name,
            price: stock.lastPrice,
            change: stock.changePercent,
            volume: formatVolume(stock.volume),
            isPositive: stock.change > 0
          })),
          marketStatus: status,
          lastUpdated: new Date().toISOString()
        })
    }
  } catch (error) {
    console.error('Error fetching market data:', error)
    
    // Fallback to sample data if NEPSE API fails
    console.log('Falling back to sample data due to API error')
    return NextResponse.json(getFallbackMarketData())
  }
}

// Helper function to format volume numbers
function formatVolume(volume: number): string {
  if (volume >= 1000000) {
    return `${(volume / 1000000).toFixed(1)}M`
  } else if (volume >= 1000) {
    return `${(volume / 1000).toFixed(1)}K`
  }
  return volume.toString()
}

// Fallback market data for when NEPSE API is unavailable
function getFallbackMarketData() {
  return {
    indices: [
      {
        name: "NEPSE",
        value: 2456.78,
        change: 1.2,
        changeValue: 29.15,
        volume: "1.2B",
        isPositive: true,
        marketStatus: "CLOSED",
        circuitLimit: 10
      },
      {
        name: "Sensitive",
        value: 489.23,
        change: -0.8,
        changeValue: -3.94,
        volume: "890M",
        isPositive: false,
        marketStatus: "CLOSED",
        circuitLimit: 10
      },
      {
        name: "Float",
        value: 156.89,
        change: 2.1,
        changeValue: 3.23,
        volume: "456M",
        isPositive: true,
        marketStatus: "CLOSED",
        circuitLimit: 10
      },
      {
        name: "Banking",
        value: 2345.67,
        change: 0.5,
        changeValue: 11.73,
        volume: "2.1B",
        isPositive: true,
        marketStatus: "CLOSED",
        circuitLimit: 10
      }
    ],
    topGainers: [
      {
        symbol: "NABIL",
        name: "Nabil Bank",
        price: 1150.00,
        change: 5.2,
        volume: "125K",
        isPositive: true
      },
      {
        symbol: "EBL",
        name: "Everest Bank",
        price: 450.00,
        change: 4.8,
        volume: "89K",
        isPositive: true
      },
      {
        symbol: "NICA",
        name: "NIC Asia",
        price: 980.00,
        change: 3.9,
        volume: "156K",
        isPositive: true
      },
      {
        symbol: "SBIL",
        name: "Sanima Bank",
        price: 320.00,
        change: 3.5,
        volume: "67K",
        isPositive: true
      }
    ],
    topLosers: [
      {
        symbol: "UPPER",
        name: "Upper Tamakoshi",
        price: 450.00,
        change: -3.2,
        volume: "234K",
        isPositive: false
      },
      {
        symbol: "HHL",
        name: "Hydroelectricity",
        price: 280.00,
        change: -2.8,
        volume: "145K",
        isPositive: false
      },
      {
        symbol: "API",
        name: "API Power",
        price: 180.00,
        change: -2.5,
        volume: "89K",
        isPositive: false
      },
      {
        symbol: "CHCL",
        name: "Chilime Hydro",
        price: 220.00,
        change: -2.1,
        volume: "112K",
        isPositive: false
      }
    ],
    mostActive: [
      {
        symbol: "NABIL",
        name: "Nabil Bank",
        price: 1150.00,
        change: 1.2,
        volume: "1.2M",
        isPositive: true
      },
      {
        symbol: "UPPER",
        name: "Upper Tamakoshi",
        price: 450.00,
        change: -3.2,
        volume: "890K",
        isPositive: false
      }
    ],
    marketStatus: {
      status: "CLOSED" as const,
      nextOpen: "2024-01-15T11:00:00Z",
      nextClose: "2024-01-15T15:00:00Z",
      timezone: "NPT"
    },
    lastUpdated: new Date().toISOString(),
    isFallback: true
  }
}