import { NextRequest, NextResponse } from 'next/server'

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

interface Individual {
  parameters: Record<string, number>
  fitness: number
}

// Mock genetic algorithm implementation
class GeneticAlgorithm {
  private config: OptimizationConfig
  private population: Individual[] = []
  private generation: number = 0

  constructor(config: OptimizationConfig) {
    this.config = config
    this.initializePopulation()
  }

  private initializePopulation() {
    this.population = []
    for (let i = 0; i < this.config.populationSize; i++) {
      const individual: Individual = {
        parameters: {},
        fitness: 0
      }

      // Generate random parameters for each individual
      this.config.parameters.forEach(param => {
        if (param.type === 'discrete') {
          const steps = Math.floor((param.max - param.min) / param.step) + 1
          const randomStep = Math.floor(Math.random() * steps)
          individual.parameters[param.name] = param.min + (randomStep * param.step)
        } else {
          individual.parameters[param.name] = param.min + (Math.random() * (param.max - param.min))
        }
      })

      this.population.push(individual)
    }
  }

  private evaluateFitness(individual: Individual): number {
    // Mock fitness evaluation based on target metric
    // In production, this would run actual backtesting
    
    let fitness = 0
    
    // Simulate different fitness functions based on target metric
    switch (this.config.targetMetric) {
      case 'profit':
        // Higher profit is better
        const profitScore = this.calculateProfitScore(individual.parameters)
        fitness = profitScore
        break
      
      case 'sharpe':
        // Higher Sharpe ratio is better
        const sharpeScore = this.calculateSharpeScore(individual.parameters)
        fitness = sharpeScore
        break
      
      case 'winrate':
        // Higher win rate is better
        const winRateScore = this.calculateWinRateScore(individual.parameters)
        fitness = winRateScore
        break
      
      case 'drawdown':
        // Lower drawdown is better (invert for maximization)
        const drawdownScore = this.calculateDrawdownScore(individual.parameters)
        fitness = 1 - drawdownScore // Invert since we want to minimize drawdown
        break
    }

    // Add some noise to make it more realistic
    fitness += (Math.random() - 0.5) * 0.1
    fitness = Math.max(0, Math.min(1, fitness)) // Clamp between 0 and 1

    return fitness
  }

  private calculateProfitScore(params: Record<string, number>): number {
    // Mock profit calculation based on parameter combinations
    let score = 0.5 // Base score
    
    // Favor certain parameter combinations
    if (params.fast_ma_period && params.slow_ma_period) {
      const maDiff = params.slow_ma_period - params.fast_ma_period
      if (maDiff > 5 && maDiff < 30) {
        score += 0.2
      }
    }
    
    if (params.rsi_period) {
      if (params.rsi_period >= 10 && params.rsi_period <= 20) {
        score += 0.15
      }
    }
    
    if (params.risk_per_trade) {
      if (params.risk_per_trade >= 0.01 && params.risk_per_trade <= 0.05) {
        score += 0.15
      }
    }
    
    return score
  }

  private calculateSharpeScore(params: Record<string, number>): number {
    // Mock Sharpe ratio calculation
    let score = 0.4 // Base score
    
    // Sharpe ratio favors balanced risk-return
    if (params.risk_per_trade) {
      if (params.risk_per_trade >= 0.02 && params.risk_per_trade <= 0.04) {
        score += 0.3
      }
    }
    
    if (params.fast_ma_period && params.slow_ma_period) {
      const ratio = params.slow_ma_period / params.fast_ma_period
      if (ratio >= 1.5 && ratio <= 3) {
        score += 0.2
      }
    }
    
    return score
  }

  private calculateWinRateScore(params: Record<string, number>): number {
    // Mock win rate calculation
    let score = 0.3 // Base score
    
    // Win rate favors conservative parameters
    if (params.rsi_overbought && params.rsi_oversold) {
      const rsiRange = params.rsi_overbought - params.rsi_oversold
      if (rsiRange >= 30 && rsiRange <= 50) {
        score += 0.3
      }
    }
    
    if (params.risk_per_trade) {
      if (params.risk_per_trade <= 0.03) {
        score += 0.2
      }
    }
    
    return score
  }

  private calculateDrawdownScore(params: Record<string, number>): number {
    // Mock drawdown calculation (lower is better)
    let score = 0.6 // Base score (higher means more drawdown)
    
    // Drawdown increases with higher risk
    if (params.risk_per_trade) {
      if (params.risk_per_trade > 0.05) {
        score += 0.3
      }
    }
    
    if (params.fast_ma_period) {
      if (params.fast_ma_period < 8) {
        score += 0.1 // More sensitive to noise, higher drawdown
      }
    }
    
    return Math.min(1, score)
  }

  private selection(): Individual[] {
    // Tournament selection
    const selected: Individual[] = []
    const tournamentSize = 3

    for (let i = 0; i < this.config.populationSize; i++) {
      let best: Individual | null = null
      
      for (let j = 0; j < tournamentSize; j++) {
        const candidate = this.population[Math.floor(Math.random() * this.population.length)]
        if (!best || candidate.fitness > best.fitness) {
          best = candidate
        }
      }
      
      selected.push({ ...best! })
    }

    return selected
  }

  private crossover(parent1: Individual, parent2: Individual): [Individual, Individual] {
    const child1: Individual = { parameters: {}, fitness: 0 }
    const child2: Individual = { parameters: {}, fitness: 0 }

    // Uniform crossover
    this.config.parameters.forEach(param => {
      if (Math.random() < this.config.crossoverRate) {
        // Swap parameters
        child1.parameters[param.name] = parent2.parameters[param.name]
        child2.parameters[param.name] = parent1.parameters[param.name]
      } else {
        // Keep original parameters
        child1.parameters[param.name] = parent1.parameters[param.name]
        child2.parameters[param.name] = parent2.parameters[param.name]
      }
    })

    return [child1, child2]
  }

  private mutate(individual: Individual): Individual {
    const mutated: Individual = { parameters: {}, fitness: 0 }

    this.config.parameters.forEach(param => {
      if (Math.random() < this.config.mutationRate) {
        // Apply mutation
        if (param.type === 'discrete') {
          const steps = Math.floor((param.max - param.min) / param.step) + 1
          const currentStep = Math.floor((individual.parameters[param.name] - param.min) / param.step)
          const mutationRange = Math.floor(steps * 0.1) // Mutate within 10% of range
          const newStep = currentStep + Math.floor((Math.random() - 0.5) * 2 * mutationRange)
          const clampedStep = Math.max(0, Math.min(steps - 1, newStep))
          mutated.parameters[param.name] = param.min + (clampedStep * param.step)
        } else {
          const mutationRange = (param.max - param.min) * 0.1
          const mutation = (Math.random() - 0.5) * 2 * mutationRange
          mutated.parameters[param.name] = Math.max(param.min, Math.min(param.max, individual.parameters[param.name] + mutation))
        }
      } else {
        // Keep original value
        mutated.parameters[param.name] = individual.parameters[param.name]
      }
    })

    return mutated
  }

  private evolve(): void {
    // Evaluate fitness for current population
    this.population.forEach(individual => {
      individual.fitness = this.evaluateFitness(individual)
    })

    // Sort by fitness (descending)
    this.population.sort((a, b) => b.fitness - a.fitness)

    // Selection
    const selected = this.selection()

    // Create new population
    const newPopulation: Individual[] = []

    // Elitism - keep best individuals
    const eliteCount = Math.floor(this.config.populationSize * this.config.elitismRate)
    for (let i = 0; i < eliteCount; i++) {
      newPopulation.push({ ...this.population[i] })
    }

    // Crossover and mutation
    while (newPopulation.length < this.config.populationSize) {
      const parent1 = selected[Math.floor(Math.random() * selected.length)]
      const parent2 = selected[Math.floor(Math.random() * selected.length)]
      
      const [child1, child2] = this.crossover(parent1, parent2)
      
      newPopulation.push(this.mutate(child1))
      if (newPopulation.length < this.config.populationSize) {
        newPopulation.push(this.mutate(child2))
      }
    }

    this.population = newPopulation
    this.generation++
  }

  public getGeneration(): number {
    return this.generation
  }

  public getBestIndividual(): Individual | null {
    if (this.population.length === 0) return null
    
    // Evaluate fitness if not already done
    if (this.population[0].fitness === 0) {
      this.population.forEach(individual => {
        individual.fitness = this.evaluateFitness(individual)
      })
      this.population.sort((a, b) => b.fitness - a.fitness)
    }

    return this.population[0]
  }

  public getAverageFitness(): number {
    if (this.population.length === 0) return 0
    
    const totalFitness = this.population.reduce((sum, individual) => sum + individual.fitness, 0)
    return totalFitness / this.population.length
  }

  public runGeneration(): void {
    this.evolve()
  }
}

// Store running optimizations
const runningOptimizations: Map<string, GeneticAlgorithm> = new Map()

export async function POST(request: NextRequest) {
  try {
    const config: OptimizationConfig = await request.json()
    
    // Validate configuration
    if (!config.strategyId || !config.parameters || config.parameters.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Invalid optimization configuration' },
        { status: 400 }
      )
    }

    // Create genetic algorithm instance
    const ga = new GeneticAlgorithm(config)
    
    // Store the running optimization
    const optimizationId = `opt-${Date.now()}`
    runningOptimizations.set(optimizationId, ga)

    // Start optimization in background (in production, use a proper job queue)
    setTimeout(async () => {
      try {
        for (let gen = 0; gen < config.generations; gen++) {
          ga.runGeneration()
          
          // Simulate some processing time
          await new Promise(resolve => setTimeout(resolve, 100))
          
          // Here you would save results to database, send updates via WebSocket, etc.
        }
        
        console.log(`Optimization ${optimizationId} completed`)
      } catch (error) {
        console.error(`Optimization ${optimizationId} failed:`, error)
      } finally {
        runningOptimizations.delete(optimizationId)
      }
    }, 0)

    return NextResponse.json({
      success: true,
      optimizationId,
      message: 'Optimization started successfully',
      config
    })
  } catch (error) {
    console.error('Error starting optimization:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to start optimization' },
      { status: 500 }
    )
  }
}