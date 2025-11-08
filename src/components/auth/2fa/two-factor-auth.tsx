"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { 
  Shield, 
  Smartphone, 
  Key, 
  Copy, 
  Download, 
  CheckCircle, 
  XCircle, 
  Clock,
  AlertTriangle,
  RefreshCw,
  Eye,
  EyeOff
} from "lucide-react"
import { toast } from "sonner"

interface TFASetup {
  secret: string
  qrCodeUrl: string
  backupCodes: string[]
  manualEntryKey: string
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

interface TwoFactorAuthProps {
  userId: string
  userEmail: string
  on2FAComplete?: (success: boolean) => void
}

export function TwoFactorAuth({ userId, userEmail, on2FAComplete }: TwoFactorAuthProps) {
  const [tfaStatus, setTfaStatus] = useState<TFAStatus | null>(null)
  const [setupData, setSetupData] = useState<TFASetup | null>(null)
  const [verificationToken, setVerificationToken] = useState("")
  const [backupCode, setBackupCode] = useState("")
  const [loading, setLoading] = useState(false)
  const [showBackupCodes, setShowBackupCodes] = useState(false)
  const [copiedBackupCodes, setCopiedBackupCodes] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  useEffect(() => {
    fetchTFAStatus()
  }, [userId])

  const fetchTFAStatus = async () => {
    try {
      const response = await fetch(`/api/auth/2fa?action=status&userId=${userId}`)
      const status = await response.json()
      setTfaStatus(status)
    } catch (error) {
      console.error('Error fetching 2FA status:', error)
    }
  }

  const setup2FA = async () => {
    setLoading(true)
    setError(null)
    
    try {
      const response = await fetch('/api/auth/2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'setup',
          userId,
          email: userEmail
        })
      })

      const data = await response.json()
      
      if (response.ok) {
        setSetupData(data)
        toast.success('2FA setup initiated. Please scan the QR code.')
      } else {
        setError(data.error || 'Failed to setup 2FA')
      }
    } catch (error) {
      setError('Failed to setup 2FA')
    } finally {
      setLoading(false)
    }
  }

  const enable2FA = async () => {
    if (!verificationToken) {
      setError('Please enter the verification token')
      return
    }

    setLoading(true)
    setError(null)
    
    try {
      const response = await fetch('/api/auth/2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'enable',
          userId,
          token: verificationToken
        })
      })

      const data = await response.json()
      
      if (data.success) {
        setSuccess(data.message)
        setSetupData(null)
        setVerificationToken("")
        await fetchTFAStatus()
        toast.success('2FA enabled successfully!')
        on2FAComplete?.(true)
      } else {
        setError(data.message)
        if (data.remainingAttempts !== undefined) {
          toast.error(`${data.remainingAttempts} attempts remaining`)
        }
      }
    } catch (error) {
      setError('Failed to enable 2FA')
    } finally {
      setLoading(false)
    }
  }

  const verify2FA = async () => {
    if (!verificationToken) {
      setError('Please enter the verification token')
      return
    }

    setLoading(true)
    setError(null)
    
    try {
      const response = await fetch('/api/auth/2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify',
          userId,
          token: verificationToken,
          backupCode: backupCode || undefined
        })
      })

      const data = await response.json()
      
      if (data.success) {
        setSuccess(data.message)
        setVerificationToken("")
        setBackupCode("")
        await fetchTFAStatus()
        toast.success('2FA verification successful!')
        on2FAComplete?.(true)
      } else {
        setError(data.message)
        if (data.remainingAttempts !== undefined) {
          toast.error(`${data.remainingAttempts} attempts remaining`)
        }
      }
    } catch (error) {
      setError('Failed to verify 2FA')
    } finally {
      setLoading(false)
    }
  }

  const disable2FA = async () => {
    if (!verificationToken) {
      setError('Please enter your current 2FA token to disable')
      return
    }

    setLoading(true)
    setError(null)
    
    try {
      const response = await fetch('/api/auth/2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'disable',
          userId,
          token: verificationToken
        })
      })

      const data = await response.json()
      
      if (data.success) {
        setSuccess(data.message)
        setVerificationToken("")
        await fetchTFAStatus()
        toast.success('2FA disabled successfully!')
        on2FAComplete?.(false)
      } else {
        setError(data.message)
      }
    } catch (error) {
      setError('Failed to disable 2FA')
    } finally {
      setLoading(false)
    }
  }

  const regenerateBackupCodes = async () => {
    if (!verificationToken) {
      setError('Please enter your current 2FA token')
      return
    }

    setLoading(true)
    setError(null)
    
    try {
      const response = await fetch('/api/auth/2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'regenerate-backup-codes',
          userId,
          token: verificationToken
        })
      })

      const data = await response.json()
      
      if (data.success && data.backupCodes) {
        setSuccess(data.message)
        setSetupData(prev => prev ? { ...prev, backupCodes: data.backupCodes! } : null)
        setShowBackupCodes(false)
        setCopiedBackupCodes([])
        await fetchTFAStatus()
        toast.success('Backup codes regenerated successfully!')
      } else {
        setError(data.message)
      }
    } catch (error) {
      setError('Failed to regenerate backup codes')
    } finally {
      setLoading(false)
    }
  }

  const copyToClipboard = (text: string, type: 'secret' | 'backup' = 'secret', index?: number) => {
    navigator.clipboard.writeText(text)
    if (type === 'backup' && index !== undefined) {
      setCopiedBackupCodes(prev => [...prev, `backup-${index}`])
      setTimeout(() => {
        setCopiedBackupCodes(prev => prev.filter(id => id !== `backup-${index}`))
      }, 2000)
    }
    toast.success('Copied to clipboard!')
  }

  const downloadBackupCodes = () => {
    if (!setupData) return
    
    const content = `NEPSE Trading Platform - 2FA Backup Codes\n\nUser: ${userEmail}\nGenerated: ${new Date().toLocaleString()}\n\n${setupData.backupCodes.map((code, i) => `${i + 1}. ${code}`).join('\n')}\n\nKeep these codes safe and secure.`
    
    const blob = new Blob([content], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `nepse-2fa-backup-codes-${Date.now()}.txt`
    a.click()
    URL.revokeObjectURL(url)
    
    toast.success('Backup codes downloaded!')
  }

  if (!tfaStatus) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Two-Factor Authentication
          </CardTitle>
          <CardDescription>
            Add an extra layer of security to your account with two-factor authentication
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Status Overview */}
          <div className="flex items-center justify-between p-4 bg-muted rounded-lg mb-6">
            <div className="flex items-center gap-3">
              {tfaStatus.enabled ? (
                <CheckCircle className="h-6 w-6 text-green-600" />
              ) : (
                <XCircle className="h-6 w-6 text-red-600" />
              )}
              <div>
                <div className="font-medium">
                  2FA is {tfaStatus.enabled ? 'Enabled' : 'Disabled'}
                </div>
                {tfaStatus.enabled && tfaStatus.lastUsed && (
                  <div className="text-sm text-muted-foreground">
                    Last used: {new Date(tfaStatus.lastUsed).toLocaleString()}
                  </div>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              {tfaStatus.enabled ? (
                <Badge variant="outline" className="bg-green-100 text-green-800 border-green-200">
                  Protected
                </Badge>
              ) : (
                <Badge variant="outline" className="bg-red-100 text-red-800 border-red-200">
                  Vulnerable
                </Badge>
              )}
              {tfaStatus.backupCodesRemaining > 0 && (
                <Badge variant="outline">
                  {tfaStatus.backupCodesRemaining} backup codes
                </Badge>
              )}
            </div>
          </div>

          {/* Alerts */}
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          
          {success && (
            <Alert className="mb-4 border-green-200 bg-green-50">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-800">{success}</AlertDescription>
            </Alert>
          )}

          {/* Setup Flow */}
          {!tfaStatus.enabled && !setupData && (
            <div className="text-center py-8">
              <Smartphone className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">Enable Two-Factor Authentication</h3>
              <p className="text-muted-foreground mb-6">
                Protect your account with an additional layer of security using your mobile device.
              </p>
              <Button onClick={setup2FA} disabled={loading}>
                {loading ? 'Setting up...' : 'Get Started'}
              </Button>
            </div>
          )}

          {/* Setup Instructions */}
          {setupData && !tfaStatus.enabled && (
            <div className="space-y-6">
              <div className="grid md:grid-cols-2 gap-6">
                {/* QR Code */}
                <div className="text-center">
                  <h4 className="font-medium mb-4">Scan QR Code</h4>
                  <div className="bg-white p-4 rounded-lg inline-block">
                    <img 
                      src={setupData.qrCodeUrl} 
                      alt="2FA QR Code" 
                      className="w-48 h-48"
                    />
                  </div>
                  <p className="text-sm text-muted-foreground mt-2">
                    Scan with Google Authenticator, Authy, or similar app
                  </p>
                </div>

                {/* Manual Entry */}
                <div>
                  <h4 className="font-medium mb-4">Or Enter Manually</h4>
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-medium">Account Name</label>
                      <div className="p-2 bg-muted rounded font-mono text-sm">
                        {userEmail}
                      </div>
                    </div>
                    <div>
                      <label className="text-sm font-medium">Secret Key</label>
                      <div className="flex gap-2">
                        <Input 
                          value={setupData.manualEntryKey} 
                          readOnly 
                          className="font-mono"
                        />
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => copyToClipboard(setupData.manualEntryKey)}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Verification */}
              <div className="border-t pt-6">
                <h4 className="font-medium mb-4">Verify Setup</h4>
                <div className="flex gap-4">
                  <Input
                    placeholder="Enter 6-digit code"
                    value={verificationToken}
                    onChange={(e) => setVerificationToken(e.target.value)}
                    maxLength={6}
                    className="w-32"
                  />
                  <Button onClick={enable2FA} disabled={loading || verificationToken.length !== 6}>
                    {loading ? 'Verifying...' : 'Enable 2FA'}
                  </Button>
                </div>
              </div>

              {/* Backup Codes */}
              <div className="border-t pt-6">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="font-medium">Backup Codes</h4>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowBackupCodes(!showBackupCodes)}
                  >
                    {showBackupCodes ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    {showBackupCodes ? 'Hide' : 'Show'}
                  </Button>
                </div>
                
                {showBackupCodes && (
                  <div className="space-y-4">
                    <Alert>
                      <AlertTriangle className="h-4 w-4" />
                      <AlertDescription>
                        Save these backup codes in a secure location. You can use them to access your account if you lose your mobile device.
                      </AlertDescription>
                    </Alert>
                    
                    <div className="grid grid-cols-2 gap-2">
                      {setupData.backupCodes.map((code, index) => (
                        <div key={index} className="flex gap-2">
                          <Input 
                            value={code} 
                            readOnly 
                            className="font-mono text-sm"
                          />
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => copyToClipboard(code, 'backup', index)}
                          >
                            {copiedBackupCodes.includes(`backup-${index}`) ? 
                              <CheckCircle className="h-4 w-4" /> : 
                              <Copy className="h-4 w-4" />
                            }
                          </Button>
                        </div>
                      ))}
                    </div>
                    
                    <div className="flex gap-2">
                      <Button variant="outline" onClick={downloadBackupCodes}>
                        <Download className="h-4 w-4 mr-2" />
                        Download
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Management Options for Enabled 2FA */}
          {tfaStatus.enabled && (
            <Tabs defaultValue="verify" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="verify">Verify</TabsTrigger>
                <TabsTrigger value="backup">Backup Codes</TabsTrigger>
                <TabsTrigger value="disable">Disable</TabsTrigger>
              </TabsList>

              <TabsContent value="verify" className="space-y-4">
                <div>
                  <h4 className="font-medium mb-4">Verify 2FA Token</h4>
                  <div className="flex gap-4">
                    <Input
                      placeholder="Enter 6-digit code"
                      value={verificationToken}
                      onChange={(e) => setVerificationToken(e.target.value)}
                      maxLength={6}
                      className="w-32"
                    />
                    <Button onClick={verify2FA} disabled={loading || verificationToken.length !== 6}>
                      {loading ? 'Verifying...' : 'Verify'}
                    </Button>
                  </div>
                </div>

                <div>
                  <h4 className="font-medium mb-4">Or Use Backup Code</h4>
                  <div className="flex gap-4">
                    <Input
                      placeholder="Enter backup code"
                      value={backupCode}
                      onChange={(e) => setBackupCode(e.target.value)}
                      className="flex-1"
                    />
                    <Button onClick={verify2FA} disabled={loading || !backupCode}>
                      {loading ? 'Verifying...' : 'Use Backup Code'}
                    </Button>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="backup" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium">Backup Codes</h4>
                  <Button variant="outline" onClick={regenerateBackupCodes} disabled={loading}>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Regenerate
                  </Button>
                </div>
                
                <Alert>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    You have {tfaStatus.backupCodesRemaining} backup codes remaining. 
                    Regenerating will invalidate all existing backup codes.
                  </AlertDescription>
                </Alert>

                <div>
                  <p className="text-sm text-muted-foreground mb-2">
                    Enter your current 2FA token to regenerate backup codes:
                  </p>
                  <div className="flex gap-4">
                    <Input
                      placeholder="Enter 6-digit code"
                      value={verificationToken}
                      onChange={(e) => setVerificationToken(e.target.value)}
                      maxLength={6}
                      className="w-32"
                    />
                    <Button onClick={regenerateBackupCodes} disabled={loading || verificationToken.length !== 6}>
                      {loading ? 'Regenerating...' : 'Regenerate Codes'}
                    </Button>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="disable" className="space-y-4">
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    Disabling 2FA will reduce your account security. Make sure you have access to your backup codes before proceeding.
                  </AlertDescription>
                </Alert>

                <div>
                  <h4 className="font-medium mb-4">Disable Two-Factor Authentication</h4>
                  <p className="text-sm text-muted-foreground mb-4">
                    Enter your current 2FA token to disable two-factor authentication:
                  </p>
                  <div className="flex gap-4">
                    <Input
                      placeholder="Enter 6-digit code"
                      value={verificationToken}
                      onChange={(e) => setVerificationToken(e.target.value)}
                      maxLength={6}
                      className="w-32"
                    />
                    <Button 
                      variant="destructive" 
                      onClick={disable2FA} 
                      disabled={loading || verificationToken.length !== 6}
                    >
                      {loading ? 'Disabling...' : 'Disable 2FA'}
                    </Button>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          )}
        </CardContent>
      </Card>
    </div>
  )
}