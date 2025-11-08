"use client"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import { 
  Home,
  TrendingUp,
  Wallet,
  FileText,
  Settings,
  Bell,
  BarChart3,
  Users,
  Activity,
  Search,
  Menu,
  Shield
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"

const sidebarNavItems = [
  {
    title: "Dashboard",
    href: "/",
    icon: Home,
    requiredRole: "VIEWER"
  },
  {
    title: "Market Data",
    href: "/market",
    icon: TrendingUp,
    requiredRole: "VIEWER"
  },
  {
    title: "Portfolio",
    href: "/portfolio",
    icon: Wallet,
    requiredRole: "TRADER"
  },
  {
    title: "Orders",
    href: "/orders",
    icon: FileText,
    requiredRole: "TRADER"
  },
  {
    title: "Strategies",
    href: "/strategies",
    icon: BarChart3,
    requiredRole: "TRADER"
  },
  {
    title: "Analytics",
    href: "/analytics",
    icon: Activity,
    requiredRole: "TRADER"
  },
  {
    title: "Watchlist",
    href: "/watchlist",
    icon: Search,
    requiredRole: "VIEWER"
  },
  {
    title: "Settings",
    href: "/settings",
    icon: Settings,
    requiredRole: "VIEWER"
  },
]

interface SidebarProps {
  open: boolean
  onClose: () => void
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname()
  const { user, hasRole } = useAuth()

  const filteredNavItems = sidebarNavItems.filter(item => 
    !item.requiredRole || hasRole(item.requiredRole)
  )

  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={onClose}
        />
      )}
      
      {/* Sidebar */}
      <div className={cn(
        "fixed left-0 top-0 z-50 h-full w-64 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 transform transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-0",
        open ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-gray-900 dark:text-white">
                NEPSE Trade
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="lg:hidden"
              onClick={onClose}
            >
              <Menu className="h-4 w-4" />
            </Button>
          </div>

          {/* Navigation */}
          <ScrollArea className="flex-1 px-3 py-4">
            <div className="space-y-1">
              {filteredNavItems.map((item) => {
                const isActive = pathname === item.href
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                      isActive
                        ? "bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-200"
                        : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-white"
                    )}
                    onClick={() => onClose()}
                  >
                    <item.icon className="w-5 h-5" />
                    <span>{item.title}</span>
                    {item.requiredRole === "TRADER" && (
                      <Badge variant="outline" className="text-xs">
                        <Shield className="w-3 h-3 mr-1" />
                        Trader
                      </Badge>
                    )}
                  </Link>
                )
              })}
            </div>
          </ScrollArea>

          {/* User Info */}
          {user && (
            <div className="p-4 border-t border-gray-200 dark:border-gray-700">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-gray-300 dark:bg-gray-600 rounded-full flex items-center justify-center">
                  <Users className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                    {user.name}
                  </p>
                  <div className="flex items-center space-x-2">
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                      {user.email}
                    </p>
                    <Badge 
                      variant="outline" 
                      className={`text-xs ${
                        user.role === "ADMIN" ? "border-red-500 text-red-500" :
                        user.role === "TRADER" ? "border-blue-500 text-blue-500" :
                        "border-gray-500 text-gray-500"
                      }`}
                    >
                      {user.role}
                    </Badge>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  )
}