"use client"

import { useState, useCallback, useEffect } from "react"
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
  Play, 
  Pause, 
  Save, 
  RefreshCw, 
  Settings,
  TrendingUp,
  BarChart3,
  Activity,
  Zap,
  Target,
  Award,
  Clock,
  CheckCircle,
  XCircle,
  Plus,
  Trash2,
  FileText,
  Database
} from "lucide-react"

interface OptimizationParameter {
  name: string
  min: number
  max: number
  step: number
  type: 'continuous' | 'discrete'
  current: number
}

interface OptimizationConfig {
  strategyId: string
  parameters: OptimizationParameter[]
  fitnessFunction: string
  populationSize: number
  generations: number
  mutationRate: number
  crossoverRate: number
  elitismRate: number
  targetMetric: 'profit' | 'sharpe' | 'winrate' | 'drawdown'
}

interface OptimizationResult {
  generation: number
  bestFitness: number
  averageFitness: number
  bestParameters: Record<string, number>
  timestamp: string
}

interface OptimizationRun {
  id: string
  name: string
  config: OptimizationConfig
  status: 'idle' | 'running' | 'completed' | 'stopped' | 'error'
  startTime?: string
  endTime?: string
  currentGeneration: number
  totalGenerations: number
  results: OptimizationResult[]
  bestResult?: OptimizationResult
}

const defaultParameters: OptimizationParameter[] = [
  { name: 'fast_ma_period', min: 5, max: 50, step: 1, type: 'discrete', current: 10 },
  { name: 'slow_ma_period', min: 10, max: 100, step: 1, type: 'discrete', current: 20 },
  { name: 'rsi_period', min: 5, max: 30, step: 1, type: 'discrete', current: 14 },
  { name: 'rsi_overbought', min: 60, max: 90, step: 1, type: 'discrete', current: 70 },
  { name: 'rsi_oversold', min: 10, max: 40, step: 1, type: 'discrete', current: 30 },
  { name: 'risk_per_trade', min: 0.01, max: 0.1, step: 0.01, type: 'continuous', current: 0.02 }
]

const sampleResults: OptimizationResult[] = [
  { generation: 1, bestFitness: 0.65, averageFitness: 0.42, bestParameters: { fast_ma_period: 12, slow_ma_period: 25, rsi_period: 14, rsi_overbought: 70, rsi_oversold: 30, risk_per_trade: 0.02 }, timestamp: '2024-01-15T10:00:00Z' },
  { generation: 10, bestFitness: 0.78, averageFitness: 0.55, bestParameters: { fast_ma_period: 8, slow_ma_period: 22, rsi_period: 12, rsi_overbought: 75, rsi_oversold: 25, risk_per_trade: 0.025 }, timestamp: '2024-01-15T10:05:00Z' },
  { generation: 25, bestFitness: 0.85, averageFitness: 0.68, bestParameters: { fast_ma_period: 9, slow_ma_period: 21, rsi_period: 13, rsi_overbought: 72, rsi_oversold: 28, risk_per_trade: 0.03 }, timestamp: '2024-01-15T10:10:00Z' },
  { generation: 50, bestFitness: 0.92, averageFitness: 0.75, bestParameters: { fast_ma_period: 7, slow_ma_period: 19, rsi_period: 11, rsi_overbought: 68, rsi_oversold: 32, risk_per_trade: 0.035 }, timestamp: '2024-01-15T10:15:00Z' }
]

export function ParameterOptimizer() {
  const [optimizations, setOptimizations] = useState<OptimizationRun[]>([
    {
      id: 'opt-1',
      name: 'MA Cross + RSI Optimization',
      config: {
        strategyId: 'strategy-1',
        parameters: defaultParameters,
        fitnessFunction: 'profit_factor',
        populationSize: 50,
        generations: 100,
        mutationRate: 0.1,
        crossoverRate: 0.8,
        elitismRate: 0.1,
        targetMetric: 'profit'
      },
      status: 'completed',
      startTime: '2024-01-15T10:00:00Z',
      endTime: '2024-01-15T10:20:00Z',
      currentGeneration: 100,
      totalGenerations: 100,
      results: sampleResults,
      bestResult: sampleResults[sampleResults.length - 1]
    }
  ])
  
  const [activeOptimization, setActiveOptimization] = useState<OptimizationRun>(optimizations[0])
  const [isConfigDialogOpen, setIsConfigDialogOpen] = useState(false)
  const [isRunning, setIsRunning] = useState(false)
  const [progress, setProgress] = useState(0)
  const [newOptimizationName, setNewOptimizationName] = useState('')

  // Simulate optimization progress
  useEffect(() => {
    let interval: NodeJS.Timeout
    
    if (isRunning && activeOptimization.status === 'running') {
      interval = setInterval(() => {
        setProgress(prev => {
          if (prev >= 100) {
            setIsRunning(false)
            return 100
          }
          return prev + 1
        })
      }, 200)
    }
    
    return () => clearInterval(interval)
  }, [isRunning, activeOptimization.status])

  const startOptimization = async () => {
    setIsRunning(true)
    setProgress(0)
    
    try {
      const response = await fetch('/api/optimization/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(activeOptimization.config)
      })

      if (response.ok) {
        // Update optimization status
        setOptimizations(prev => prev.map(opt => 
          opt.id === activeOptimization.id 
            ? { 
                ...opt, 
                status: 'running',
                startTime: new Date().toISOString(),
                currentGeneration: 0
              }
            : opt
        ))
      }
    } catch (error) {
      console.error('Failed to start optimization:', error)
    }
  }

  const stopOptimization = async () => {
    setIsRunning(false)
    
    try {
      const response = await fetch('/api/optimization/stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ optimizationId: activeOptimization.id })
      })

      if (response.ok) {
        setOptimizations(prev => prev.map(opt => 
          opt.id === activeOptimization.id 
            ? { 
                ...opt, 
                status: 'stopped',
                endTime: new Date().toISOString()
              }
            : opt
        ))
      }
    } catch (error) {
      console.error('Failed to stop optimization:', error)
    }
  }

  const createNewOptimization = () => {
    const newOptimization: OptimizationRun = {
      id: `opt-${Date.now()}`,
      name: newOptimizationName,
      config: {
        strategyId: 'strategy-1',
        parameters: defaultParameters,
        fitnessFunction: 'profit_factor',
        populationSize: 50,
        generations: 100,
        mutationRate: 0.1,
        crossoverRate: 0.8,
        elitismRate: 0.1,
        targetMetric: 'profit'
      },
      status: 'idle',
      currentGeneration: 0,
      totalGenerations: 100,
      results: []
    }

    setOptimizations(prev => [...prev, newOptimization])
    setActiveOptimization(newOptimization)
    setIsConfigDialogOpen(false)
    setNewOptimizationName('')
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running': return 'bg-yellow-100 text-yellow-800'
      case 'completed': return 'bg-green-100 text-green-800'
      case 'stopped': return 'bg-orange-100 text-orange-800'
      case 'error': return 'bg-red-100 text-red-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'running': return <Activity className="h-3 w-3" />
      case 'completed': return <CheckCircle className="h-3 w-3" />
      case 'stopped': return <Pause className="h-3 w-3" />
      case 'error': return <XCircle className="h-3 w-3" />
      default: return <Clock className="h-3 w-3" />
    }
  }

  const formatNumber = (num: number) => {
    return num.toFixed(4)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Parameter Optimization</h2>
          <p className="text-gray-600">Optimize trading strategy parameters using genetic algorithms</p>
        </div>
        <div className="flex gap-2">
          <Dialog open={isConfigDialogOpen} onOpenChange={setIsConfigDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                New Optimization
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Create New Optimization</DialogTitle>
                <DialogDescription>
                  Configure genetic algorithm parameters for strategy optimization
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="opt-name">Optimization Name</Label>
                  <Input
                    id="opt-name"
                    value={newOptimizationName}
                    onChange={(e) => setNewOptimizationName(e.target.value)}
                    placeholder="Enter optimization name"
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="population-size">Population Size</Label>
                    <Input id="population-size" type="number" defaultValue={50} />
                  </div>
                  <div>
                    <Label htmlFor="generations">Generations</Label>
                    <Input id="generations" type="number" defaultValue={100} />
                  </div>
                </div>
                
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="mutation-rate">Mutation Rate</Label>
                    <Input id="mutation-rate" type="number" step="0.01" defaultValue={0.1} />
                  </div>
                  <div>
                    <Label htmlFor="crossover-rate">Crossover Rate</Label>
                    <Input id="crossover-rate" type="number" step="0.01" defaultValue={0.8} />
                  </div>
                  <div>
                    <Label htmlFor="elitism-rate">Elitism Rate</Label>
                    <Input id="elitism-rate" type="number" step="0.01" defaultValue={0.1} />
                  </div>
                </div>
                
                <div>
                  <Label htmlFor="target-metric">Target Metric</Label>
                  <Select defaultValue="profit">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="profit">Maximize Profit</SelectItem>
                      <SelectItem value="sharpe">Maximize Sharpe Ratio</SelectItem>
                      <SelectItem value="winrate">Maximize Win Rate</SelectItem>
                      <SelectItem value="drawdown">Minimize Drawdown</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setIsConfigDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={createNewOptimization} disabled={!newOptimizationName}>
                    Create Optimization
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Optimization List */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-lg">Optimizations</CardTitle>
            <CardDescription>Genetic algorithm runs</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {optimizations.map((optimization) => (
                <div
                  key={optimization.id}
                  className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                    activeOptimization.id === optimization.id 
                      ? 'border-blue-500 bg-blue-50' 
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setActiveOptimization(optimization)}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <h3 className="font-medium text-sm">{optimization.name}</h3>
                      <p className="text-xs text-gray-600">
                        {optimization.currentGeneration}/{optimization.totalGenerations} generations
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={`text-xs ${getStatusColor(optimization.status)}`}>
                      <div className="flex items-center gap-1">
                        {getStatusIcon(optimization.status)}
                        {optimization.status}
                      </div>
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Optimization Details */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg">{activeOptimization.name}</CardTitle>
                <CardDescription>
                  Genetic Algorithm Optimization - {activeOptimization.config.targetMetric} maximization
                </CardDescription>
              </div>
              <div className="flex gap-2">
                {activeOptimization.status === 'running' ? (
                  <Button variant="destructive" onClick={stopOptimization}>
                    <Pause className="h-4 w-4 mr-2" />
                    Stop
                  </Button>
                ) : (
                  <Button onClick={startOptimization} disabled={isRunning}>
                    <Play className="h-4 w-4 mr-2" />
                    {activeOptimization.status === 'completed' ? 'Restart' : 'Start'}
                  </Button>
                )}
                <Button variant="outline">
                  <Settings className="h-4 w-4 mr-2" />
                  Configure
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="overview" className="w-full">
              <TabsList>
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="parameters">Parameters</TabsTrigger>
                <TabsTrigger value="results">Results</TabsTrigger>
                <TabsTrigger value="convergence">Convergence</TabsTrigger>
              </TabsList>
              
              <TabsContent value="overview" className="mt-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Status</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center gap-2">
                        {getStatusIcon(activeOptimization.status)}
                        <span className="font-medium">{activeOptimization.status}</span>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Progress</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        <Progress value={progress} className="h-2" />
                        <p className="text-xs text-gray-600">
                          {activeOptimization.currentGeneration}/{activeOptimization.totalGenerations} generations
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Best Fitness</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-lg font-bold">
                        {activeOptimization.bestResult 
                          ? formatNumber(activeOptimization.bestResult.bestFitness)
                          : 'N/A'
                        }
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Population</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-lg font-bold">
                        {activeOptimization.config.populationSize}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Genetic Algorithm Configuration</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-sm">Population Size:</span>
                        <span className="font-medium">{activeOptimization.config.populationSize}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Generations:</span>
                        <span className="font-medium">{activeOptimization.config.generations}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Mutation Rate:</span>
                        <span className="font-medium">{activeOptimization.config.mutationRate}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Crossover Rate:</span>
                        <span className="font-medium">{activeOptimization.config.crossoverRate}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Elitism Rate:</span>
                        <span className="font-medium">{activeOptimization.config.elitismRate}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Target Metric:</span>
                        <span className="font-medium">{activeOptimization.config.targetMetric}</span>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Optimization Parameters</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {activeOptimization.config.parameters.map((param, index) => (
                          <div key={index} className="flex justify-between text-sm">
                            <span>{param.name}:</span>
                            <span className="font-medium">
                              {param.min} - {param.max} (step: {param.step})
                            </span>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>
              
              <TabsContent value="parameters" className="mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Optimization Parameters</CardTitle>
                    <CardDescription>Parameters being optimized by the genetic algorithm</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {activeOptimization.config.parameters.map((param, index) => (
                        <div key={index} className="border rounded-lg p-4">
                          <div className="flex items-center justify-between mb-3">
                            <h3 className="font-medium">{param.name}</h3>
                            <Badge variant="outline">{param.type}</Badge>
                          </div>
                          <div className="grid grid-cols-3 gap-4 text-sm">
                            <div>
                              <Label>Minimum</Label>
                              <div className="font-medium">{param.min}</div>
                            </div>
                            <div>
                              <Label>Maximum</Label>
                              <div className="font-medium">{param.max}</div>
                            </div>
                            <div>
                              <Label>Step</Label>
                              <div className="font-medium">{param.step}</div>
                            </div>
                          </div>
                          {activeOptimization.bestResult?.bestParameters[param.name] && (
                            <div className="mt-3 p-2 bg-green-50 rounded">
                              <div className="text-sm font-medium text-green-800">
                                Best Value: {activeOptimization.bestResult.bestParameters[param.name]}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
              
              <TabsContent value="results" className="mt-4">
                <div className="space-y-4">
                  {activeOptimization.results.length > 0 ? (
                    <div className="space-y-3">
                      {activeOptimization.results.map((result, index) => (
                        <Card key={index}>
                          <CardHeader className="pb-2">
                            <div className="flex items-center justify-between">
                              <CardTitle className="text-sm">Generation {result.generation}</CardTitle>
                              <div className="flex items-center gap-2 text-xs text-gray-500">
                                <Clock className="h-3 w-3" />
                                {new Date(result.timestamp).toLocaleTimeString()}
                              </div>
                            </div>
                          </CardHeader>
                          <CardContent>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                              <div>
                                <div className="text-gray-600">Best Fitness</div>
                                <div className="font-medium">{formatNumber(result.bestFitness)}</div>
                              </div>
                              <div>
                                <div className="text-gray-600">Average Fitness</div>
                                <div className="font-medium">{formatNumber(result.averageFitness)}</div>
                              </div>
                              <div className="col-span-2">
                                <div className="text-gray-600">Best Parameters</div>
                                <div className="font-medium text-xs">
                                  {Object.entries(result.bestParameters)
                                    .map(([key, value]) => `${key}: ${value}`)
                                    .join(', ')}
                                </div>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      <BarChart3 className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>No optimization results yet. Start the optimization to see results.</p>
                    </div>
                  )}
                </div>
              </TabsContent>
              
              <TabsContent value="convergence" className="mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Convergence Analysis</CardTitle>
                    <CardDescription>Track the optimization progress over generations</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {activeOptimization.results.length > 0 ? (
                      <div className="space-y-4">
                        <div className="h-64 bg-gray-50 rounded-lg flex items-center justify-center">
                          <div className="text-center text-gray-500">
                            <TrendingUp className="h-12 w-12 mx-auto mb-4 opacity-50" />
                            <p>Convergence Chart</p>
                            <p className="text-sm">Best fitness: {formatNumber(activeOptimization.bestResult?.bestFitness || 0)}</p>
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <Label>Convergence Rate</Label>
                            <div className="text-lg font-bold">
                              {activeOptimization.results.length > 1 
                                ? formatNumber(
                                    (activeOptimization.bestResult!.bestFitness - activeOptimization.results[0].bestFitness) / 
                                    activeOptimization.results.length
                                  )
                                : 'N/A'
                              }
                            </div>
                          </div>
                          <div>
                            <Label>Improvement</Label>
                            <div className="text-lg font-bold">
                              {activeOptimization.results.length > 1 
                                ? `${formatNumber(
                                    ((activeOptimization.bestResult!.bestFitness - activeOptimization.results[0].bestFitness) / 
                                     activeOptimization.results[0].bestFitness) * 100
                                  )}%`
                                : 'N/A'
                              }
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-8 text-gray-500">
                        <Activity className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p>No convergence data available yet.</p>
                      </div>
                    )}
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