import { NextRequest, NextResponse } from 'next/server'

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

// In-memory storage for scripts (in production, use a database)
let scripts: Script[] = []

export async function GET(request: NextRequest) {
  try {
    return NextResponse.json({
      success: true,
      data: scripts
    })
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to fetch scripts' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const script: Script = await request.json()
    
    // Validate script
    if (!script.name || !script.code || !script.language) {
      return NextResponse.json(
        { success: false, error: 'Invalid script data' },
        { status: 400 }
      )
    }

    // Add timestamps if not provided
    const now = new Date().toISOString()
    if (!script.createdAt) {
      script.createdAt = now
    }
    script.updatedAt = now

    // Generate ID if not provided
    if (!script.id) {
      script.id = `script-${Date.now()}`
    }

    // Check if script exists (update) or create new
    const existingIndex = scripts.findIndex(s => s.id === script.id)
    if (existingIndex !== -1) {
      scripts[existingIndex] = script
    } else {
      scripts.push(script)
    }

    return NextResponse.json({
      success: true,
      data: script
    })
  } catch (error) {
    console.error('Error saving script:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to save script' },
      { status: 500 }
    )
  }
}