import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Shield, ArrowLeft } from "lucide-react"
import Link from "next/link"

export default function UnauthorizedPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full">
        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
              <Shield className="w-8 h-8 text-red-600" />
            </div>
            <CardTitle className="text-2xl font-bold text-red-600">
              Access Denied
            </CardTitle>
            <CardDescription>
              You don't have the required permissions to access this resource.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center space-y-4">
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-sm text-red-800">
                This area requires elevated privileges. Please contact your administrator or try logging in with an account that has the necessary permissions.
              </p>
            </div>
            
            <div className="space-y-2">
              <p className="text-sm text-gray-600">
                <strong>Required privileges:</strong></p>
              <ul className="text-sm text-gray-600 list-disc list-inside text-left">
                <li>Trader role for order placement</li>
                <li>Viewer role for dashboard access</li>
                <li>Admin role for system management</li>
              </ul>
            </div>
            
            <div className="flex flex-col space-y-2">
              <Button asChild className="w-full">
                <Link href="/auth">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back to Login
                </Link>
              </Button>
              
              <Button variant="outline" asChild className="w-full">
                <Link href="/">
                  Return to Dashboard
                </Link>
              </Button>
            </div>
            
            <div className="text-xs text-gray-500">
              <p>If you believe this is an error, please contact your system administrator.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}