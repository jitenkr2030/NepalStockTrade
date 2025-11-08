"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAuth } from "@/contexts/auth-context"
import { TwoFactorAuth } from "@/components/auth/2fa/two-factor-auth"
import { useState } from "react"
import { Shield, AlertTriangle, CheckCircle, Settings, Key, User, Bell } from "lucide-react"

export default function SettingsPage() {
  const { user, updateProfile } = useAuth()
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  
  const [formData, setFormData] = useState({
    name: user?.name || "",
    dailyLossLimit: user?.dailyLossLimit || 0,
    positionLimit: user?.positionLimit || 0
  })

  const handleSave = async () => {
    setLoading(true)
    setMessage("")
    setError("")
    
    try {
      const success = await updateProfile(formData)
      if (success) {
        setMessage("Profile updated successfully")
      } else {
        setError("Failed to update profile")
      }
    } catch (err) {
      setError("An error occurred while updating profile")
    } finally {
      setLoading(false)
    }
  }

  const getRiskLevel = (limit: number, type: 'loss' | 'position') => {
    if (limit === 0) return { level: 'NONE', color: 'gray', description: 'No limit set' }
    
    const thresholds = type === 'loss' 
      ? { low: 10000, medium: 50000, high: 100000 }
      : { low: 100000, medium: 500000, high: 1000000 }
    
    if (limit <= thresholds.low) return { level: 'LOW', color: 'green', description: 'Conservative' }
    if (limit <= thresholds.medium) return { level: 'MEDIUM', color: 'yellow', description: 'Moderate' }
    if (limit <= thresholds.high) return { level: 'HIGH', color: 'orange', description: 'Aggressive' }
    return { level: 'VERY HIGH', color: 'red', description: 'Very Aggressive' }
  }

  const lossRisk = getRiskLevel(formData.dailyLossLimit, 'loss')
  const positionRisk = getRiskLevel(formData.positionLimit, 'position')

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
          Settings
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mt-2">
          Manage your account settings, security, and preferences
        </p>
      </div>

      <Tabs defaultValue="profile" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
          <TabsTrigger value="risk">Risk Management</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Profile Settings */}
            <div className="lg:col-span-2 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <User className="h-5 w-5" />
                    <span>Profile Settings</span>
                  </CardTitle>
                  <CardDescription>
                    Update your personal information and preferences
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {message && (
                    <Alert>
                      <CheckCircle className="h-4 w-4" />
                      <AlertDescription>{message}</AlertDescription>
                    </Alert>
                  )}
                  
                  {error && (
                    <Alert variant="destructive">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertDescription>{error}</AlertDescription>
                    </Alert>
                  )}
                  
                  <div className="space-y-2">
                    <Label htmlFor="name">Full Name</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData({...formData, name: e.target.value})}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={user?.email || ""}
                      disabled
                    />
                    <p className="text-xs text-gray-500">Email cannot be changed</p>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="role">Account Type</Label>
                    <Input
                      id="role"
                      value={user?.role || ""}
                      disabled
                    />
                    <p className="text-xs text-gray-500">Contact admin to change account type</p>
                  </div>
                  
                  <Button 
                    onClick={handleSave}
                    disabled={loading}
                    className="w-full"
                  >
                    {loading ? "Saving..." : "Save Changes"}
                  </Button>
                </CardContent>
              </Card>
            </div>

            {/* Account Summary */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Account Summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-500">Status</span>
                      <Badge variant={user?.isActive ? "default" : "destructive"}>
                        {user?.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-500">Role</span>
                      <Badge variant="outline">
                        {user?.role}
                      </Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-500">Balance</span>
                      <span className="text-sm font-medium">₹{user?.balance?.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-500">Margin</span>
                      <span className="text-sm font-medium">₹{user?.margin?.toLocaleString()}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="security" className="space-y-6">
          <TwoFactorAuth 
            userId={user?.id || "demo-user"} 
            userEmail={user?.email || "demo@example.com"}
            on2FAComplete={(success) => {
              if (success) {
                setMessage("2FA setup completed successfully!")
              } else {
                setMessage("2FA has been disabled")
              }
            }}
          />
        </TabsContent>

        <TabsContent value="risk" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Risk Management Settings */}
            <div className="lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Shield className="h-5 w-5" />
                    <span>Risk Management</span>
                  </CardTitle>
                  <CardDescription>
                    Configure your trading limits and risk preferences
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="dailyLossLimit">Daily Loss Limit (₹)</Label>
                      <Input
                        id="dailyLossLimit"
                        type="number"
                        min="0"
                        step="1000"
                        value={formData.dailyLossLimit}
                        onChange={(e) => setFormData({...formData, dailyLossLimit: Number(e.target.value)})}
                      />
                      <div className="flex items-center space-x-2">
                        <Badge variant="outline" className={`border-${lossRisk.color}-500 text-${lossRisk.color}-500`}>
                          {lossRisk.level} RISK
                        </Badge>
                        <span className="text-sm text-gray-500">{lossRisk.description}</span>
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="positionLimit">Position Limit (₹)</Label>
                      <Input
                        id="positionLimit"
                        type="number"
                        min="0"
                        step="10000"
                        value={formData.positionLimit}
                        onChange={(e) => setFormData({...formData, positionLimit: Number(e.target.value)})}
                      />
                      <div className="flex items-center space-x-2">
                        <Badge variant="outline" className={`border-${positionRisk.color}-500 text-${positionRisk.color}-500`}>
                          {positionRisk.level} RISK
                        </Badge>
                        <span className="text-sm text-gray-500">{positionRisk.description}</span>
                      </div>
                    </div>
                  </div>
                  
                  <Alert>
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                      Setting appropriate limits helps protect your capital from significant losses. 
                      These limits will be enforced when placing orders.
                    </AlertDescription>
                  </Alert>
                  
                  <Button 
                    onClick={handleSave}
                    disabled={loading}
                    className="w-full"
                  >
                    {loading ? "Saving..." : "Update Risk Limits"}
                  </Button>
                </CardContent>
              </Card>
            </div>

            {/* Risk Status */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Risk Status</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3">
                    <div className="p-3 border rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium">Daily Loss Limit</span>
                        <Badge variant="outline" className={`border-${lossRisk.color}-500 text-${lossRisk.color}-500`}>
                          {lossRisk.level}
                        </Badge>
                      </div>
                      <p className="text-xs text-gray-500">
                        ₹{formData.dailyLossLimit.toLocaleString()} per day
                      </p>
                    </div>
                    
                    <div className="p-3 border rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium">Position Limit</span>
                        <Badge variant="outline" className={`border-${positionRisk.color}-500 text-${positionRisk.color}-500`}>
                          {positionRisk.level}
                        </Badge>
                      </div>
                      <p className="text-xs text-gray-500">
                        ₹{formData.positionLimit.toLocaleString()} max position
                      </p>
                    </div>
                  </div>
                  
                  <Alert>
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      Risk limits help protect your account. Orders that exceed these limits will be rejected.
                    </AlertDescription>
                  </Alert>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Bell className="h-5 w-5" />
                <span>Notification Preferences</span>
              </CardTitle>
              <CardDescription>
                Configure how you receive notifications and alerts
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">Email Notifications</h4>
                    <p className="text-sm text-gray-500">Receive important updates via email</p>
                  </div>
                  <Button variant="outline" size="sm">
                    Configure
                  </Button>
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">Push Notifications</h4>
                    <p className="text-sm text-gray-500">Get instant alerts on your device</p>
                  </div>
                  <Button variant="outline" size="sm">
                    Configure
                  </Button>
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">SMS Alerts</h4>
                    <p className="text-sm text-gray-500">Critical alerts via text message</p>
                  </div>
                  <Button variant="outline" size="sm">
                    Configure
                  </Button>
                </div>
              </div>
              
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Notification preferences help you stay informed about important market events and account activities.
                </AlertDescription>
              </Alert>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}