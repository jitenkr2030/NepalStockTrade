import { NextRequest } from 'next/server'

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

// Authentication middleware
export const authenticate = (request: NextRequest) => {
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return null
    }
    
    const token = authHeader.substring(7)
    const decoded = verifyToken(token)
    
    if (!decoded) {
      return null
    }
    
    // Find user by ID
    const user = sampleUsers.find(u => u.id === decoded.userId)
    if (!user) {
      return null
    }
    
    return user
  } catch (error) {
    console.error('Authentication error:', error)
    return null
  }
}

// Authorization middleware for role-based access
export const authorize = (request: NextRequest, requiredRole: string) => {
  const user = authenticate(request)
  if (!user) {
    return null
  }
  
  // Check if user has required role
  if (requiredRole && user.role !== requiredRole) {
    return null
  }
  
  return user
}