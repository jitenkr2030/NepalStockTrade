"use client"

import { useState, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Progress } from "@/components/ui/progress"
import { 
  Download, 
  Upload, 
  FileText, 
  Calculator,
  Calendar,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Percent,
  Clock,
  CheckCircle,
  AlertCircle,
  FileSpreadsheet,
  Receipt,
  PieChart,
  BarChart3,
  Filter,
  Search
} from "lucide-react"

interface Trade {
  id: string
  symbol: string
  quantity: number
  price: number
  type: 'buy' | 'sell'
  timestamp: string
  fees: number
}

interface TaxLot {
  id: string
  symbol: string
  quantity: number
  buyPrice: number
  buyDate: string
  sellPrice?: number
  sellDate?: string
  status: 'open' | 'closed'
}

interface TaxCalculation {
  shortTermGains: number
  longTermGains: number
  shortTermLosses: number
  longTermLosses: number
  totalGains: number
  totalLosses: number
  netGains: number
  taxLiability: number
  effectiveRate: number
}

interface TaxReport {
  id: string
  taxYear: number
  period: {
    start: string
    end: string
  }
  calculations: TaxCalculation
  trades: Trade[]
  taxLots: TaxLot[]
  generatedAt: string
  status: 'draft' | 'final' | 'filed'
}

const sampleTrades: Trade[] = [
  { id: '1', symbol: 'NABIL', quantity: 100, price: 850, type: 'buy', timestamp: '2024-01-15T10:30:00Z', fees: 25 },
  { id: '2', symbol: 'NABIL', quantity: 50, price: 880, type: 'sell', timestamp: '2024-02-20T11:15:00Z', fees: 15 },
  { id: '3', symbol: 'EBL', quantity: 200, price: 450, type: 'buy', timestamp: '2024-03-10T09:45:00Z', fees: 30 },
  { id: '4', symbol: 'EBL', quantity: 100, price: 480, type: 'sell', timestamp: '2024-06-15T10:20:00Z', fees: 20 },
  { id: '5', symbol: 'NABIL', quantity: 150, price: 820, type: 'buy', timestamp: '2024-07-05T10:00:00Z', fees: 35 },
  { id: '6', symbol: 'EBL', quantity: 100, price: 490, type: 'sell', timestamp: '2024-08-20T11:30:00Z', fees: 18 },
  { id: '7', symbol: 'NABIL', quantity: 100, price: 900, type: 'sell', timestamp: '2024-12-10T10:45:00Z', fees: 22 }
]

const sampleTaxLots: TaxLot[] = [
  { id: '1', symbol: 'NABIL', quantity: 50, buyPrice: 850, buyDate: '2024-01-15T10:30:00Z', sellPrice: 880, sellDate: '2024-02-20T11:15:00Z', status: 'closed' },
  { id: '2', symbol: 'NABIL', quantity: 50, buyPrice: 850, buyDate: '2024-01-15T10:30:00Z', status: 'open' },
  { id: '3', symbol: 'EBL', quantity: 100, buyPrice: 450, buyDate: '2024-03-10T09:45:00Z', sellPrice: 480, sellDate: '2024-06-15T10:20:00Z', status: 'closed' },
  { id: '4', symbol: 'EBL', quantity: 100, buyPrice: 450, buyDate: '2024-03-10T09:45:00Z', sellPrice: 490, sellDate: '2024-08-20T11:30:00Z', status: 'closed' },
  { id: '5', symbol: 'NABIL', quantity: 100, buyPrice: 820, buyDate: '2024-07-05T10:00:00Z', sellPrice: 900, sellDate: '2024-12-10T10:45:00Z', status: 'closed' },
  { id: '6', symbol: 'NABIL', quantity: 50, buyPrice: 820, buyDate: '2024-07-05T10:00:00Z', status: 'open' }
]

const sampleCalculations: TaxCalculation = {
  shortTermGains: 12500,
  longTermGains: 8500,
  shortTermLosses: 2000,
  longTermLosses: 1500,
  totalGains: 21000,
  totalLosses: 3500,
  netGains: 17500,
  taxLiability: 2625,
  effectiveRate: 15
}

const sampleReports: TaxReport[] = [
  {
    id: 'report-1',
    taxYear: 2024,
    period: {
      start: '2024-01-01T00:00:00Z',
      end: '2024-12-31T23:59:59Z'
    },
    calculations: sampleCalculations,
    trades: sampleTrades,
    taxLots: sampleTaxLots,
    generatedAt: '2024-12-31T18:00:00Z',
    status: 'final'
  }
]

export function TaxReporting() {
  const [reports, setReports] = useState<TaxReport[]>(sampleReports)
  const [activeReport, setActiveReport] = useState<TaxReport>(sampleReports[0])
  const [isGenerating, setIsGenerating] = useState(false)
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear())
  const [taxSettings, setTaxSettings] = useState({
    shortTermRate: 15,
    longTermRate: 10,
    taxFreeThreshold: 50000,
    filingCurrency: 'NPR'
  })

  const generateTaxReport = async () => {
    setIsGenerating(true)
    
    try {
      const response = await fetch('/api/tax/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taxYear: selectedYear,
          settings: taxSettings
        })
      })

      if (response.ok) {
        const newReport: TaxReport = await response.json()
        setReports(prev => [...prev, newReport])
        setActiveReport(newReport)
      }
    } catch (error) {
      console.error('Failed to generate tax report:', error)
    } finally {
      setIsGenerating(false)
    }
  }

  const downloadReport = (format: 'pdf' | 'excel' | 'csv') => {
    // Mock download functionality
    const filename = `tax-report-${activeReport.taxYear}.${format}`
    console.log(`Downloading ${filename}`)
    
    // In production, this would generate and download the actual file
    alert(`Downloading ${filename} - This is a mock implementation`)
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('ne-NP', {
      style: 'currency',
      currency: 'NPR',
      minimumFractionDigits: 0
    }).format(amount)
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('ne-NP')
  }

  const getReportStatusColor = (status: string) => {
    switch (status) {
      case 'final': return 'bg-green-100 text-green-800'
      case 'filed': return 'bg-blue-100 text-blue-800'
      case 'draft': return 'bg-yellow-100 text-yellow-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Tax Reporting System</h2>
          <p className="text-gray-600">Generate comprehensive tax reports for your trading activities</p>
        </div>
        <div className="flex gap-2">
          <Select value={selectedYear.toString()} onValueChange={(value) => setSelectedYear(parseInt(value))}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 5 }, (_, i) => {
                const year = new Date().getFullYear() - i
                return (
                  <SelectItem key={year} value={year.toString()}>
                    {year}
                  </SelectItem>
                )
              })}
            </SelectContent>
          </Select>
          <Button onClick={generateTaxReport} disabled={isGenerating}>
            <Calculator className="h-4 w-4 mr-2" />
            {isGenerating ? 'Generating...' : 'Generate Report'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Reports List */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-lg">Tax Reports</CardTitle>
            <CardDescription>Your generated tax reports</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {reports.map((report) => (
                <div
                  key={report.id}
                  className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                    activeReport.id === report.id 
                      ? 'border-blue-500 bg-blue-50' 
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setActiveReport(report)}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <h3 className="font-medium text-sm">Tax Year {report.taxYear}</h3>
                      <p className="text-xs text-gray-600">
                        {formatDate(report.period.start)} - {formatDate(report.period.end)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={`text-xs ${getReportStatusColor(report.status)}`}>
                      {report.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Report Details */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg">Tax Report - {activeReport.taxYear}</CardTitle>
                <CardDescription>
                  Comprehensive tax calculation and reporting
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => downloadReport('pdf')}>
                  <Download className="h-4 w-4 mr-2" />
                  PDF
                </Button>
                <Button variant="outline" onClick={() => downloadReport('excel')}>
                  <FileSpreadsheet className="h-4 w-4 mr-2" />
                  Excel
                </Button>
                <Button variant="outline" onClick={() => downloadReport('csv')}>
                  <FileText className="h-4 w-4 mr-2" />
                  CSV
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="summary" className="w-full">
              <TabsList>
                <TabsTrigger value="summary">Summary</TabsTrigger>
                <TabsTrigger value="calculations">Calculations</TabsTrigger>
                <TabsTrigger value="trades">Trades</TabsTrigger>
                <TabsTrigger value="tax-lots">Tax Lots</TabsTrigger>
                <TabsTrigger value="settings">Settings</TabsTrigger>
              </TabsList>
              
              <TabsContent value="summary" className="mt-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Total Gains</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-lg font-bold text-green-600">
                        {formatCurrency(activeReport.calculations.totalGains)}
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Total Losses</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-lg font-bold text-red-600">
                        {formatCurrency(activeReport.calculations.totalLosses)}
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Net Gains</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-lg font-bold text-blue-600">
                        {formatCurrency(activeReport.calculations.netGains)}
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Tax Liability</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-lg font-bold text-orange-600">
                        {formatCurrency(activeReport.calculations.taxLiability)}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Gains Breakdown</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-sm">Short Term Gains:</span>
                        <span className="font-medium text-green-600">
                          {formatCurrency(activeReport.calculations.shortTermGains)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Long Term Gains:</span>
                        <span className="font-medium text-green-600">
                          {formatCurrency(activeReport.calculations.longTermGains)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Short Term Losses:</span>
                        <span className="font-medium text-red-600">
                          {formatCurrency(activeReport.calculations.shortTermLosses)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Long Term Losses:</span>
                        <span className="font-medium text-red-600">
                          {formatCurrency(activeReport.calculations.longTermLosses)}
                        </span>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Tax Information</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-sm">Effective Tax Rate:</span>
                        <span className="font-medium">
                          {activeReport.calculations.effectiveRate}%
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Short Term Rate:</span>
                        <span className="font-medium">
                          {taxSettings.shortTermRate}%
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Long Term Rate:</span>
                        <span className="font-medium">
                          {taxSettings.longTermRate}%
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Tax Free Threshold:</span>
                        <span className="font-medium">
                          {formatCurrency(taxSettings.taxFreeThreshold)}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>
              
              <TabsContent value="calculations" className="mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Detailed Tax Calculations</CardTitle>
                    <CardDescription>Step-by-step tax calculation breakdown</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-3">
                          <h3 className="font-medium">Capital Gains</h3>
                          <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                              <span>Short Term Gains:</span>
                              <span className="font-medium text-green-600">
                                {formatCurrency(activeReport.calculations.shortTermGains)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Long Term Gains:</span>
                              <span className="font-medium text-green-600">
                                {formatCurrency(activeReport.calculations.longTermGains)}
                              </span>
                            </div>
                            <div className="border-t pt-2 flex justify-between font-medium">
                              <span>Total Gains:</span>
                              <span className="text-green-600">
                                {formatCurrency(activeReport.calculations.totalGains)}
                              </span>
                            </div>
                          </div>
                        </div>
                        
                        <div className="space-y-3">
                          <h3 className="font-medium">Capital Losses</h3>
                          <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                              <span>Short Term Losses:</span>
                              <span className="font-medium text-red-600">
                                {formatCurrency(activeReport.calculations.shortTermLosses)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Long Term Losses:</span>
                              <span className="font-medium text-red-600">
                                {formatCurrency(activeReport.calculations.longTermLosses)}
                              </span>
                            </div>
                            <div className="border-t pt-2 flex justify-between font-medium">
                              <span>Total Losses:</span>
                              <span className="text-red-600">
                                {formatCurrency(activeReport.calculations.totalLosses)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                      
                      <div className="border-t pt-4">
                        <h3 className="font-medium mb-3">Tax Calculation</h3>
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span>Net Gains (Total Gains - Total Losses):</span>
                            <span className="font-medium">
                              {formatCurrency(activeReport.calculations.netGains)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>Less: Tax Free Threshold:</span>
                            <span className="font-medium">
                              ({formatCurrency(taxSettings.taxFreeThreshold)})
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>Taxable Amount:</span>
                            <span className="font-medium">
                              {formatCurrency(Math.max(0, activeReport.calculations.netGains - taxSettings.taxFreeThreshold))}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>Effective Tax Rate:</span>
                            <span className="font-medium">
                              {activeReport.calculations.effectiveRate}%
                            </span>
                          </div>
                          <div className="border-t pt-2 flex justify-between font-medium text-lg">
                            <span>Tax Liability:</span>
                            <span className="text-orange-600">
                              {formatCurrency(activeReport.calculations.taxLiability)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
              
              <TabsContent value="trades" className="mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Trading Activity</CardTitle>
                    <CardDescription>All trades included in this tax report</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {activeReport.trades.map((trade) => (
                        <div key={trade.id} className="border rounded-lg p-3">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <Badge variant={trade.type === 'buy' ? 'default' : 'secondary'}>
                                {trade.type.toUpperCase()}
                              </Badge>
                              <span className="font-medium">{trade.symbol}</span>
                            </div>
                            <div className="text-sm text-gray-600">
                              {formatDate(trade.timestamp)}
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-4 text-sm">
                            <div>
                              <span className="text-gray-600">Quantity:</span>
                              <div className="font-medium">{trade.quantity}</div>
                            </div>
                            <div>
                              <span className="text-gray-600">Price:</span>
                              <div className="font-medium">{formatCurrency(trade.price)}</div>
                            </div>
                            <div>
                              <span className="text-gray-600">Fees:</span>
                              <div className="font-medium">{formatCurrency(trade.fees)}</div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
              
              <TabsContent value="tax-lots" className="mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Tax Lots</CardTitle>
                    <CardDescription>Detailed tax lot accounting for capital gains</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {activeReport.taxLots.map((lot) => (
                        <div key={lot.id} className="border rounded-lg p-3">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{lot.symbol}</span>
                              <Badge variant={lot.status === 'closed' ? 'default' : 'outline'}>
                                {lot.status}
                              </Badge>
                            </div>
                            <div className="text-sm text-gray-600">
                              {lot.quantity} shares
                            </div>
                          </div>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                            <div>
                              <span className="text-gray-600">Buy Price:</span>
                              <div className="font-medium">{formatCurrency(lot.buyPrice)}</div>
                            </div>
                            <div>
                              <span className="text-gray-600">Buy Date:</span>
                              <div className="font-medium">{formatDate(lot.buyDate)}</div>
                            </div>
                            {lot.sellPrice && (
                              <>
                                <div>
                                  <span className="text-gray-600">Sell Price:</span>
                                  <div className="font-medium">{formatCurrency(lot.sellPrice)}</div>
                                </div>
                                <div>
                                  <span className="text-gray-600">Sell Date:</span>
                                  <div className="font-medium">{formatDate(lot.sellDate!)}</div>
                                </div>
                              </>
                            )}
                          </div>
                          {lot.sellPrice && (
                            <div className="mt-2 pt-2 border-t">
                              <div className="flex justify-between text-sm">
                                <span className="text-gray-600">Gain/Loss:</span>
                                <span className={`font-medium ${
                                  (lot.sellPrice - lot.buyPrice) * lot.quantity > 0 
                                    ? 'text-green-600' 
                                    : 'text-red-600'
                                }`}>
                                  {formatCurrency((lot.sellPrice - lot.buyPrice) * lot.quantity)}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
              
              <TabsContent value="settings" className="mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Tax Settings</CardTitle>
                    <CardDescription>Configure tax rates and thresholds</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-4">
                        <div>
                          <Label htmlFor="short-term-rate">Short Term Capital Gains Rate (%)</Label>
                          <Input
                            id="short-term-rate"
                            type="number"
                            value={taxSettings.shortTermRate}
                            onChange={(e) => setTaxSettings(prev => ({ 
                              ...prev, 
                              shortTermRate: parseInt(e.target.value) 
                            }))}
                          />
                        </div>
                        <div>
                          <Label htmlFor="long-term-rate">Long Term Capital Gains Rate (%)</Label>
                          <Input
                            id="long-term-rate"
                            type="number"
                            value={taxSettings.longTermRate}
                            onChange={(e) => setTaxSettings(prev => ({ 
                              ...prev, 
                              longTermRate: parseInt(e.target.value) 
                            }))}
                          />
                        </div>
                      </div>
                      
                      <div className="space-y-4">
                        <div>
                          <Label htmlFor="tax-free-threshold">Tax Free Threshold</Label>
                          <Input
                            id="tax-free-threshold"
                            type="number"
                            value={taxSettings.taxFreeThreshold}
                            onChange={(e) => setTaxSettings(prev => ({ 
                              ...prev, 
                              taxFreeThreshold: parseInt(e.target.value) 
                            }))}
                          />
                        </div>
                        <div>
                          <Label htmlFor="filing-currency">Filing Currency</Label>
                          <Select value={taxSettings.filingCurrency} onValueChange={(value) => 
                            setTaxSettings(prev => ({ ...prev, filingCurrency: value }))
                          }>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="NPR">Nepalese Rupee (NPR)</SelectItem>
                              <SelectItem value="USD">US Dollar (USD)</SelectItem>
                              <SelectItem value="EUR">Euro (EUR)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>
                    
                    <div className="mt-6 p-4 bg-blue-50 rounded-lg">
                      <h3 className="font-medium text-blue-800 mb-2">Tax Information</h3>
                      <p className="text-sm text-blue-700">
                        These settings are used for tax calculations. Please consult with a tax professional 
                        to ensure compliance with current tax laws and regulations in your jurisdiction.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}