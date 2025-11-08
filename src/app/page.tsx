"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  BarChart3, 
  Settings, 
  Bell,
  Menu,
  Home,
  Wallet,
  FileText,
  Users,
  Activity,
  Search
} from "lucide-react"
import { Sidebar } from "@/components/dashboard/sidebar"
import { Header } from "@/components/dashboard/header"
import { MarketOverview } from "@/components/dashboard/market-overview"
import { PortfolioSummary } from "@/components/dashboard/portfolio-summary"
import { OrderPanel } from "@/components/dashboard/order-panel"
import { Watchlist } from "@/components/dashboard/watchlist"
import { NewsFeed } from "@/components/news/news-feed"
import { AuthGuard } from "@/components/auth/auth-guard"
import { StrategyBuilder } from "@/components/strategy-builder/strategy-builder"
import { ScriptEditor } from "@/components/script-editor/script-editor"
import { ParameterOptimizer } from "@/components/parameter-optimizer/parameter-optimizer"
import { TaxReporting } from "@/components/tax-reporting/tax-reporting"

export default function Dashboard() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [activeTab, setActiveTab] = useState('dashboard')

  return (
    <AuthGuard requiredRole="VIEWER">
      <div className="flex h-screen bg-background">
        <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        
        <div className="flex-1 flex flex-col overflow-hidden">
          <Header onMenuClick={() => setSidebarOpen(true)} />
          
          <main className="flex-1 overflow-x-hidden overflow-y-auto bg-gray-50 dark:bg-gray-900">
            <div className="container mx-auto px-4 py-6">
              <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
                  NEPSE Trading Dashboard
                </h1>
                <p className="text-gray-600 dark:text-gray-400 mt-2">
                  Welcome to your automated trading platform for Nepal Stock Exchange
                </p>
              </div>

              {/* Market Overview Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">NEPSE Index</CardTitle>
                    <TrendingUp className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">2,456.78</div>
                    <p className="text-xs text-muted-foreground">
                      <span className="text-green-600">+1.2%</span> from yesterday
                    </p>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Portfolio Value</CardTitle>
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">₹1,250,000</div>
                    <p className="text-xs text-muted-foreground">
                      <span className="text-green-600">+2.5%</span> today
                    </p>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Active Orders</CardTitle>
                    <BarChart3 className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">12</div>
                    <p className="text-xs text-muted-foreground">
                      8 buy, 4 sell orders
                    </p>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Daily P&L</CardTitle>
                    <Activity className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">+₹15,420</div>
                    <p className="text-xs text-muted-foreground">
                      <span className="text-green-600">+1.24%</span> return
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Main Content Tabs */}
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="grid w-full grid-cols-7">
                  <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
                  <TabsTrigger value="news">News & Analysis</TabsTrigger>
                  <TabsTrigger value="trading">Trading Center</TabsTrigger>
                  <TabsTrigger value="strategies">Strategy Builder</TabsTrigger>
                  <TabsTrigger value="scripts">Script Editor</TabsTrigger>
                  <TabsTrigger value="optimization">Parameter Opt.</TabsTrigger>
                  <TabsTrigger value="tax">Tax Reporting</TabsTrigger>
                </TabsList>

                <TabsContent value="dashboard" className="space-y-6">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left Column - Market Overview and Watchlist */}
                    <div className="lg:col-span-2 space-y-6">
                      <MarketOverview />
                      <Watchlist />
                    </div>
                    
                    {/* Right Column - Order Panel and Portfolio */}
                    <div className="space-y-6">
                      <AuthGuard requiredRole="TRADER">
                        <OrderPanel />
                      </AuthGuard>
                      <PortfolioSummary />
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="news" className="space-y-6">
                  <NewsFeed />
                </TabsContent>

                <TabsContent value="trading" className="space-y-6">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 space-y-6">
                      <MarketOverview />
                      <Watchlist />
                    </div>
                    <div className="space-y-6">
                      <AuthGuard requiredRole="TRADER">
                        <OrderPanel />
                      </AuthGuard>
                      <PortfolioSummary />
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="strategies" className="space-y-6">
                  <AuthGuard requiredRole="TRADER">
                    <StrategyBuilder />
                  </AuthGuard>
                </TabsContent>

                <TabsContent value="scripts" className="space-y-6">
                  <AuthGuard requiredRole="TRADER">
                    <ScriptEditor />
                  </AuthGuard>
                </TabsContent>

                <TabsContent value="optimization" className="space-y-6">
                  <AuthGuard requiredRole="TRADER">
                    <ParameterOptimizer />
                  </AuthGuard>
                </TabsContent>

                <TabsContent value="tax" className="space-y-6">
                  <AuthGuard requiredRole="TRADER">
                    <TaxReporting />
                  </AuthGuard>
                </TabsContent>
              </Tabs>
            </div>
          </main>
        </div>
      </div>
    </AuthGuard>
  )
}