"use client"

import { useState, useCallback, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { 
  Play, 
  Save, 
  Trash2, 
  Download, 
  Upload,
  Code,
  Terminal,
  FileText,
  Settings,
  CheckCircle,
  XCircle,
  Clock,
  Database,
  TrendingUp,
  BarChart3
} from "lucide-react"

interface Script {
  id: string
  name: string
  description: string
  language: 'python' | 'javascript'
  code: string
  createdAt: string
  updatedAt: string
  status: 'draft' | 'saved' | 'running' | 'completed' | 'error'
  lastResult?: any
}

interface ScriptExecution {
  scriptId: string
  output: string
  error?: string
  executionTime: number
  timestamp: string
}

const sampleScripts = {
  python: `# NEPSE Trading Strategy Script
import pandas as pd
import numpy as np
from datetime import datetime, timedelta

def calculate_rsi(prices, period=14):
    """Calculate Relative Strength Index"""
    delta = prices.diff()
    gain = (delta.where(delta > 0, 0)).rolling(window=period).mean()
    loss = (-delta.where(delta < 0, 0)).rolling(window=period).mean()
    rs = gain / loss
    rsi = 100 - (100 / (1 + rs))
    return rsi

def trading_strategy(data):
    """Simple moving average crossover strategy"""
    # Calculate indicators
    data['MA_10'] = data['close'].rolling(window=10).mean()
    data['MA_20'] = data['close'].rolling(window=20).mean()
    data['RSI'] = calculate_rsi(data['close'])
    
    # Generate signals
    data['signal'] = 0
    data.loc[(data['MA_10'] > data['MA_20']) & (data['RSI'] < 70), 'signal'] = 1  # Buy
    data.loc[(data['MA_10'] < data['MA_20']) & (data['RSI'] > 30), 'signal'] = -1  # Sell
    
    return data

# Example usage
if __name__ == "__main__":
    # Load market data (this would come from NEPSE API)
    dates = pd.date_range(start='2024-01-01', end='2024-12-31', freq='D')
    prices = np.random.normal(100, 5, len(dates))  # Simulated price data
    
    data = pd.DataFrame({
        'date': dates,
        'close': prices,
        'volume': np.random.randint(1000, 10000, len(dates))
    })
    
    # Apply strategy
    result = trading_strategy(data)
    print("Strategy applied successfully!")
    print(f"Total signals generated: {len(result[result['signal'] != 0])}")`,

  javascript: `// NEPSE Trading Strategy Script
class TradingStrategy {
    constructor() {
        this.positions = [];
        this.balance = 100000; // Starting balance
        this.riskPerTrade = 0.02; // 2% risk per trade
    }

    calculateSMA(data, period) {
        return data.slice(-period).reduce((sum, price) => sum + price, 0) / period;
    }

    calculateEMA(data, period) {
        const multiplier = 2 / (period + 1);
        let ema = data[0];
        
        for (let i = 1; i < data.length; i++) {
            ema = (data[i] * multiplier) + (ema * (1 - multiplier));
        }
        
        return ema;
    }

    calculateRSI(data, period = 14) {
        const gains = [];
        const losses = [];
        
        for (let i = 1; i < data.length; i++) {
            const change = data[i] - data[i - 1];
            gains.push(change > 0 ? change : 0);
            losses.push(change < 0 ? Math.abs(change) : 0);
        }
        
        const avgGain = gains.slice(-period).reduce((sum, gain) => sum + gain, 0) / period;
        const avgLoss = losses.slice(-period).reduce((sum, loss) => sum + loss, 0) / period;
        
        const rs = avgGain / avgLoss;
        const rsi = 100 - (100 / (1 + rs));
        
        return rsi;
    }

    generateSignal(marketData) {
        const prices = marketData.map(candle => candle.close);
        const currentPrice = prices[prices.length - 1];
        
        // Calculate indicators
        const sma10 = this.calculateSMA(prices, 10);
        const sma20 = this.calculateSMA(prices, 20);
        const rsi = this.calculateRSI(prices);
        
        // Generate trading signal
        let signal = 'HOLD';
        let reason = '';
        
        if (sma10 > sma20 && rsi < 70) {
            signal = 'BUY';
            reason = 'Golden cross detected with RSI not overbought';
        } else if (sma10 < sma20 && rsi > 30) {
            signal = 'SELL';
            reason = 'Death cross detected with RSI not oversold';
        }
        
        return {
            signal,
            reason,
            indicators: {
                sma10,
                sma20,
                rsi,
                currentPrice
            }
        };
    }

    executeTrade(signal, marketData) {
        const currentPrice = marketData[marketData.length - 1].close;
        const positionSize = this.balance * this.riskPerTrade;
        
        if (signal.signal === 'BUY' && this.balance > positionSize) {
            const quantity = Math.floor(positionSize / currentPrice);
            this.positions.push({
                type: 'BUY',
                quantity,
                price: currentPrice,
                timestamp: new Date().toISOString()
            });
            this.balance -= positionSize;
            
            return {
                executed: true,
                type: 'BUY',
                quantity,
                price: currentPrice,
                reason: signal.reason
            };
        } else if (signal.signal === 'SELL' && this.positions.length > 0) {
            const lastPosition = this.positions[this.positions.length - 1];
            if (lastPosition.type === 'BUY') {
                const profit = (currentPrice - lastPosition.price) * lastPosition.quantity;
                this.balance += lastPosition.quantity * currentPrice;
                
                return {
                    executed: true,
                    type: 'SELL',
                    quantity: lastPosition.quantity,
                    price: currentPrice,
                    profit,
                    reason: signal.reason
                };
            }
        }
        
        return { executed: false, reason: 'No action taken' };
    }
}

// Example usage
const strategy = new TradingStrategy();

// Simulated market data
const marketData = [
    { close: 100.5, volume: 5000 },
    { close: 101.2, volume: 5200 },
    { close: 102.1, volume: 4800 },
    { close: 101.8, volume: 5100 },
    { close: 103.2, volume: 5500 }
];

const signal = strategy.generateSignal(marketData);
const trade = strategy.executeTrade(signal, marketData);

console.log('Signal:', signal);
console.log('Trade Result:', trade);
console.log('Current Balance:', strategy.balance);`
}

export function ScriptEditor() {
  const [scripts, setScripts] = useState<Script[]>([
    {
      id: 'script-1',
      name: 'Python Trading Strategy',
      description: 'Moving average crossover with RSI',
      language: 'python',
      code: sampleScripts.python,
      createdAt: '2024-01-15T10:00:00Z',
      updatedAt: '2024-01-15T10:00:00Z',
      status: 'saved'
    },
    {
      id: 'script-2',
      name: 'JavaScript Strategy',
      description: 'EMA-based trading system',
      language: 'javascript',
      code: sampleScripts.javascript,
      createdAt: '2024-01-15T11:00:00Z',
      updatedAt: '2024-01-15T11:00:00Z',
      status: 'saved'
    }
  ])
  
  const [activeScript, setActiveScript] = useState<Script>(scripts[0])
  const [executionLog, setExecutionLog] = useState<ScriptExecution[]>([])
  const [isRunning, setIsRunning] = useState(false)
  const [newScriptDialog, setNewScriptDialog] = useState(false)
  const [newScriptName, setNewScriptName] = useState('')
  const [newScriptDescription, setNewScriptDescription] = useState('')
  const [newScriptLanguage, setNewScriptLanguage] = useState<'python' | 'javascript'>('python')

  const executeScript = async () => {
    setIsRunning(true)
    try {
      const startTime = Date.now()
      
      const response = await fetch('/api/scripts/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scriptId: activeScript.id,
          code: activeScript.code,
          language: activeScript.language
        })
      })

      const result = await response.json()
      const executionTime = Date.now() - startTime

      const execution: ScriptExecution = {
        scriptId: activeScript.id,
        output: result.output || '',
        error: result.error,
        executionTime,
        timestamp: new Date().toISOString()
      }

      setExecutionLog(prev => [execution, ...prev])
      
      // Update script status
      setScripts(prev => prev.map(script => 
        script.id === activeScript.id 
          ? { 
              ...script, 
              status: result.error ? 'error' : 'completed',
              lastResult: result,
              updatedAt: new Date().toISOString()
            }
          : script
      ))
    } catch (error) {
      const execution: ScriptExecution = {
        scriptId: activeScript.id,
        output: '',
        error: 'Failed to execute script',
        executionTime: 0,
        timestamp: new Date().toISOString()
      }
      setExecutionLog(prev => [execution, ...prev])
    } finally {
      setIsRunning(false)
    }
  }

  const saveScript = async () => {
    try {
      const response = await fetch('/api/scripts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(activeScript)
      })

      if (response.ok) {
        setScripts(prev => prev.map(script => 
          script.id === activeScript.id 
            ? { ...script, status: 'saved', updatedAt: new Date().toISOString() }
            : script
        ))
      }
    } catch (error) {
      console.error('Failed to save script:', error)
    }
  }

  const createNewScript = () => {
    const newScript: Script = {
      id: `script-${Date.now()}`,
      name: newScriptName,
      description: newScriptDescription,
      language: newScriptLanguage,
      code: sampleScripts[newScriptLanguage],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'draft'
    }

    setScripts(prev => [...prev, newScript])
    setActiveScript(newScript)
    setNewScriptDialog(false)
    setNewScriptName('')
    setNewScriptDescription('')
  }

  const deleteScript = (scriptId: string) => {
    setScripts(prev => prev.filter(script => script.id !== scriptId))
    if (activeScript.id === scriptId && scripts.length > 1) {
      setActiveScript(scripts.find(script => script.id !== scriptId) || scripts[0])
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running': return 'bg-yellow-100 text-yellow-800'
      case 'completed': return 'bg-green-100 text-green-800'
      case 'error': return 'bg-red-100 text-red-800'
      case 'saved': return 'bg-blue-100 text-blue-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'running': return <Clock className="h-3 w-3" />
      case 'completed': return <CheckCircle className="h-3 w-3" />
      case 'error': return <XCircle className="h-3 w-3" />
      case 'saved': return <Save className="h-3 w-3" />
      default: return <FileText className="h-3 w-3" />
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Custom Scripting Framework</h2>
          <p className="text-gray-600">Write and execute custom trading algorithms in Python or JavaScript</p>
        </div>
        <div className="flex gap-2">
          <Dialog open={newScriptDialog} onOpenChange={setNewScriptDialog}>
            <DialogTrigger asChild>
              <Button>
                <Code className="h-4 w-4 mr-2" />
                New Script
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Script</DialogTitle>
                <DialogDescription>
                  Create a new trading script with your preferred language
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="script-name">Script Name</Label>
                  <Input
                    id="script-name"
                    value={newScriptName}
                    onChange={(e) => setNewScriptName(e.target.value)}
                    placeholder="Enter script name"
                  />
                </div>
                <div>
                  <Label htmlFor="script-description">Description</Label>
                  <Textarea
                    id="script-description"
                    value={newScriptDescription}
                    onChange={(e) => setNewScriptDescription(e.target.value)}
                    placeholder="Describe your script"
                    rows={2}
                  />
                </div>
                <div>
                  <Label htmlFor="script-language">Language</Label>
                  <Select value={newScriptLanguage} onValueChange={(value: 'python' | 'javascript') => setNewScriptLanguage(value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="python">Python</SelectItem>
                      <SelectItem value="javascript">JavaScript</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setNewScriptDialog(false)}>
                    Cancel
                  </Button>
                  <Button onClick={createNewScript} disabled={!newScriptName}>
                    Create Script
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Script List */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-lg">Scripts</CardTitle>
            <CardDescription>Your trading algorithms</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {scripts.map((script) => (
                <div
                  key={script.id}
                  className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                    activeScript.id === script.id 
                      ? 'border-blue-500 bg-blue-50' 
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setActiveScript(script)}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <h3 className="font-medium text-sm">{script.name}</h3>
                      <p className="text-xs text-gray-600">{script.description}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={(e) => {
                        e.stopPropagation()
                        deleteScript(script.id)
                      }}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs">
                      {script.language}
                    </Badge>
                    <Badge className={`text-xs ${getStatusColor(script.status)}`}>
                      <div className="flex items-center gap-1">
                        {getStatusIcon(script.status)}
                        {script.status}
                      </div>
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Code Editor */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg">{activeScript.name}</CardTitle>
                <CardDescription>{activeScript.description}</CardDescription>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={saveScript}>
                  <Save className="h-4 w-4 mr-2" />
                  Save
                </Button>
                <Button onClick={executeScript} disabled={isRunning}>
                  <Play className="h-4 w-4 mr-2" />
                  {isRunning ? 'Running...' : 'Execute'}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="editor" className="w-full">
              <TabsList>
                <TabsTrigger value="editor">Code Editor</TabsTrigger>
                <TabsTrigger value="output">Output & Results</TabsTrigger>
                <TabsTrigger value="settings">Settings</TabsTrigger>
              </TabsList>
              
              <TabsContent value="editor" className="mt-4">
                <div className="border rounded-lg">
                  <div className="flex items-center justify-between p-2 border-b bg-gray-50">
                    <div className="flex items-center gap-2">
                      <Code className="h-4 w-4" />
                      <span className="text-sm font-medium">
                        {activeScript.language === 'python' ? 'Python' : 'JavaScript'}
                      </span>
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {activeScript.language.toUpperCase()}
                    </Badge>
                  </div>
                  <Textarea
                    value={activeScript.code}
                    onChange={(e) => setActiveScript(prev => ({ ...prev, code: e.target.value }))}
                    className="min-h-[400px] font-mono text-sm resize-none border-0 focus:ring-0"
                    placeholder="Write your trading script here..."
                  />
                </div>
              </TabsContent>
              
              <TabsContent value="output" className="mt-4">
                <div className="space-y-4">
                  {executionLog.length > 0 ? (
                    <div className="space-y-3">
                      {executionLog.map((execution, index) => (
                        <Card key={index}>
                          <CardHeader className="pb-2">
                            <div className="flex items-center justify-between">
                              <CardTitle className="text-sm">Execution #{executionLog.length - index}</CardTitle>
                              <div className="flex items-center gap-2 text-xs text-gray-500">
                                <Clock className="h-3 w-3" />
                                {new Date(execution.timestamp).toLocaleTimeString()}
                                <span>•</span>
                                {execution.executionTime}ms
                              </div>
                            </div>
                          </CardHeader>
                          <CardContent>
                            {execution.error ? (
                              <Alert variant="destructive">
                                <XCircle className="h-4 w-4" />
                                <AlertDescription>
                                  <strong>Error:</strong> {execution.error}
                                </AlertDescription>
                              </Alert>
                            ) : (
                              <div className="space-y-2">
                                <div className="text-sm">
                                  <strong>Output:</strong>
                                </div>
                                <pre className="bg-gray-100 p-3 rounded text-xs overflow-x-auto">
                                  {execution.output || 'Script executed successfully with no output.'}
                                </pre>
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      <Terminal className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>No execution history yet. Run your script to see results.</p>
                    </div>
                  )}
                </div>
              </TabsContent>
              
              <TabsContent value="settings" className="mt-4">
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="script-name-settings">Script Name</Label>
                    <Input
                      id="script-name-settings"
                      value={activeScript.name}
                      onChange={(e) => setActiveScript(prev => ({ ...prev, name: e.target.value }))}
                    />
                  </div>
                  <div>
                    <Label htmlFor="script-description-settings">Description</Label>
                    <Textarea
                      id="script-description-settings"
                      value={activeScript.description}
                      onChange={(e) => setActiveScript(prev => ({ ...prev, description: e.target.value }))}
                      rows={3}
                    />
                  </div>
                  <div>
                    <Label htmlFor="script-language-settings">Language</Label>
                    <Select 
                      value={activeScript.language} 
                      onValueChange={(value: 'python' | 'javascript') => 
                        setActiveScript(prev => ({ ...prev, language: value }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="python">Python</SelectItem>
                        <SelectItem value="javascript">JavaScript</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}