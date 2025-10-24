// Working Pet Booking API Server
const express = require('express');
const sql = require('mssql');
const cors = require('cors');
const { body, validationResult } = require('express-validator');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors({
  origin: [
    'https://jaehubservices.com',
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:5175',
    'http://localhost:5176'
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// Simple test endpoint first
app.get('/api/test', (req, res) => {
  console.log('✅ Test endpoint called');
  res.json({ 
    message: 'API is working!', 
    timestamp: new Date().toISOString(),
    port: port
  });
});

// Database configuration
let dbConnected = false;
const config = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER ? process.env.DB_SERVER.split(',')[0] : 'localhost',
  port: process.env.DB_SERVER ? (parseInt(process.env.DB_SERVER.split(',')[1]) || 1433) : 1433,
  database: process.env.DB_DATABASE,
  options: {
    encrypt: true,
    enableArithAbort: true,
    trustServerCertificate: true,
  },
  connectionTimeout: 30000,
  requestTimeout: 30000,
};

// Connect to database
const connectToDatabase = async () => {
  try {
    if (process.env.DB_USER && process.env.DB_PASSWORD && process.env.DB_SERVER && process.env.DB_DATABASE) {
      await sql.connect(config);
      console.log('✅ Connected to MS SQL Server');
      dbConnected = true;
      
      // Test if Bookings table exists
      try {
        const testQuery = 'SELECT COUNT(*) as count FROM Bookings';
        const request = new sql.Request();
        const result = await request.query(testQuery);
        console.log(`📊 Found ${result.recordset[0].count} existing bookings in database`);
      } catch (tableError) {
        console.log('⚠️ Bookings table may not exist:', tableError.message);
      }
    } else {
      console.log('⚠️ Database credentials not found, running without database');
      dbConnected = false;
    }
  } catch (err) {
    console.error('❌ Database connection failed:', err.message);
    dbConnected = false;
  }
};

// Initialize database connection
connectToDatabase();

// Validation middleware
const validateBooking = [
  body('fullName').trim().isLength({ min: 1 }).withMessage('Full name is required'),
  body('contactNumber').matches(/^\+?[\d\s\-\(\)]{10,15}$/).withMessage('Invalid contact number'),
  body('email').isEmail().withMessage('Invalid email address'),
  body('service').trim().isLength({ min: 1 }).withMessage('Service is required'),
  body('date').isISO8601().withMessage('Invalid date format'),
  body('time').matches(/^\d{2}:\d{2}$/).withMessage('Invalid time format'),
  body('caretaker').trim().isLength({ min: 1 }).withMessage('Caretaker is required'),
];

// In-memory storage fallback for when database is not available
let inMemoryBookings = [];
let nextId = 1;

// Create booking endpoint
app.post('/api/bookings', validateBooking, async (req, res) => {
  try {
    console.log('📝 Booking request received:', req.body);
    
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log('❌ Validation errors:', errors.array());
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { fullName, contactNumber, email, service, date, time, caretaker } = req.body;

    if (dbConnected) {
      // Use database
      console.log('💾 Saving to database...');
      
      // Check for existing bookings (max 2 per slot)
      const checkQuery = `
        SELECT COUNT(*) as count 
        FROM Bookings 
        WHERE Date = @date AND Time = @time
      `;

      const checkRequest = new sql.Request();
      checkRequest.input('date', sql.Date, date);
      checkRequest.input('time', sql.NVarChar(10), time);
      
      const checkResult = await checkRequest.query(checkQuery);
      console.log('🔍 Existing bookings for slot:', checkResult.recordset[0].count);
      
      if (checkResult.recordset[0].count >= 2) {
        console.log('❌ Time slot fully booked');
        return res.status(409).json({ 
          error: 'Time slot is fully booked (maximum 2 appointments per slot)' 
        });
      }

      // Insert new booking
      const insertQuery = `
        INSERT INTO Bookings (FullName, ContactNumber, Email, Service, Date, Time, Caretaker)
        OUTPUT INSERTED.*
        VALUES (@fullName, @contactNumber, @email, @service, @date, @time, @caretaker)
      `;

      const request = new sql.Request();
      request.input('fullName', sql.NVarChar(100), fullName);
      request.input('contactNumber', sql.NVarChar(15), contactNumber);
      request.input('email', sql.NVarChar(50), email);
      request.input('service', sql.NVarChar(100), service);
      request.input('date', sql.Date, date);
      request.input('time', sql.NVarChar(10), time);
      request.input('caretaker', sql.NVarChar(50), caretaker);

      const result = await request.query(insertQuery);
      console.log('✅ Booking saved to database:', result.recordset[0]);
      
      res.status(201).json({
        message: 'Booking created successfully',
        booking: result.recordset[0]
      });
    } else {
      // Use in-memory storage
      console.log('💾 Saving to memory...');
      
      // Check for existing bookings (max 2 per slot)
      const existingBookings = inMemoryBookings.filter(b => b.date === date && b.time === time);
      console.log('🔍 Existing bookings for slot:', existingBookings.length);
      
      if (existingBookings.length >= 2) {
        console.log('❌ Time slot fully booked');
        return res.status(409).json({ 
          error: 'Time slot is fully booked (maximum 2 appointments per slot)' 
        });
      }

      const newBooking = {
        id: nextId++,
        fullName,
        contactNumber,
        email,
        service,
        date,
        time,
        caretaker,
        createdAt: new Date().toISOString()
      };

      inMemoryBookings.push(newBooking);
      console.log('✅ Booking saved to memory:', newBooking);

      res.status(201).json({
        message: 'Booking created successfully',
        booking: newBooking
      });
    }

  } catch (error) {
    console.error('❌ Error creating booking:', error);
    res.status(500).json({ 
      error: 'Internal server error',
      details: error.message
    });
  }
});

// Check availability endpoint
app.get('/api/bookings/availability', async (req, res) => {
  try {
    const { date, time } = req.query;
    console.log('🔍 Checking availability for:', { date, time });
    
    if (!date || !time) {
      return res.status(400).json({ 
        error: 'Date and time are required' 
      });
    }

    let bookingCount = 0;

    if (dbConnected) {
      const query = `
        SELECT COUNT(*) as count, 
               STRING_AGG(CONCAT(FullName, ' (', Email, ')'), ', ') as bookings
        FROM Bookings 
        WHERE CAST(Date as DATE) = CAST(@date as DATE) AND Time = @time
      `;

      const request = new sql.Request();
      request.input('date', sql.Date, date);
      request.input('time', sql.NVarChar(10), time);
      
      const result = await request.query(query);
      bookingCount = result.recordset[0].count;
      const existingBookings = result.recordset[0].bookings;
      
      console.log('💾 Database query result:', {
        count: bookingCount,
        existingBookings: existingBookings || 'None',
        queryDate: date,
        queryTime: time
      });
    } else {
      // Use in-memory storage
      const existingBookings = inMemoryBookings.filter(b => {
        const bookingDate = new Date(b.date).toISOString().split('T')[0];
        const queryDate = new Date(date).toISOString().split('T')[0];
        return bookingDate === queryDate && b.time === time;
      });
      bookingCount = existingBookings.length;
      console.log('💾 In-memory bookings found:', existingBookings.map(b => `${b.fullName} (${b.email})`));
    }

    const isAvailable = bookingCount < 2;
    const status = bookingCount === 0 ? 'Available' : bookingCount === 1 ? '1 spot left' : 'Fully booked';
    
    console.log(`📊 Slot ${time} on ${date}: ${bookingCount}/2 bookings - ${status}`);
    
    res.json({ 
      available: isAvailable,
      bookingCount: bookingCount,
      status: status
    });
  } catch (error) {
    console.error('❌ Error checking availability:', error);
    res.status(500).json({ 
      error: 'Internal server error',
      details: error.message
    });
  }
});

// Health check endpoint
app.get('/api/health', async (req, res) => {
  console.log('❤️ Health check called');
  
  try {
    if (dbConnected) {
      // Test database connection
      const testQuery = 'SELECT 1 as test';
      const request = new sql.Request();
      const result = await request.query(testQuery);
      
      res.json({ 
        status: 'OK', 
        message: 'Server and database connection working',
        database: 'Connected',
        test: result.recordset[0]
      });
    } else {
      res.json({
        status: 'OK',
        message: 'Server running (no database)',
        database: 'Not connected',
        bookingsInMemory: inMemoryBookings.length
      });
    }
  } catch (error) {
    res.status(500).json({
      status: 'ERROR',
      message: 'Health check failed',
      error: error.message
    });
  }
});

// Get all bookings
app.get('/api/bookings', async (req, res) => {
  try {
    console.log('📋 Getting all bookings');
    
    if (dbConnected) {
      const query = 'SELECT * FROM Bookings ORDER BY Date, Time';
      const request = new sql.Request();
      const result = await request.query(query);
      console.log(`📊 Found ${result.recordset.length} bookings in database`);
      res.json(result.recordset);
    } else {
      const sortedBookings = inMemoryBookings.sort((a, b) => {
        if (a.date === b.date) {
          return a.time.localeCompare(b.time);
        }
        return a.date.localeCompare(b.date);
      });
      console.log(`📊 Found ${sortedBookings.length} bookings in memory`);
      res.json(sortedBookings);
    }
  } catch (error) {
    console.error('❌ Error fetching bookings:', error);
    res.status(500).json({ 
      error: 'Internal server error' 
    });
  }
});

// Debug endpoint to see what bookings exist for a specific date
app.get('/api/debug/bookings/:date', async (req, res) => {
  try {
    const { date } = req.params;
    console.log('🔍 Debug: Getting bookings for date:', date);
    
    if (dbConnected) {
      const query = 'SELECT * FROM Bookings WHERE Date = @date ORDER BY Time';
      const request = new sql.Request();
      request.input('date', sql.Date, date);
      const result = await request.query(query);
      console.log(`📊 Debug: Found ${result.recordset.length} bookings for ${date}`);
      res.json(result.recordset);
    } else {
      const bookingsForDate = inMemoryBookings.filter(b => b.date === date);
      console.log(`📊 Debug: Found ${bookingsForDate.length} bookings for ${date} in memory`);
      res.json(bookingsForDate);
    }
  } catch (error) {
    console.error('❌ Debug error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Start server
app.listen(port, () => {
  console.log(`🚀 Booking API server running on port ${port}`);
  console.log(`📍 Test: http://localhost:${port}/api/test`);
  console.log(`❤️  Health: http://localhost:${port}/api/health`);
  console.log(`💾 Database: ${dbConnected ? 'Connected' : 'Using in-memory storage'}`);
});

module.exports = app;