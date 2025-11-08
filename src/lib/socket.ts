import { Server } from 'socket.io';

// Sample market data that will be updated in real-time
let marketData = {
  indices: [
    { name: "NEPSE", value: 2456.78, change: 1.2, volume: "1.2B" },
    { name: "Sensitive", value: 489.23, change: -0.8, volume: "890M" },
    { name: "Float", value: 156.89, change: 2.1, volume: "456M" },
    { name: "Banking", value: 2345.67, change: 0.5, volume: "2.1B" }
  ],
  stocks: [
    { symbol: "NABIL", price: 1150.00, change: 5.2, volume: "125K" },
    { symbol: "EBL", price: 450.00, change: 4.8, volume: "89K" },
    { symbol: "NICA", price: 980.00, change: 3.9, volume: "156K" },
    { symbol: "UPPER", price: 450.00, change: -3.2, volume: "234K" },
    { symbol: "HHL", price: 280.00, change: -2.8, volume: "145K" }
  ]
};

// Simulate market data updates
const simulateMarketUpdates = (io: Server) => {
  setInterval(() => {
    // Update indices with random changes
    marketData.indices.forEach(index => {
      const change = (Math.random() - 0.5) * 0.5; // Random change between -0.25% and +0.25%
      index.value += index.value * (change / 100);
      index.change = change;
    });

    // Update stocks with random changes
    marketData.stocks.forEach(stock => {
      const change = (Math.random() - 0.5) * 2; // Random change between -1% and +1%
      stock.price += stock.price * (change / 100);
      stock.change = change;
    });

    // Broadcast updates to all connected clients
    io.emit('market-update', marketData);
  }, 3000); // Update every 3 seconds
};

export const setupSocket = (io: Server) => {
  // Start market data simulation
  simulateMarketUpdates(io);

  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);
    
    // Send initial market data
    socket.emit('market-data', marketData);

    // Handle subscription to market data
    socket.on('subscribe-market', (data) => {
      console.log('Client subscribed to market data:', socket.id, data);
      socket.join('market-data');
    });

    // Handle unsubscription from market data
    socket.on('unsubscribe-market', () => {
      console.log('Client unsubscribed from market data:', socket.id);
      socket.leave('market-data');
    });

    // Handle order placement
    socket.on('place-order', (orderData) => {
      console.log('Order placed:', orderData);
      
      // Simulate order processing
      const orderId = Date.now().toString();
      const order = {
        id: orderId,
        ...orderData,
        status: 'PENDING',
        createdAt: new Date().toISOString(),
        filled: 0
      };

      // Send order confirmation
      socket.emit('order-confirmed', order);

      // Simulate order execution after delay
      setTimeout(() => {
        order.status = 'FILLED';
        order.filled = order.quantity;
        socket.emit('order-executed', order);
      }, 2000 + Math.random() * 3000); // Random delay between 2-5 seconds
    });

    // Handle order cancellation
    socket.on('cancel-order', (orderId) => {
      console.log('Order cancelled:', orderId);
      socket.emit('order-cancelled', { orderId, timestamp: new Date().toISOString() });
    });

    // Handle portfolio subscription
    socket.on('subscribe-portfolio', (userId) => {
      console.log('Client subscribed to portfolio:', socket.id, userId);
      socket.join(`portfolio-${userId}`);
      
      // Simulate portfolio updates
      const portfolioInterval = setInterval(() => {
        const portfolioUpdate = {
          userId,
          totalValue: 1250000 + (Math.random() - 0.5) * 10000,
          dailyChange: (Math.random() - 0.5) * 5000,
          timestamp: new Date().toISOString()
        };
        
        socket.emit('portfolio-update', portfolioUpdate);
      }, 5000);

      // Clean up interval on disconnect
      socket.on('disconnect', () => {
        clearInterval(portfolioInterval);
      });
    });

    // Handle custom messages
    socket.on('message', (msg: { text: string; senderId: string }) => {
      // Echo: broadcast message only the client who send the message
      socket.emit('message', {
        text: `Echo: ${msg.text}`,
        senderId: 'system',
        timestamp: new Date().toISOString(),
      });
    });

    // Handle disconnect
    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);
    });

    // Send welcome message
    socket.emit('message', {
      text: 'Welcome to NEPSE Trading Platform Real-time Updates!',
      senderId: 'system',
      timestamp: new Date().toISOString(),
    });
  });
};