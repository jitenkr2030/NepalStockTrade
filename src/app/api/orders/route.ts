import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { z } from 'zod'

// Order validation schema
const orderSchema = z.object({
  symbol: z.string().min(1, 'Symbol is required'),
  type: z.enum(['MARKET', 'LIMIT', 'STOP_LOSS', 'STOP_LIMIT']),
  side: z.enum(['BUY', 'SELL']),
  quantity: z.number().positive('Quantity must be positive'),
  price: z.number().optional(),
  stopPrice: z.number().optional(),
  userId: z.string().optional()
})

// GET /api/orders - Get all orders for a user
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    const status = searchParams.get('status')

    // Build where clause
    const where: any = {}
    if (userId) {
      where.userId = userId
    }
    if (status) {
      where.status = status
    }

    // Fetch orders from database
    const orders = await db.order.findMany({
      where,
      include: {
        stock: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    return NextResponse.json(orders)
  } catch (error) {
    console.error('Error fetching orders:', error)
    return NextResponse.json(
      { error: 'Failed to fetch orders' },
      { status: 500 }
    )
  }
}

// POST /api/orders - Create a new order
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Validate order data
    const validatedData = orderSchema.parse(body)
    
    // Find or create stock
    let stock = await db.stock.findUnique({
      where: { symbol: validatedData.symbol }
    })
    
    if (!stock) {
      // Create new stock if it doesn't exist
      stock = await db.stock.create({
        data: {
          symbol: validatedData.symbol,
          name: validatedData.symbol, // Default name to symbol
          currentPrice: validatedData.price || 0
        }
      })
    }
    
    // Create new order
    const newOrder = await db.order.create({
      data: {
        userId: validatedData.userId || 'user1', // Default user for demo
        stockId: stock.id,
        type: validatedData.type,
        side: validatedData.side,
        quantity: validatedData.quantity,
        price: validatedData.price,
        stopPrice: validatedData.stopPrice,
        status: 'PENDING'
      },
      include: {
        stock: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    })
    
    return NextResponse.json(newOrder, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation failed', details: error.errors },
        { status: 400 }
      )
    }
    
    console.error('Error creating order:', error)
    return NextResponse.json(
      { error: 'Failed to create order' },
      { status: 500 }
    )
  }
}

// PUT /api/orders - Update an order (modify/cancel)
export async function PUT(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const orderId = searchParams.get('id')
    const action = searchParams.get('action') // 'modify' or 'cancel'
    
    if (!orderId) {
      return NextResponse.json(
        { error: 'Order ID is required' },
        { status: 400 }
      )
    }
    
    const body = await request.json()
    
    // Find the order
    const order = await db.order.findUnique({
      where: { id: orderId },
      include: {
        stock: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    })
    
    if (!order) {
      return NextResponse.json(
        { error: 'Order not found' },
        { status: 404 }
      )
    }
    
    if (action === 'cancel') {
      // Cancel the order
      const updatedOrder = await db.order.update({
        where: { id: orderId },
        data: { status: 'CANCELLED' },
        include: {
          stock: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        }
      })
      return NextResponse.json(updatedOrder)
    } else if (action === 'modify') {
      // Modify the order (only if it's still pending)
      if (order.status !== 'PENDING') {
        return NextResponse.json(
          { error: 'Cannot modify order that is not pending' },
          { status: 400 }
        )
      }
      
      // Validate and update order data
      const validatedData = orderSchema.partial().parse(body)
      
      const updatedOrder = await db.order.update({
        where: { id: orderId },
        data: {
          type: validatedData.type,
          side: validatedData.side,
          quantity: validatedData.quantity,
          price: validatedData.price,
          stopPrice: validatedData.stopPrice
        },
        include: {
          stock: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        }
      })
      
      return NextResponse.json(updatedOrder)
    } else {
      return NextResponse.json(
        { error: 'Invalid action. Use "modify" or "cancel"' },
        { status: 400 }
      )
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation failed', details: error.errors },
        { status: 400 }
      )
    }
    
    console.error('Error updating order:', error)
    return NextResponse.json(
      { error: 'Failed to update order' },
      { status: 500 }
    )
  }
}