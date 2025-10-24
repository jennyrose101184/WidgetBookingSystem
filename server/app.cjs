// Example Node.js/Express backend API for MS SQL Server integration
// This file shows how to set up the backend API that the booking form will call

// npm install express mssql cors dotenv express-validator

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
    'http://localhost:5174'
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// Simple test route
app.get('/api/test', (req, res) => {
  res.json({ message: 'API is working!', timestamp: new Date().toISOString() });
});

// MS SQL Server configuration
const config = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER ? process.env.DB_SERVER.split(',')[0] : 'localhost', // Extract server name
  port: process.env.DB_SERVER ? (parseInt(process.env.DB_SERVER.split(',')[1]) || 1433) : 1433, // Extract port
  database: process.env.DB_DATABASE,
  options: {
    encrypt: true, // Use this for Azure/remote connections
    enableArithAbort: true,
    trustServerCertificate: true, // Add this for self-signed certificates
  },
  connectionTimeout: 30000, // 30 seconds
  requestTimeout: 30000, // 30 seconds
};

// Validate required environment variables
const requiredEnvVars = ['DB_USER', 'DB_PASSWORD', 'DB_SERVER', 'DB_DATABASE'];
const missingEnvVars = requiredEnvVars.filter(varName => !process.env[varName]);

if (missingEnvVars.length > 0) {
  console.error('❌ Missing required environment variables:', missingEnvVars.join(', '));
  console.error('📝 Please check your .env file in the server directory');
  console.error('💡 Tip: Use app-dev.cjs for development without database');
  process.exit(1);
}

// Connect to database
sql.connect(config)
  .then(() => console.log('Connected to MS SQL Server'))
  .catch(err => console.error('Database connection failed:', err));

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

// API Routes

// Create a new booking
app.post('/api/bookings', validateBooking, async (req, res) => {
  try {
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { fullName, contactNumber, email, service, date, time, caretaker } = req.body;
    console.log('📝 Booking request body:', req.body);
    console.log('📅 Parsed date:', date, 'time:', time);

    // Check for duplicate booking (same date, time) - allow maximum 2 bookings per slot
    const checkQuery = `
      SELECT COUNT(*) as count 
      FROM Bookings 
      WHERE Date = @date AND Time = @time
    `;

    const checkRequest = new sql.Request();
    checkRequest.input('date', sql.Date, date);
    checkRequest.input('time', sql.NVarChar(10), time);
    
    const checkResult = await checkRequest.query(checkQuery);
    console.log('🔍 Availability check result:', checkResult.recordset[0]);
    
    if (checkResult.recordset[0].count >= 2) {
      console.log('❌ Time slot fully booked');
      return res.status(409).json({ 
        error: 'Time slot is fully booked (maximum 2 appointments per slot)' 
      });
    }

    console.log('✅ Time slot available, proceeding with booking...');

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

    try {
      const result = await request.query(insertQuery);
      console.log('✅ Booking saved successfully:', result.recordset[0]);
      res.status(201).json({
        message: 'Booking created successfully',
        booking: result.recordset[0]
      });
    } catch (sqlError) {
      console.error('❌ SQL error during booking insert:', sqlError);
      res.status(500).json({ 
        error: 'SQL error',
        details: sqlError.message || sqlError
      });
    }

  } catch (error) {
    console.error('Error creating booking:', error);
    res.status(500).json({ 
      error: 'Internal server error',
      details: error.message || error
    });
  }
});

// Get all bookings (optional - for admin purposes)
app.get('/api/bookings', async (req, res) => {
  try {
    const query = 'SELECT * FROM Bookings ORDER BY Date, Time';
    const request = new sql.Request();
    const result = await request.query(query);
    
    res.json(result.recordset);
  } catch (error) {
    console.error('Error fetching bookings:', error);
    res.status(500).json({ 
      error: 'Internal server error' 
    });
  }
});

// Check availability for a specific date and time
app.get('/api/bookings/availability', async (req, res) => {
  try {
    const { date, time } = req.query;
    
    if (!date || !time) {
      return res.status(400).json({ 
        error: 'Date and time are required' 
      });
    }

    const query = `
      SELECT COUNT(*) as count 
      FROM Bookings 
      WHERE Date = @date AND Time = @time
    `;

    const request = new sql.Request();
    request.input('date', sql.Date, date);
    request.input('time', sql.NVarChar(10), time);
    
    const result = await request.query(query);
    const bookingCount = result.recordset[0].count;
    const isAvailable = bookingCount < 2; // Allow up to 2 bookings per slot
    
    res.json({ 
      available: isAvailable,
      bookingCount: bookingCount 
    });
  } catch (error) {
    console.error('Error checking availability:', error);
    res.status(500).json({ 
      error: 'Internal server error' 
    });
  }
});

// Delete a booking (optional)
app.delete('/api/bookings/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = 'DELETE FROM Bookings WHERE Id = @id';
    const request = new sql.Request();
    request.input('id', sql.Int, id);
    
    const result = await request.query(query);
    
    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ 
        error: 'Booking not found' 
      });
    }
    
    res.json({ message: 'Booking deleted successfully' });
  } catch (error) {
    console.error('Error deleting booking:', error);
    res.status(500).json({ 
      error: 'Internal server error' 
    });
  }
});

// Health check endpoint with database test
app.get('/api/health', async (req, res) => {
  try {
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
  } catch (error) {
    res.status(500).json({
      status: 'ERROR',
      message: 'Database connection failed',
      error: error.message
    });
  }
});

// Test if Bookings table exists
app.get('/api/test-table', async (req, res) => {
  try {
    const testQuery = `
      SELECT COUNT(*) as tableExists 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_NAME = 'Bookings'
    `;
    const request = new sql.Request();
    const result = await request.query(testQuery);
    
    const tableExists = result.recordset[0].tableExists > 0;
    
    if (tableExists) {
      // Count existing bookings
      const countQuery = 'SELECT COUNT(*) as bookingCount FROM Bookings';
      const countRequest = new sql.Request();
      const countResult = await countRequest.query(countQuery);
      
      res.json({
        status: 'OK',
        message: 'Bookings table exists',
        tableExists: true,
        bookingCount: countResult.recordset[0].bookingCount
      });
    } else {
      res.json({
        status: 'WARNING',
        message: 'Bookings table does not exist',
        tableExists: false,
        solution: 'Run the create-table.sql script'
      });
    }
  } catch (error) {
    res.status(500).json({
      status: 'ERROR',
      message: 'Error checking table',
      error: error.message
    });
  }
});

app.listen(port, () => {
  console.log(`Booking API server running on port ${port}`);
});

// Export for testing purposes
module.exports = app;