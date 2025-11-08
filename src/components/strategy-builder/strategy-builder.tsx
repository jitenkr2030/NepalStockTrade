"use client"

import { useState, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { 
  Plus, 
  Trash2, 
  Save, 
  Play, 
  Pause, 
  Settings, 
  Code,
  ArrowRight,
  ArrowDown,
  GripVertical,
  BarChart3,
  TrendingUp,
  TrendingDown,
  Calculator,
  Clock
} from "lucide-react"
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

interface StrategyBlock {
  id: string
  type: 'indicator' | 'condition' | 'action' | 'logic'
  title: string
  description: string
  category: string
  parameters: Record<string, any>
  config?: any
}

interface StrategyFlow {
  id: string
  blocks: StrategyBlock[]
  connections: Array<{ from: string; to: string }>
  name: string
  description: string
}

const availableBlocks: StrategyBlock[] = [
  {
    id: 'ma-cross',
    type: 'indicator',
    title: 'Moving Average Cross',
    description: 'Detects when two moving averages cross',
    category: 'Trend',
    parameters: { fastPeriod: 10, slowPeriod: 20 }
  },
  {
    id: 'rsi',
    type: 'indicator',
    title: 'RSI Indicator',
    description: 'Relative Strength Index for overbought/oversold',
    category: 'Momentum',
    parameters: { period: 14, overbought: 70, oversold: 30 }
  },
  {
    id: 'macd',
    type: 'indicator',
    title: 'MACD',
    description: 'Moving Average Convergence Divergence',
    category: 'Momentum',
    parameters: { fast: 12, slow: 26, signal: 9 }
  },
  {
    id: 'price-above',
    type: 'condition',
    title: 'Price Above Level',
    description: 'Check if price is above specified level',
    category: 'Price',
    parameters: { level: 0 }
  },
  {
    id: 'volume-spike',
    type: 'condition',
    title: 'Volume Spike',
    description: 'Detect unusual volume increase',
    category: 'Volume',
    parameters: { multiplier: 2, period: 20 }
  },
  {
    id: 'buy-order',
    type: 'action',
    title: 'Buy Order',
    description: 'Place a buy order',
    category: 'Trading',
    parameters: { quantity: 100, orderType: 'market' }
  },
  {
    id: 'sell-order',
    type: 'action',
    title: 'Sell Order',
    description: 'Place a sell order',
    category: 'Trading',
    parameters: { quantity: 100, orderType: 'market' }
  },
  {
    id: 'stop-loss',
    type: 'action',
    title: 'Stop Loss',
    description: 'Set stop loss level',
    category: 'Risk Management',
    parameters: { percentage: 2 }
  },
  {
    id: 'take-profit',
    type: 'action',
    title: 'Take Profit',
    description: 'Set take profit level',
    category: 'Risk Management',
    parameters: { percentage: 3 }
  },
  {
    id: 'and-logic',
    type: 'logic',
    title: 'AND Logic',
    description: 'All conditions must be true',
    category: 'Logic',
    parameters: {}
  },
  {
    id: 'or-logic',
    type: 'logic',
    title: 'OR Logic',
    description: 'Any condition must be true',
    category: 'Logic',
    parameters: {}
  }
]

function SortableBlock({ block, onRemove, onConfigure, onUpdateConfig }: { 
  block: StrategyBlock; 
  onRemove: (id: string) => void; 
  onConfigure: (id: string) => void;
  onUpdateConfig: (id: string, config: any) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: block.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  const getBlockIcon = (type: string) => {
    switch (type) {
      case 'indicator': return <BarChart3 className="h-4 w-4" />
      case 'condition': return <TrendingUp className="h-4 w-4" />
      case 'action': return <Play className="h-4 w-4" />
      case 'logic': return <Calculator className="h-4 w-4" />
      default: return <Code className="h-4 w-4" />
    }
  }

  const getBlockColor = (type: string) => {
    switch (type) {
      case 'indicator': return 'bg-blue-100 text-blue-800 border-blue-300'
      case 'condition': return 'bg-green-100 text-green-800 border-green-300'
      case 'action': return 'bg-red-100 text-red-800 border-red-300'
      case 'logic': return 'bg-purple-100 text-purple-800 border-purple-300'
      default: return 'bg-gray-100 text-gray-800 border-gray-300'
    }
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`p-4 border rounded-lg ${getBlockColor(block.type)}`}
    >
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3 flex-1">
          <div 
            {...attributes} 
            {...listeners} 
            className="cursor-move pt-1"
          >
            <GripVertical className="h-4 w-4" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              {getBlockIcon(block.type)}
              <h3 className="font-medium">{block.title}</h3>
              <Badge variant="secondary" className="text-xs">
                {block.category}
              </Badge>
            </div>
            <p className="text-sm opacity-75 mb-3">{block.description}</p>
            
            {/* Block Parameters */}
            <div className="space-y-2">
              {Object.entries(block.parameters).map(([key, value]) => (
                <div key={key} className="flex items-center gap-2">
                  <Label className="text-xs capitalize">{key}:</Label>
                  <Input 
                    type="number" 
                    value={value}
                    onChange={(e) => {
                      const newParams = { ...block.parameters, [key]: parseFloat(e.target.value) }
                      onUpdateConfig(block.id, { parameters: newParams })
                    }}
                    className="h-6 text-xs w-20"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="flex gap-1">
          <Button 
            size="sm" 
            variant="ghost"
            onClick={() => onConfigure(block.id)}
          >
            <Settings className="h-3 w-3" />
          </Button>
          <Button 
            size="sm" 
            variant="ghost"
            onClick={() => onRemove(block.id)}
          >
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      </div>
    </div>
  )
}

function DraggableBlock({ block }: { block: StrategyBlock }) {
  const getBlockIcon = (type: string) => {
    switch (type) {
      case 'indicator': return <BarChart3 className="h-4 w-4" />
      case 'condition': return <TrendingUp className="h-4 w-4" />
      case 'action': return <Play className="h-4 w-4" />
      case 'logic': return <Calculator className="h-4 w-4" />
      default: return <Code className="h-4 w-4" />
    }
  }

  const getBlockColor = (type: string) => {
    switch (type) {
      case 'indicator': return 'bg-blue-100 text-blue-800 border-blue-300'
      case 'condition': return 'bg-green-100 text-green-800 border-green-300'
      case 'action': return 'bg-red-100 text-red-800 border-red-300'
      case 'logic': return 'bg-purple-100 text-purple-800 border-purple-300'
      default: return 'bg-gray-100 text-gray-800 border-gray-300'
    }
  }

  return (
    <div className={`p-3 border rounded-lg cursor-move hover:shadow-md transition-shadow ${getBlockColor(block.type)}`}>
      <div className="flex items-center gap-2">
        {getBlockIcon(block.type)}
        <div className="flex-1">
          <div className="font-medium text-sm">{block.title}</div>
          <div className="text-xs opacity-75">{block.description}</div>
        </div>
        <Badge variant="secondary" className="text-xs">
          {block.category}
        </Badge>
      </div>
    </div>
  )
}

export function StrategyBuilder() {
  const [strategy, setStrategy] = useState<StrategyFlow>({
    id: 'strategy-1',
    blocks: [],
    connections: [],
    name: 'New Strategy',
    description: ''
  })
  const [activeId, setActiveId] = useState<string | null>(null)
  const [isConfigOpen, setIsConfigOpen] = useState(false)
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false)

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(event.active.id as string)
  }, [])

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event

    if (over && active.id !== over.id) {
      // Check if dragging from blocks list to canvas
      const isFromBlocksList = availableBlocks.some(block => block.id === active.id)
      const isOverCanvas = over.id === 'strategy-canvas'

      if (isFromBlocksList && isOverCanvas) {
        // Add new block to strategy
        const blockToAdd = availableBlocks.find(block => block.id === active.id)
        if (blockToAdd) {
          const newBlock = {
            ...blockToAdd,
            id: `${blockToAdd.id}-${Date.now()}`
          }
          setStrategy(prev => ({
            ...prev,
            blocks: [...prev.blocks, newBlock]
          }))
        }
      } else if (!isFromBlocksList && !isOverCanvas) {
        // Reorder blocks in strategy
        const oldIndex = strategy.blocks.findIndex(block => block.id === active.id)
        const newIndex = strategy.blocks.findIndex(block => block.id === over.id)
        
        if (oldIndex !== -1 && newIndex !== -1) {
          setStrategy(prev => ({
            ...prev,
            blocks: arrayMove(prev.blocks, oldIndex, newIndex)
          }))
        }
      }
    }

    setActiveId(null)
  }, [strategy.blocks])

  const removeBlock = useCallback((blockId: string) => {
    setStrategy(prev => ({
      ...prev,
      blocks: prev.blocks.filter(block => block.id !== blockId),
      connections: prev.connections.filter(conn => conn.from !== blockId && conn.to !== blockId)
    }))
  }, [])

  const updateBlockConfig = useCallback((blockId: string, config: any) => {
    setStrategy(prev => ({
      ...prev,
      blocks: prev.blocks.map(block => 
        block.id === blockId ? { ...block, config } : block
      )
    }))
  }, [])

  const saveStrategy = async () => {
    try {
      const response = await fetch('/api/strategies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(strategy)
      })
      if (response.ok) {
        setIsSaveDialogOpen(false)
      }
    } catch (error) {
      console.error('Failed to save strategy:', error)
    }
  }

  const activeBlock = activeId 
    ? [...strategy.blocks, ...availableBlocks].find(block => block.id === activeId)
    : null

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Strategy Builder</h2>
          <p className="text-gray-600">Build trading strategies with drag-and-drop interface</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setIsSaveDialogOpen(true)}>
            <Save className="h-4 w-4 mr-2" />
            Save Strategy
          </Button>
          <Button>
            <Play className="h-4 w-4 mr-2" />
            Backtest
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Blocks Library */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-lg">Strategy Blocks</CardTitle>
            <CardDescription>Drag blocks to build your strategy</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="all" className="w-full">
              <TabsList className="grid w-full grid-cols-5">
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="indicator">Indicators</TabsTrigger>
                <TabsTrigger value="condition">Conditions</TabsTrigger>
                <TabsTrigger value="action">Actions</TabsTrigger>
                <TabsTrigger value="logic">Logic</TabsTrigger>
              </TabsList>
              
              <TabsContent value="all" className="mt-4">
                <div className="space-y-2">
                  {availableBlocks.map((block) => (
                    <div key={block.id}>
                      <DraggableBlock block={block} />
                    </div>
                  ))}
                </div>
              </TabsContent>
              
              {['indicator', 'condition', 'action', 'logic'].map(category => (
                <TabsContent key={category} value={category} className="mt-4">
                  <div className="space-y-2">
                    {availableBlocks
                      .filter(block => block.type === category)
                      .map((block) => (
                        <div key={block.id}>
                          <DraggableBlock block={block} />
                        </div>
                      ))}
                  </div>
                </TabsContent>
              ))}
            </Tabs>
          </CardContent>
        </Card>

        {/* Strategy Canvas */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-lg">Strategy Canvas</CardTitle>
            <CardDescription>Drag blocks here to build your strategy</CardDescription>
          </CardHeader>
          <CardContent>
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
            >
              <div 
                id="strategy-canvas"
                className="min-h-[400px] border-2 border-dashed border-gray-300 rounded-lg p-4 space-y-3"
              >
                {strategy.blocks.length === 0 ? (
                  <div className="flex items-center justify-center h-64 text-gray-500">
                    <div className="text-center">
                      <ArrowDown className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>Drag blocks from the library to start building your strategy</p>
                    </div>
                  </div>
                ) : (
                  <SortableContext 
                    items={strategy.blocks.map(block => block.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    {strategy.blocks.map((block) => (
                      <SortableBlock
                        key={block.id}
                        block={block}
                        onRemove={removeBlock}
                        onConfigure={() => setIsConfigOpen(true)}
                        onUpdateConfig={updateBlockConfig}
                      />
                    ))}
                  </SortableContext>
                )}
              </div>
              
              <DragOverlay>
                {activeBlock ? <DraggableBlock block={activeBlock} /> : null}
              </DragOverlay>
            </DndContext>
          </CardContent>
        </Card>
      </div>

      {/* Save Strategy Dialog */}
      <Dialog open={isSaveDialogOpen} onOpenChange={setIsSaveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save Strategy</DialogTitle>
            <DialogDescription>
              Save your strategy for future use and backtesting
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="strategy-name">Strategy Name</Label>
              <Input
                id="strategy-name"
                value={strategy.name}
                onChange={(e) => setStrategy(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Enter strategy name"
              />
            </div>
            <div>
              <Label htmlFor="strategy-description">Description</Label>
              <Textarea
                id="strategy-description"
                value={strategy.description}
                onChange={(e) => setStrategy(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Describe your strategy"
                rows={3}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsSaveDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={saveStrategy}>
                Save Strategy
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}