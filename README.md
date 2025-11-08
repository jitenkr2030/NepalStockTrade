# 📈 NepalStockTrade - Advanced Stock Trading Platform

A comprehensive, feature-rich stock trading platform specifically designed for the Nepal Stock Exchange (NEPSE). Built with modern web technologies to provide traders with powerful tools for market analysis, portfolio management, and automated trading strategies.

## 🚀 Features

### 📊 Core Trading Features
- **Real-time Market Data**: Live stock prices, charts, and market indicators
- **Advanced Order Management**: Support for Market, Limit, Stop Loss, Stop Limit, and Bracket orders
- **Portfolio Tracking**: Real-time portfolio valuation and performance metrics
- **Watchlists**: Customizable watchlists for monitoring favorite stocks
- **Risk Management**: Built-in risk controls and position limits

### 🤖 Automated Trading
- **Strategy Builder**: Visual strategy builder for creating custom trading algorithms
- **Backtesting Engine**: Test strategies against historical data
- **Parameter Optimization**: AI-powered parameter optimization for strategy improvement
- **Script Editor**: Advanced scripting capabilities for custom trading logic

### 🔐 Security & Authentication
- **Two-Factor Authentication (2FA)**: Enhanced security with TOTP support
- **Role-Based Access Control**: Admin, Trader, and Viewer roles
- **Session Management**: Secure session handling and user authentication
- **Audit Trail**: Complete transaction and order history tracking

### 📈 Advanced Analytics
- **Technical Analysis**: Built-in indicators and charting tools
- **Performance Metrics**: Detailed portfolio performance analysis
- **Risk Assessment**: Real-time risk monitoring and alerts
- **Tax Reporting**: Automated tax calculation and reporting

### 🌐 Real-time Features
- **WebSocket Integration**: Real-time price updates and order execution
- **Live News Feed**: Market news and announcements
- **Circuit Breakers**: Automatic trading halts during extreme volatility
- **Smart Order Routing**: Intelligent order execution optimization

## 🛠️ Technology Stack

### Frontend
- **Next.js 15** - React framework with App Router
- **TypeScript 5** - Type-safe development
- **Tailwind CSS 4** - Modern utility-first CSS
- **shadcn/ui** - High-quality UI components
- **Recharts** - Interactive charting library
- **Framer Motion** - Smooth animations
- **Socket.io Client** - Real-time data updates

### Backend
- **Node.js** - Runtime environment
- **Prisma ORM** - Database management with SQLite
- **Socket.io** - Real-time bidirectional communication
- **NextAuth.js** - Authentication framework
- **Zod** - Schema validation

### Development Tools
- **ESLint** - Code linting
- **tsx** - TypeScript execution
- **nodemon** - Development server with auto-restart

## 📊 Database Schema

The platform uses a comprehensive database schema with the following main entities:

- **Users**: Trader accounts with roles and permissions
- **Stocks**: NEPSE-listed companies with real-time data
- **Orders**: Complex order management with multiple types
- **Portfolios**: User investment portfolios
- **Positions**: Current holdings and performance tracking
- **Transactions**: Complete trade history
- **Watchlists**: Custom stock monitoring lists
- **Market Data**: Historical and real-time price data
- **Strategies**: Automated trading algorithms
- **Strategy Performance**: Strategy backtesting results

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ 
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/jitenkr2030/NepalStockTrade.git
   cd NepalStockTrade
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` file with your configuration:
   ```
   DATABASE_URL="file:./db/custom.db"
   NEXTAUTH_URL="http://localhost:3000"
   NEXTAUTH_SECRET="your-secret-key"
   ```

4. **Set up the database**
   ```bash
   # Push schema to database
   npm run db:push
   
   # Generate Prisma client
   npm run db:generate
   
   # Seed database with demo data
   npm run db:seed
   ```

5. **Start the development server**
   ```bash
   npm run dev
   ```

6. **Open your browser**
   Navigate to [http://localhost:3000](http://localhost:3000)

## 📱 Demo Accounts

The platform comes pre-configured with demo accounts:

### Trader Account
- **Email**: `trader@nepse.com`
- **Role**: Trader
- **Balance**: NPR 1,250,000
- **Features**: Full trading access, portfolio management, strategy building

### Viewer Account
- **Email**: `viewer@nepse.com`
- **Role**: Viewer
- **Balance**: NPR 0
- **Features**: Read-only access to market data and analysis

### Demo Stocks
The platform includes popular NEPSE stocks:
- **NABIL** - Nabil Bank Limited
- **EBL** - Everest Bank Limited  
- **NICA** - NIC Asia Bank
- **UPPER** - Upper Tamakoshi Hydropower Limited
- **HHL** - Hydroelectricity Investment and Development Company Limited

## 🎯 Key Features in Detail

### 📈 Dashboard
- **Market Overview**: Real-time market indices and top gainers/losers
- **Portfolio Summary**: Current holdings, P&L, and performance metrics
- **Order Panel**: Quick order placement with advanced options
- **Watchlist**: Customizable stock monitoring

### 🤖 Strategy Builder
- **Visual Interface**: Drag-and-drop strategy components
- **Pre-built Indicators**: Moving averages, RSI, MACD, and more
- **Backtesting**: Test strategies against historical data
- **Optimization**: AI-powered parameter tuning

### 📊 Technical Analysis
- **Interactive Charts**: Candlestick, line, and bar charts
- **Technical Indicators**: 50+ built-in indicators
- **Drawing Tools**: Trend lines, support/resistance levels
- **Multiple Timeframes**: From 1-minute to monthly charts

### 🔐 Security Features
- **Two-Factor Authentication**: TOTP-based 2FA
- **Session Management**: Secure session handling
- **Role-Based Access**: Different permission levels
- **Audit Logging**: Complete activity tracking

### 📱 Responsive Design
- **Mobile-First**: Optimized for all device sizes
- **Dark/Light Mode**: Theme switching support
- **Touch-Friendly**: Optimized for mobile trading
- **Real-time Updates**: Live data synchronization

## 🛠️ Development Commands

```bash
# Development
npm run dev          # Start development server
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Run ESLint

# Database
npm run db:push      # Push schema to database
npm run db:generate  # Generate Prisma client
npm run db:migrate   # Run database migrations
npm run db:reset     # Reset database
npm run db:seed      # Seed database with demo data
```

## 📁 Project Structure

```
src/
├── app/                    # Next.js App Router
│   ├── api/               # API routes
│   │   ├── auth/          # Authentication endpoints
│   │   ├── market-data/   # Market data APIs
│   │   ├── orders/        # Order management
│   │   ├── portfolio/     # Portfolio operations
│   │   └── strategies/    # Strategy management
│   ├── auth/              # Authentication pages
│   ├── settings/          # User settings
│   └── layout.tsx         # Root layout
├── components/            # React components
│   ├── auth/              # Authentication components
│   ├── dashboard/         # Dashboard components
│   ├── ui/                # shadcn/ui components
│   ├── news/              # News feed components
│   ├── parameter-optimizer/ # Strategy optimization
│   ├── script-editor/     # Trading script editor
│   ├── strategy-builder/  # Visual strategy builder
│   └── tax-reporting/     # Tax reporting components
├── hooks/                 # Custom React hooks
├── lib/                   # Utility functions
│   ├── db.ts              # Database client
│   ├── socket.ts          # WebSocket configuration
│   ├── backtesting-engine.ts # Backtesting logic
│   └── smart-order-router.ts  # Order routing logic
└── contexts/              # React contexts
    └── auth-context.ts    # Authentication context
```

## 🔧 Configuration

### Environment Variables
```env
DATABASE_URL="file:./db/custom.db"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-secret-key"
```

### Database Configuration
The platform uses SQLite by default for easy development. To switch to PostgreSQL or MySQL:

1. Update `DATABASE_URL` in `.env`
2. Change `provider` in `prisma/schema.prisma`
3. Run `npm run db:push`

## 🚀 Deployment

### Production Build
```bash
npm run build
npm run start
```

### Environment Setup
1. Set up production database
2. Configure environment variables
3. Build the application
4. Start the production server

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue on GitHub
- Check the documentation
- Review the demo accounts and features

## 🎯 Roadmap

### Upcoming Features
- [ ] Mobile app development
- [ ] Advanced charting tools
- [ ] Social trading features
- [ ] API for third-party integrations
- [ ] Advanced risk management tools
- [ ] Multi-exchange support
- [ ] AI-powered trading recommendations

---

Built with ❤️ for the Nepal trading community. Empowering traders with cutting-edge technology and comprehensive market analysis tools.