"use client"

import { useEffect, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'

interface MarketData {
  indices: Array<{
    name: string
    value: number
    change: number
    volume: string
  }>
  stocks: Array<{
    symbol: string
    price: number
    change: number
    volume: string
  }>
}

interface Order {
  id: string
  symbol: string
  type: string
  side: string
  quantity: number
  price?: number
  status: string
  createdAt: string
  filled: number
}

interface PortfolioUpdate {
  userId: string
  totalValue: number
  dailyChange: number
  timestamp: string
}

export const useWebSocket = () => {
  const socketRef = useRef<Socket | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const [marketData, setMarketData] = useState<MarketData | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [portfolioUpdate, setPortfolioUpdate] = useState<PortfolioUpdate | null>(null)

  useEffect(() => {
    // Initialize socket connection
    socketRef.current = io(process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:3000', {
      transports: ['websocket', 'polling']
    })

    const socket = socketRef.current

    // Connection events
    socket.on('connect', () => {
      console.log('Connected to WebSocket server')
      setIsConnected(true)
      
      // Subscribe to market data
      socket.emit('subscribe-market', { userId: 'user1' })
      
      // Subscribe to portfolio updates
      socket.emit('subscribe-portfolio', 'user1')
    })

    socket.on('disconnect', () => {
      console.log('Disconnected from WebSocket server')
      setIsConnected(false)
    })

    // Market data events
    socket.on('market-data', (data: MarketData) => {
      console.log('Received initial market data:', data)
      setMarketData(data)
    })

    socket.on('market-update', (data: MarketData) => {
      console.log('Received market update:', data)
      setMarketData(data)
    })

    // Order events
    socket.on('order-confirmed', (order: Order) => {
      console.log('Order confirmed:', order)
      setOrders(prev => [...prev, order])
    })

    socket.on('order-executed', (order: Order) => {
      console.log('Order executed:', order)
      setOrders(prev => prev.map(o => o.id === order.id ? order : o))
    })

    socket.on('order-cancelled', (data: { orderId: string; timestamp: string }) => {
      console.log('Order cancelled:', data)
      setOrders(prev => prev.map(o => 
        o.id === data.orderId ? { ...o, status: 'CANCELLED' } : o
      ))
    })

    // Portfolio events
    socket.on('portfolio-update', (update: PortfolioUpdate) => {
      console.log('Portfolio update:', update)
      setPortfolioUpdate(update)
    })

    // Message events
    socket.on('message', (msg: { text: string; senderId: string; timestamp: string }) => {
      console.log('Received message:', msg)
    })

    // Cleanup on unmount
    return () => {
      if (socket) {
        socket.disconnect()
      }
    }
  }, [])

  // Functions to interact with the server
  const placeOrder = (orderData: {
    symbol: string
    type: string
    side: string
    quantity: number
    price?: number
  }) => {
    if (socketRef.current) {
      socketRef.current.emit('place-order', orderData)
    }
  }

  const cancelOrder = (orderId: string) => {
    if (socketRef.current) {
      socketRef.current.emit('cancel-order', orderId)
    }
  }

  const subscribeToMarket = (data: any) => {
    if (socketRef.current) {
      socketRef.current.emit('subscribe-market', data)
    }
  }

  const unsubscribeFromMarket = () => {
    if (socketRef.current) {
      socketRef.current.emit('unsubscribe-market')
    }
  }

  const subscribeToPortfolio = (userId: string) => {
    if (socketRef.current) {
      socketRef.current.emit('subscribe-portfolio', userId)
    }
  }

  return {
    isConnected,
    marketData,
    orders,
    portfolioUpdate,
    placeOrder,
    cancelOrder,
    subscribeToMarket,
    unsubscribeFromMarket,
    subscribeToPortfolio
  }
}