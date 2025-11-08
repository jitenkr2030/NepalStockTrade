import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import speakeasy from 'speakeasy'
import qrcode from 'qrcode'

// 2FA Configuration
const TFA_CONFIG = {
  issuer: 'NEPSE Trading Platform',
  algorithm: 'sha256' as const,
  digits: 6,
  period: 30,
  window: 2,
  backupCodesCount: 10,
  maxAttempts: 3,
  lockoutDuration: 300000 // 5 minutes
}

// 2FA Types
interface TFASetup {
  secret: string
  qrCodeUrl: string
  backupCodes: string[]
  manualEntryKey: string
}

interface TFAVerification {
  success: boolean
  message: string
  remainingAttempts?: number
  lockoutUntil?: string
}

interface TFAStatus {
  enabled: boolean
  setupComplete: boolean
  backupCodesRemaining: number
  lastUsed?: string
  methods: {
    totp: boolean
    backupCode: boolean
  }
}

interface UserTFA {
  userId: string
  secret: string
  enabled: boolean
  backupCodes: string[]
  usedBackupCodes: string[]
  failedAttempts: number
  lockoutUntil?: string
  createdAt: string
  updatedAt: string
}

// Validation schemas
const enableTFASchema = z.object({
  userId: z.string().min(1),
  token: z.string().min(6).max(6)
})

const verifyTFASchema = z.object({
  userId: z.string().min(1),
  token: z.string().min(6).max(6),
  backupCode: z.string().optional()
})

const disableTFASchema = z.object({
  userId: z.string().min(1),
  token: z.string().min(6).max(6)
})

const regenerateBackupCodesSchema = z.object({
  userId: z.string().min(1),
  token: z.string().min(6).max(6)
})

// In-memory storage for demo (in production, use database)
const tfaStorage = new Map<string, UserTFA>()
const attemptTracking = new Map<string, { attempts: number; lastAttempt: number }>()

// 2FA Service Class
class TwoFactorAuthService {
  // Generate TOTP secret and setup data
  async setup2FA(userId: string, email: string): Promise<TFASetup> {
    // Check if user already has 2FA enabled
    const existingTFA = tfaStorage.get(userId)
    if (existingTFA?.enabled) {
      throw new Error('2FA is already enabled for this user')
    }

    // Generate secret
    const secret = speakeasy.generateSecret({
      name: `${TFA_CONFIG.issuer}:${email}`,
      issuer: TFA_CONFIG.issuer,
      algorithm: TFA_CONFIG.algorithm,
      digits: TFA_CONFIG.digits,
      period: TFA_CONFIG.period
    })

    if (!secret.otpauth_url) {
      throw new Error('Failed to generate OTP secret')
    }

    // Generate QR code
    const qrCodeUrl = await qrcode.toDataURL(secret.otpauth_url)

    // Generate backup codes
    const backupCodes = this.generateBackupCodes()

    // Store setup data (not enabled yet)
    tfaStorage.set(userId, {
      userId,
      secret: secret.base32!,
      enabled: false,
      backupCodes,
      usedBackupCodes: [],
      failedAttempts: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    })

    return {
      secret: secret.base32!,
      qrCodeUrl,
      backupCodes,
      manualEntryKey: secret.base32!
    }
  }

  // Enable 2FA after verification
  async enable2FA(userId: string, token: string): Promise<TFAVerification> {
    const tfaData = tfaStorage.get(userId)
    if (!tfaData) {
      throw new Error('2FA setup not found. Please setup 2FA first.')
    }

    if (tfaData.enabled) {
      return { success: true, message: '2FA is already enabled' }
    }

    // Check if user is locked out
    if (this.isLockedOut(userId)) {
      const lockoutTime = this.getRemainingLockoutTime(userId)
      return {
        success: false,
        message: `Account is locked out. Try again in ${lockoutTime} minutes.`,
        lockoutUntil: tfaData.lockoutUntil
      }
    }

    // Verify token
    const isValid = this.verifyToken(token, tfaData.secret)
    
    if (isValid) {
      // Enable 2FA
      tfaData.enabled = true
      tfaData.failedAttempts = 0
      tfaData.updatedAt = new Date().toISOString()
      tfaStorage.set(userId, tfaData)

      // Clear attempt tracking
      attemptTracking.delete(userId)

      return { success: true, message: '2FA enabled successfully' }
    } else {
      // Increment failed attempts
      this.incrementFailedAttempts(userId)
      
      const remainingAttempts = TFA_CONFIG.maxAttempts - (tfaData.failedAttempts + 1)
      
      if (remainingAttempts <= 0) {
        // Lock account
        tfaData.lockoutUntil = new Date(Date.now() + TFA_CONFIG.lockoutDuration).toISOString()
        tfaData.updatedAt = new Date().toISOString()
        tfaStorage.set(userId, tfaData)
        
        return {
          success: false,
          message: 'Too many failed attempts. Account locked for 5 minutes.',
          lockoutUntil: tfaData.lockoutUntil
        }
      }

      return {
        success: false,
        message: `Invalid token. ${remainingAttempts} attempts remaining.`,
        remainingAttempts
      }
    }
  }

  // Verify 2FA token for login
  async verify2FA(userId: string, token: string, backupCode?: string): Promise<TFAVerification> {
    const tfaData = tfaStorage.get(userId)
    if (!tfaData || !tfaData.enabled) {
      throw new Error('2FA is not enabled for this user')
    }

    // Check if user is locked out
    if (this.isLockedOut(userId)) {
      const lockoutTime = this.getRemainingLockoutTime(userId)
      return {
        success: false,
        message: `Account is locked out. Try again in ${lockoutTime} minutes.`,
        lockoutUntil: tfaData.lockoutUntil
      }
    }

    // Try backup code first if provided
    if (backupCode) {
      return this.verifyBackupCode(userId, backupCode)
    }

    // Verify TOTP token
    const isValid = this.verifyToken(token, tfaData.secret)
    
    if (isValid) {
      // Reset failed attempts on success
      tfaData.failedAttempts = 0
      tfaData.lastUsed = new Date().toISOString()
      tfaData.updatedAt = new Date().toISOString()
      tfaStorage.set(userId, tfaData)

      // Clear attempt tracking
      attemptTracking.delete(userId)

      return { success: true, message: '2FA verification successful' }
    } else {
      // Increment failed attempts
      this.incrementFailedAttempts(userId)
      
      const remainingAttempts = TFA_CONFIG.maxAttempts - (tfaData.failedAttempts + 1)
      
      if (remainingAttempts <= 0) {
        // Lock account
        tfaData.lockoutUntil = new Date(Date.now() + TFA_CONFIG.lockoutDuration).toISOString()
        tfaData.updatedAt = new Date().toISOString()
        tfaStorage.set(userId, tfaData)
        
        return {
          success: false,
          message: 'Too many failed attempts. Account locked for 5 minutes.',
          lockoutUntil: tfaData.lockoutUntil
        }
      }

      return {
        success: false,
        message: `Invalid token. ${remainingAttempts} attempts remaining.`,
        remainingAttempts
      }
    }
  }

  // Disable 2FA
  async disable2FA(userId: string, token: string): Promise<TFAVerification> {
    const tfaData = tfaStorage.get(userId)
    if (!tfaData || !tfaData.enabled) {
      throw new Error('2FA is not enabled for this user')
    }

    // Verify token before disabling
    const isValid = this.verifyToken(token, tfaData.secret)
    
    if (isValid) {
      // Remove 2FA data
      tfaStorage.delete(userId)
      attemptTracking.delete(userId)

      return { success: true, message: '2FA disabled successfully' }
    } else {
      return { success: false, message: 'Invalid token. 2FA not disabled.' }
    }
  }

  // Get 2FA status
  async get2FAStatus(userId: string): Promise<TFAStatus> {
    const tfaData = tfaStorage.get(userId)
    
    if (!tfaData) {
      return {
        enabled: false,
        setupComplete: false,
        backupCodesRemaining: 0,
        methods: { totp: false, backupCode: false }
      }
    }

    const backupCodesRemaining = tfaData.backupCodes.length - tfaData.usedBackupCodes.length

    return {
      enabled: tfaData.enabled,
      setupComplete: !!tfaData.secret,
      backupCodesRemaining,
      lastUsed: tfaData.lastUsed,
      methods: {
        totp: tfaData.enabled,
        backupCode: backupCodesRemaining > 0
      }
    }
  }

  // Regenerate backup codes
  async regenerateBackupCodes(userId: string, token: string): Promise<{ success: boolean; message: string; backupCodes?: string[] }> {
    const tfaData = tfaStorage.get(userId)
    if (!tfaData || !tfaData.enabled) {
      throw new Error('2FA is not enabled for this user')
    }

    // Verify token before regenerating
    const isValid = this.verifyToken(token, tfaData.secret)
    
    if (isValid) {
      // Generate new backup codes
      const newBackupCodes = this.generateBackupCodes()
      
      tfaData.backupCodes = newBackupCodes
      tfaData.usedBackupCodes = []
      tfaData.updatedAt = new Date().toISOString()
      tfaStorage.set(userId, tfaData)

      return {
        success: true,
        message: 'Backup codes regenerated successfully',
        backupCodes: newBackupCodes
      }
    } else {
      return { success: false, message: 'Invalid token. Backup codes not regenerated.' }
    }
  }

  // Private helper methods
  private verifyToken(token: string, secret: string): boolean {
    return speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token,
      algorithm: TFA_CONFIG.algorithm,
      digits: TFA_CONFIG.digits,
      period: TFA_CONFIG.period,
      window: TFA_CONFIG.window
    })
  }

  private generateBackupCodes(): string[] {
    const codes: string[] = []
    for (let i = 0; i < TFA_CONFIG.backupCodesCount; i++) {
      // Generate 8-character alphanumeric codes
      const code = Math.random().toString(36).substring(2, 10).toUpperCase()
      codes.push(code)
    }
    return codes
  }

  private verifyBackupCode(userId: string, backupCode: string): TFAVerification {
    const tfaData = tfaStorage.get(userId)
    if (!tfaData) {
      return { success: false, message: '2FA data not found' }
    }

    // Check if backup code is valid and not used
    const codeIndex = tfaData.backupCodes.indexOf(backupCode)
    if (codeIndex === -1 || tfaData.usedBackupCodes.includes(backupCode)) {
      return { success: false, message: 'Invalid or already used backup code' }
    }

    // Mark backup code as used
    tfaData.usedBackupCodes.push(backupCode)
    tfaData.lastUsed = new Date().toISOString()
    tfaData.updatedAt = new Date().toISOString()
    tfaStorage.set(userId, tfaData)

    return { success: true, message: 'Backup code verified successfully' }
  }

  private isLockedOut(userId: string): boolean {
    const tfaData = tfaStorage.get(userId)
    if (!tfaData?.lockoutUntil) return false
    
    return new Date(tfaData.lockoutUntil) > new Date()
  }

  private getRemainingLockoutTime(userId: string): number {
    const tfaData = tfaStorage.get(userId)
    if (!tfaData?.lockoutUntil) return 0
    
    const remaining = new Date(tfaData.lockoutUntil).getTime() - Date.now()
    return Math.max(0, Math.ceil(remaining / 60000)) // Return minutes
  }

  private incrementFailedAttempts(userId: string): void {
    const tfaData = tfaStorage.get(userId)
    if (!tfaData) return

    tfaData.failedAttempts++
    tfaData.updatedAt = new Date().toISOString()
    tfaStorage.set(userId, tfaData)
  }
}

// Create service instance
const tfaService = new TwoFactorAuthService()

// API Routes
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { action } = body

    switch (action) {
      case 'setup':
        const { userId: setupUserId, email } = body
        if (!setupUserId || !email) {
          return NextResponse.json({ error: 'User ID and email are required' }, { status: 400 })
        }
        const setupData = await tfaService.setup2FA(setupUserId, email)
        return NextResponse.json(setupData)

      case 'enable':
        const enableData = enableTFASchema.parse(body)
        const enableResult = await tfaService.enable2FA(enableData.userId, enableData.token)
        return NextResponse.json(enableResult)

      case 'verify':
        const verifyData = verifyTFASchema.parse(body)
        const verifyResult = await tfaService.verify2FA(
          verifyData.userId, 
          verifyData.token, 
          verifyData.backupCode
        )
        return NextResponse.json(verifyResult)

      case 'disable':
        const disableData = disableTFASchema.parse(body)
        const disableResult = await tfaService.disable2FA(disableData.userId, disableData.token)
        return NextResponse.json(disableResult)

      case 'regenerate-backup-codes':
        const regenerateData = regenerateBackupCodesSchema.parse(body)
        const regenerateResult = await tfaService.regenerateBackupCodes(
          regenerateData.userId, 
          regenerateData.token
        )
        return NextResponse.json(regenerateResult)

      default:
        return NextResponse.json({ error: 'Invalid action parameter' }, { status: 400 })
    }
  } catch (error) {
    console.error('2FA API Error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to process 2FA request' },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    const action = searchParams.get('action')

    if (action === 'status' && userId) {
      const status = await tfaService.get2FAStatus(userId)
      return NextResponse.json(status)
    }

    return NextResponse.json({ error: 'Invalid request parameters' }, { status: 400 })
  } catch (error) {
    console.error('2FA API GET Error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch 2FA status' },
      { status: 500 }
    )
  }
}