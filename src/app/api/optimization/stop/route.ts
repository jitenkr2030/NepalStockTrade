import { NextRequest, NextResponse } from 'next/server'

interface StopOptimizationRequest {
  optimizationId: string
}

// This would be imported from the start route in a real implementation
// For now, we'll maintain a separate store for demonstration
const runningOptimizations: Set<string> = new Set()

export async function POST(request: NextRequest) {
  try {
    const { optimizationId }: StopOptimizationRequest = await request.json()
    
    if (!optimizationId) {
      return NextResponse.json(
        { success: false, error: 'Optimization ID is required' },
        { status: 400 }
      )
    }

    // Check if optimization is running
    if (!runningOptimizations.has(optimizationId)) {
      return NextResponse.json(
        { success: false, error: 'Optimization not found or not running' },
        { status: 404 }
      )
    }

    // Stop the optimization (in production, this would signal the background job to stop)
    runningOptimizations.delete(optimizationId)

    return NextResponse.json({
      success: true,
      message: 'Optimization stopped successfully',
      optimizationId
    })
  } catch (error) {
    console.error('Error stopping optimization:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to stop optimization' },
      { status: 500 }
    )
  }
}

// Helper function to register a running optimization (would be called from start route)
export function registerOptimization(optimizationId: string) {
  runningOptimizations.add(optimizationId)
}

// Helper function to check if optimization is running
export function isOptimizationRunning(optimizationId: string): boolean {
  return runningOptimizations.has(optimizationId)
}