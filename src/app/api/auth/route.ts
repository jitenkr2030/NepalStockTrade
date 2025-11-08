import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

// Login validation schema
const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters')
})

// Register validation schema
const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  name: z.string().min(2, 'Name must be at least 2 characters'),
  role: z.enum(['TRADER', 'VIEWER']).optional().default('TRADER')
})

// Sample users data - in a real implementation, this would come from the database
const sampleUsers = [
  {
    id: "user1",
    email: "trader@nepse.com",
    password: "$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.", // password
    name: "Trader Account",
    role: "TRADER",
    balance: 1250000,
    margin: 500000,
    dailyLossLimit: 50000,
    positionLimit: 1000000,
    isActive: true,
    createdAt: "2024-01-01T00:00:00Z",
    updatedAt: "2024-01-01T00:00:00Z"
  },
  {
    id: "user2",
    email: "viewer@nepse.com",
    password: "$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.", // password
    name: "Viewer Account",
    role: "VIEWER",
    balance: 0,
    margin: 0,
    dailyLossLimit: 0,
    positionLimit: 0,
    isActive: true,
    createdAt: "2024-01-01T00:00:00Z",
    updatedAt: "2024-01-01T00:00:00Z"
  }
]

// Helper function to find user by email
const findUserByEmail = (email: string) => {
  return sampleUsers.find(user => user.email === email)
}

// Helper function to create JWT token (simplified for demo)
const createToken = (user: any) => {
  // In a real implementation, use a proper JWT library
  return Buffer.from(JSON.stringify({
    userId: user.id,
    email: user.email,
    role: user.role,
    exp: Date.now() + 24 * 60 * 60 * 1000 // 24 hours
  })).toString('base64')
}

// Helper function to verify JWT token (simplified for demo)
const verifyToken = (token: string) => {
  try {
    const decoded = JSON.parse(Buffer.from(token, 'base64').toString())
    if (decoded.exp < Date.now()) {
      return null // Token expired
    }
    return decoded
  } catch {
    return null // Invalid token
  }
}

// POST /api/auth/login - User login
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Validate login data
    const validatedData = loginSchema.parse(body)
    
    // Find user by email
    const user = findUserByEmail(validatedData.email)
    if (!user) {
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      )
    }
    
    // In a real implementation, you would hash and compare passwords
    // For demo purposes, we'll use simple string comparison
    if (validatedData.password !== 'password') {
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      )
    }
    
    // Create token
    const token = createToken(user)
    
    // Remove password from response
    const { password, ...userWithoutPassword } = user
    
    return NextResponse.json({
      message: 'Login successful',
      user: userWithoutPassword,
      token
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation failed', details: error.errors },
        { status: 400 }
      )
    }
    
    console.error('Login error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PUT /api/auth/register - User registration
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Validate registration data
    const validatedData = registerSchema.parse(body)
    
    // Check if user already exists
    const existingUser = findUserByEmail(validatedData.email)
    if (existingUser) {
      return NextResponse.json(
        { error: 'User already exists' },
        { status: 409 }
      )
    }
    
    // Create new user
    const newUser = {
      id: `user${sampleUsers.length + 1}`,
      email: validatedData.email,
      password: "$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.", // password
      name: validatedData.name,
      role: validatedData.role,
      balance: 100000, // Default balance
      margin: 50000, // Default margin
      dailyLossLimit: 10000, // Default daily loss limit
      positionLimit: 200000, // Default position limit
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
    
    // Add to sample users
    sampleUsers.push(newUser)
    
    // Create token
    const token = createToken(newUser)
    
    // Remove password from response
    const { password, ...userWithoutPassword } = newUser
    
    return NextResponse.json({
      message: 'Registration successful',
      user: userWithoutPassword,
      token
    }, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation failed', details: error.errors },
        { status: 400 }
      )
    }
    
    console.error('Registration error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// GET /api/auth/me - Get current user
export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Authorization token required' },
        { status: 401 }
      )
    }
    
    const token = authHeader.substring(7)
    const decoded = verifyToken(token)
    
    if (!decoded) {
      return NextResponse.json(
        { error: 'Invalid or expired token' },
        { status: 401 }
      )
    }
    
    // Find user by ID
    const user = sampleUsers.find(u => u.id === decoded.userId)
    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }
    
    // Remove password from response
    const { password, ...userWithoutPassword } = user
    
    return NextResponse.json(userWithoutPassword)
  } catch (error) {
    console.error('Get user error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}