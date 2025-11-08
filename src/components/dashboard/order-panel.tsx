"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Plus, Minus, Clock, CheckCircle, XCircle, AlertTriangle, Shield } from "lucide-react"
import { useWebSocket } from "@/hooks/use-websocket"
import { useAuth } from "@/contexts/auth-context"

const orderTypes = [
  { value: "MARKET", label: "Market" },
  { value: "LIMIT", label: "Limit" },
  { value: "STOP_LOSS", label: "Stop Loss" },
  { value: "STOP_LIMIT", label: "Stop Limit" }
]

const sampleStocks = [
  { symbol: "NABIL", name: "Nabil Bank", price: 1150.00 },
  { symbol: "EBL", name: "Everest Bank", price: 450.00 },
  { symbol: "NICA", name: "NIC Asia", price: 980.00 },
  { symbol: "UPPER", name: "Upper Tamakoshi", price: 450.00 }
]

export function OrderPanel() {
  const { orders, placeOrder, cancelOrder } = useWebSocket()
  const { user } = useAuth()
  const [orderForm, setOrderForm] = useState({
    symbol: "",
    type: "MARKET",
    side: "BUY",
    quantity: "",
    price: "",
    stopPrice: ""
  })
  const [riskCheck, setRiskCheck] = useState<any>(null)
  const [checkingRisk, setCheckingRisk] = useState(false)

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!user) {
      alert("Please log in to place orders")
      return
    }
    
    // Perform risk check first
    setCheckingRisk(true)
    try {
      const orderData = {
        symbol: orderForm.symbol,
        type: orderForm.type,
        side: orderForm.side,
        quantity: parseInt(orderForm.quantity),
        price: orderForm.type === "MARKET" ? sampleStocks.find(s => s.symbol === orderForm.symbol)?.price || 0 : parseFloat(orderForm.price || "0")
      }
      
      const response = await fetch('/api/risk/check', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('auth_token')}`
        },
        body: JSON.stringify(orderData)
      })
      
      const riskResult = await response.json()
      setRiskCheck(riskResult)
      
      if (riskResult.orderAllowed) {
        // Place the order
        placeOrder({
          symbol: orderForm.symbol,
          type: orderForm.type,
          side: orderForm.side,
          quantity: parseInt(orderForm.quantity),
          ...(orderForm.price && { price: parseFloat(orderForm.price) }),
          ...(orderForm.stopPrice && { stopPrice: parseFloat(orderForm.stopPrice) })
        })
        
        // Reset form
        setOrderForm({
          symbol: "",
          type: "MARKET",
          side: "BUY",
          quantity: "",
          price: "",
          stopPrice: ""
        })
        setRiskCheck(null)
      }
    } catch (error) {
      console.error('Risk check failed:', error)
      alert('Failed to perform risk check')
    } finally {
      setCheckingRisk(false)
    }
  }

  const handleCancelOrder = (orderId: string) => {
    cancelOrder(orderId)
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING":
        return <Badge variant="secondary"><Clock className="w-3 h-3 mr-1" />Pending</Badge>
      case "PARTIALLY_FILLED":
        return <Badge variant="default"><Clock className="w-3 h-3 mr-1" />Partial</Badge>
      case "FILLED":
        return <Badge variant="default" className="bg-green-600"><CheckCircle className="w-3 h-3 mr-1" />Filled</Badge>
      case "CANCELLED":
        return <Badge variant="destructive"><XCircle className="w-3 h-3 mr-1" />Cancelled</Badge>
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  const getRiskBadge = (level: string) => {
    switch (level) {
      case "LOW":
        return <Badge variant="default" className="bg-green-600">Low Risk</Badge>
      case "MEDIUM":
        return <Badge variant="default" className="bg-yellow-600">Medium Risk</Badge>
      case "HIGH":
        return <Badge variant="destructive">High Risk</Badge>
      default:
        return null
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Plus className="h-5 w-5" />
          <span>Order Panel</span>
          {user && (
            <Badge variant="outline" className="text-xs">
              <Shield className="w-3 h-3 mr-1" />
              Risk Protected
            </Badge>
          )}
        </CardTitle>
        <CardDescription>
          Place new orders and manage active trades
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="new-order" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="new-order">New Order</TabsTrigger>
            <TabsTrigger value="active-orders">Active Orders ({orders.filter(o => o.status !== 'FILLED' && o.status !== 'CANCELLED').length})</TabsTrigger>
          </TabsList>
          
          <TabsContent value="new-order" className="space-y-4">
            {!user && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Please log in to place orders. Demo credentials: trader@nepse.com / password
                </AlertDescription>
              </Alert>
            )}
            
            <form onSubmit={handleOrderSubmit} className="space-y-4">
              {/* Stock Selection */}
              <div className="space-y-2">
                <Label htmlFor="symbol">Stock Symbol</Label>
                <Select 
                  value={orderForm.symbol} 
                  onValueChange={(value) => setOrderForm({...orderForm, symbol: value})}
                  disabled={!user}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select stock" />
                  </SelectTrigger>
                  <SelectContent>
                    {sampleStocks.map((stock) => (
                      <SelectItem key={stock.symbol} value={stock.symbol}>
                        {stock.symbol} - {stock.name} (₹{stock.price})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Order Type and Side */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="type">Order Type</Label>
                  <Select 
                    value={orderForm.type} 
                    onValueChange={(value) => setOrderForm({...orderForm, type: value})}
                    disabled={!user}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {orderTypes.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="side">Side</Label>
                  <Select 
                    value={orderForm.side} 
                    onValueChange={(value) => setOrderForm({...orderForm, side: value})}
                    disabled={!user}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="BUY">
                        <div className="flex items-center space-x-2">
                          <Plus className="w-4 h-4 text-green-600" />
                          <span>Buy</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="SELL">
                        <div className="flex items-center space-x-2">
                          <Minus className="w-4 h-4 text-red-600" />
                          <span>Sell</span>
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Quantity */}
              <div className="space-y-2">
                <Label htmlFor="quantity">Quantity</Label>
                <Input
                  id="quantity"
                  type="number"
                  placeholder="Enter quantity"
                  value={orderForm.quantity}
                  onChange={(e) => setOrderForm({...orderForm, quantity: e.target.value})}
                  disabled={!user}
                />
              </div>

              {/* Price (for Limit orders) */}
              {(orderForm.type === "LIMIT" || orderForm.type === "STOP_LIMIT") && (
                <div className="space-y-2">
                  <Label htmlFor="price">Price (₹)</Label>
                  <Input
                    id="price"
                    type="number"
                    step="0.01"
                    placeholder="Enter price"
                    value={orderForm.price}
                    onChange={(e) => setOrderForm({...orderForm, price: e.target.value})}
                    disabled={!user}
                  />
                </div>
              )}

              {/* Stop Price (for Stop orders) */}
              {(orderForm.type === "STOP_LOSS" || orderForm.type === "STOP_LIMIT") && (
                <div className="space-y-2">
                  <Label htmlFor="stopPrice">Stop Price (₹)</Label>
                  <Input
                    id="stopPrice"
                    type="number"
                    step="0.01"
                    placeholder="Enter stop price"
                    value={orderForm.stopPrice}
                    onChange={(e) => setOrderForm({...orderForm, stopPrice: e.target.value})}
                    disabled={!user}
                  />
                </div>
              )}

              {/* Risk Check Results */}
              {riskCheck && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Risk Assessment</span>
                    {getRiskBadge(riskCheck.riskLevel)}
                  </div>
                  
                  {riskCheck.orderAllowed ? (
                    <Alert>
                      <CheckCircle className="h-4 w-4" />
                      <AlertDescription>
                        Order within risk limits. Ready to execute.
                      </AlertDescription>
                    </Alert>
                  ) : (
                    <Alert variant="destructive">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertDescription>
                        Order exceeds risk limits and cannot be placed.
                        {riskCheck.failedChecks?.map((check: any, index: number) => (
                          <div key={index} className="text-xs mt-1">
                            • {check.type.replace('_', ' ').toUpperCase()}: {check.limit ? `Limit: ₹${check.limit.toLocaleString()}` : 'Limit exceeded'}
                          </div>
                        ))}
                      </AlertDescription>
                    </Alert>
                  )}
                </div>
              )}

              {/* Submit Button */}
              <Button 
                type="submit" 
                className={`w-full ${orderForm.side === "BUY" ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"}`}
                disabled={!user || !orderForm.symbol || !orderForm.quantity || checkingRisk}
              >
                {checkingRisk ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Checking Risk...
                  </>
                ) : (
                  `${orderForm.side === "BUY" ? "Buy" : "Sell"} ${orderForm.symbol}`
                )}
              </Button>
            </form>
          </TabsContent>
          
          <TabsContent value="active-orders" className="space-y-4">
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {orders.filter(o => o.status !== 'FILLED' && o.status !== 'CANCELLED').map((order) => (
                <div key={order.id} className="border rounded-lg p-3 space-y-2">
                  <div className="flex justify-between items-start">
                    <div className="flex items-center space-x-2">
                      <span className="font-semibold">{order.symbol}</span>
                      {getStatusBadge(order.status)}
                    </div>
                    <div className="text-right">
                      <span className={`text-sm font-medium ${order.side === "BUY" ? "text-green-600" : "text-red-600"}`}>
                        {order.side}
                      </span>
                      <div className="text-xs text-gray-500">
                        {new Date(order.createdAt).toLocaleTimeString()}
                      </div>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-gray-500">Type:</span>
                      <span className="ml-2 font-medium">{order.type}</span>
                    </div>
                    <div>
                      <span className="text-gray-500">Qty:</span>
                      <span className="ml-2 font-medium">{order.quantity}</span>
                    </div>
                    {order.price && (
                      <div>
                        <span className="text-gray-500">Price:</span>
                        <span className="ml-2 font-medium">₹{order.price}</span>
                      </div>
                    )}
                    <div>
                      <span className="text-gray-500">Filled:</span>
                      <span className="ml-2 font-medium">{order.filled}/{order.quantity}</span>
                    </div>
                  </div>
                  
                  <div className="flex space-x-2">
                    <Button variant="outline" size="sm" className="flex-1">
                      Modify
                    </Button>
                    <Button 
                      variant="destructive" 
                      size="sm" 
                      className="flex-1"
                      onClick={() => handleCancelOrder(order.id)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ))}
              
              {orders.filter(o => o.status !== 'FILLED' && o.status !== 'CANCELLED').length === 0 && (
                <div className="text-center py-8">
                  <Clock className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                    No Active Orders
                  </h3>
                  <p className="text-gray-500 dark:text-gray-400">
                    Place a new order to get started
                  </p>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}