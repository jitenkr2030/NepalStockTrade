import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { z } from 'zod'

// Watchlist validation schema
const watchlistSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  userId: z.string().min(1, 'User ID is required')
})

const watchlistItemSchema = z.object({
  watchlistId: z.string().min(1, 'Watchlist ID is required'),
  symbol: z.string().min(1, 'Symbol is required')
})

// Sample watchlist data - in a real implementation, this would come from the database
let sampleWatchlists = [
  {
    id: "1",
    userId: "user1",
    name: "My Favorites",
    createdAt: "2024-01-15T09:00:00Z",
    items: [
      {
        id: "1",
        watchlistId: "1",
        symbol: "NABIL",
        createdAt: "2024-01-15T09:00:00Z"
      },
      {
        id: "2",
        watchlistId: "1",
        symbol: "EBL",
        createdAt: "2024-01-15T09:05:00Z"
      },
      {
        id: "3",
        watchlistId: "1",
        symbol: "NICA",
        createdAt: "2024-01-15T09:10:00Z"
      }
    ]
  },
  {
    id: "2",
    userId: "user1",
    name: "Banking Stocks",
    createdAt: "2024-01-15T10:00:00Z",
    items: [
      {
        id: "4",
        watchlistId: "2",
        symbol: "NABIL",
        createdAt: "2024-01-15T10:00:00Z"
      },
      {
        id: "5",
        watchlistId: "2",
        symbol: "EBL",
        createdAt: "2024-01-15T10:05:00Z"
      },
      {
        id: "6",
        watchlistId: "2",
        symbol: "NICA",
        createdAt: "2024-01-15T10:10:00Z"
      },
      {
        id: "7",
        watchlistId: "2",
        symbol: "SBIL",
        createdAt: "2024-01-15T10:15:00Z"
      }
    ]
  }
]

// Sample stock data for watchlist items
const sampleStocks = {
  "NABIL": { symbol: "NABIL", name: "Nabil Bank", price: 1150.00, change: 5.2, volume: "125K" },
  "EBL": { symbol: "EBL", name: "Everest Bank", price: 450.00, change: 4.8, volume: "89K" },
  "NICA": { symbol: "NICA", name: "NIC Asia", price: 980.00, change: 3.9, volume: "156K" },
  "SBIL": { symbol: "SBIL", name: "Sanima Bank", price: 320.00, change: 3.5, volume: "67K" },
  "UPPER": { symbol: "UPPER", name: "Upper Tamakoshi", price: 450.00, change: -3.2, volume: "234K" },
  "HHL": { symbol: "HHL", name: "Hydroelectricity", price: 280.00, change: -2.8, volume: "145K" }
}

// GET /api/watchlist - Get all watchlists for a user
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    
    if (!userId) {
      return NextResponse.json(
        { error: 'User ID is required' },
        { status: 400 }
      )
    }
    
    // In a real implementation, you would fetch from the database
    let watchlists = sampleWatchlists.filter(w => w.userId === userId)
    
    // Enrich with stock data
    watchlists = watchlists.map(watchlist => ({
      ...watchlist,
      items: watchlist.items.map(item => ({
        ...item,
        stock: sampleStocks[item.symbol as keyof typeof sampleStocks] || null
      }))
    }))
    
    return NextResponse.json(watchlists)
  } catch (error) {
    console.error('Error fetching watchlists:', error)
    return NextResponse.json(
      { error: 'Failed to fetch watchlists' },
      { status: 500 }
    )
  }
}

// POST /api/watchlist - Create a new watchlist
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Validate watchlist data
    const validatedData = watchlistSchema.parse(body)
    
    // Create new watchlist
    const newWatchlist = {
      id: Date.now().toString(),
      ...validatedData,
      createdAt: new Date().toISOString(),
      items: []
    }
    
    // In a real implementation, you would save to the database
    sampleWatchlists.push(newWatchlist)
    
    return NextResponse.json(newWatchlist, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation failed', details: error.errors },
        { status: 400 }
      )
    }
    
    console.error('Error creating watchlist:', error)
    return NextResponse.json(
      { error: 'Failed to create watchlist' },
      { status: 500 }
    )
  }
}

// PUT /api/watchlist - Update watchlist (add/remove items)
export async function PUT(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const watchlistId = searchParams.get('id')
    const action = searchParams.get('action') // 'add' or 'remove'
    
    if (!watchlistId || !action) {
      return NextResponse.json(
        { error: 'Watchlist ID and action are required' },
        { status: 400 }
      )
    }
    
    const body = await request.json()
    const { symbol } = body
    
    if (!symbol) {
      return NextResponse.json(
        { error: 'Symbol is required' },
        { status: 400 }
      )
    }
    
    // Find the watchlist
    const watchlistIndex = sampleWatchlists.findIndex(w => w.id === watchlistId)
    if (watchlistIndex === -1) {
      return NextResponse.json(
        { error: 'Watchlist not found' },
        { status: 404 }
      )
    }
    
    const watchlist = sampleWatchlists[watchlistIndex]
    
    if (action === 'add') {
      // Check if item already exists
      const existingItem = watchlist.items.find(item => item.symbol === symbol)
      if (existingItem) {
        return NextResponse.json(
          { error: 'Stock already exists in watchlist' },
          { status: 400 }
        )
      }
      
      // Add new item
      const newItem = {
        id: Date.now().toString(),
        watchlistId,
        symbol,
        createdAt: new Date().toISOString()
      }
      
      watchlist.items.push(newItem)
      return NextResponse.json(newItem)
    } else if (action === 'remove') {
      // Remove item
      const itemIndex = watchlist.items.findIndex(item => item.symbol === symbol)
      if (itemIndex === -1) {
        return NextResponse.json(
          { error: 'Stock not found in watchlist' },
          { status: 404 }
        )
      }
      
      watchlist.items.splice(itemIndex, 1)
      return NextResponse.json({ message: 'Stock removed from watchlist' })
    } else {
      return NextResponse.json(
        { error: 'Invalid action. Use "add" or "remove"' },
        { status: 400 }
      )
    }
  } catch (error) {
    console.error('Error updating watchlist:', error)
    return NextResponse.json(
      { error: 'Failed to update watchlist' },
      { status: 500 }
    )
  }
}

// DELETE /api/watchlist - Delete a watchlist
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const watchlistId = searchParams.get('id')
    
    if (!watchlistId) {
      return NextResponse.json(
        { error: 'Watchlist ID is required' },
        { status: 400 }
      )
    }
    
    // Find and remove the watchlist
    const watchlistIndex = sampleWatchlists.findIndex(w => w.id === watchlistId)
    if (watchlistIndex === -1) {
      return NextResponse.json(
        { error: 'Watchlist not found' },
        { status: 404 }
      )
    }
    
    sampleWatchlists.splice(watchlistIndex, 1)
    
    return NextResponse.json({ message: 'Watchlist deleted successfully' })
  } catch (error) {
    console.error('Error deleting watchlist:', error)
    return NextResponse.json(
      { error: 'Failed to delete watchlist' },
      { status: 500 }
    )
  }
}