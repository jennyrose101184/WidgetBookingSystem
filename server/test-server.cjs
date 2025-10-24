// Minimal test server to verify connection
const express = require('express');
const cors = require('cors');

const app = express();
const port = 3001; // Using different port to avoid conflicts

// Middleware
app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://localhost:5174'
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// Test routes
app.get('/api/test', (req, res) => {
  console.log('✅ Test endpoint hit');
  res.json({ 
    message: 'Test API is working!', 
    timestamp: new Date().toISOString(),
    port: port
  });
});

app.get('/api/health', (req, res) => {
  console.log('✅ Health endpoint hit');
  res.json({ 
    status: 'OK', 
    message: 'Minimal server running',
    port: port
  });
});

// Test booking endpoint (no database)
app.post('/api/bookings', (req, res) => {
  console.log('✅ Booking endpoint hit with data:', req.body);
  res.status(201).json({
    message: 'Test booking received successfully',
    booking: {
      id: 1,
      ...req.body,
      createdAt: new Date().toISOString()
    }
  });
});

// Test availability endpoint
app.get('/api/bookings/availability', (req, res) => {
  console.log('✅ Availability check for:', req.query);
  res.json({ 
    available: true,
    bookingCount: 0
  });
});

app.listen(port, () => {
  console.log(`🚀 Minimal test server running on port ${port}`);
  console.log(`📍 Test: http://localhost:${port}/api/test`);
  console.log(`❤️  Health: http://localhost:${port}/api/health`);
});

module.exports = app;