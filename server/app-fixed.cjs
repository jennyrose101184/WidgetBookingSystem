// Clean Pet Booking API Server
const express = require('express');
const sql = require('mssql');
const cors = require('cors');
const nodemailer = require('nodemailer');
const { body, validationResult } = require('express-validator');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    // Allow all localhost origins for development
    if (origin.includes('localhost')) return callback(null, true);
    
    // Allow production origin
    if (origin === 'https://jaehubservices.com') return callback(null, true);
    
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// Simple test endpoint
app.get('/api/test', (req, res) => {
  res.json({ 
    message: 'API is working!', 
    timestamp: new Date().toISOString(),
    port: port
  });
});

// Test email endpoint
app.get('/api/test-email', async (req, res) => {
  try {
    console.log('🧪 Testing email configuration...');
    if (!transporter) {
      return res.json({ success: false, message: 'Email transporter not configured' });
    }

    const testMailOptions = {
      from: 'admin@jaehubservices.com',
      to: 'jennyrosesingueo@gmail.com',
      subject: 'Test Email from Pet Booking System',
      html: `
        <h2>Test Email</h2>
        <p>This is a test email to verify the email configuration.</p>
        <p>Sent at: ${new Date().toLocaleString()}</p>
      `
    };

    await transporter.sendMail(testMailOptions);
    console.log('✅ Test email sent successfully!');
    res.json({ success: true, message: 'Test email sent successfully!' });
  } catch (error) {
    console.error('❌ Test email failed:', error.message);
    res.json({ success: false, message: 'Test email failed: ' + error.message });
  }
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
      dbConnected = true;
    } else {
      dbConnected = false;
    }
  } catch (err) {
    dbConnected = false;
  }
};

// Initialize database connection
connectToDatabase();

// Email configuration - GoDaddy SMTP
let transporter = null;
try {
  transporter = nodemailer.createTransport({
    host: 'smtpout.secureserver.net', // GoDaddy SMTP
    port: 587, // Try port 587 with STARTTLS
    secure: false, // false for STARTTLS
    auth: {
      user: 'admin@jaehubservices.com',
      pass: 'October@1184J3NnY',
    },
    tls: {
      ciphers: 'SSLv3',
      rejectUnauthorized: false
    }
  });
  console.log('Email transporter configured with GoDaddy SMTP (port 587)');
} catch (emailError) {
  console.log('Email configuration failed:', emailError.message);
}

// Send email notification function
const sendBookingNotification = async (bookingData) => {
  console.log('📧 Starting email notification process...');
  try {
    if (!transporter) {
      console.log('❌ Email not configured - skipping notification');
      return;
    }

    console.log('📋 Booking data received:', JSON.stringify(bookingData, null, 2));

    const mailOptions = {
      from: 'admin@jaehubservices.com',
      to: 'jennyrosesingueo@gmail.com',
      subject: 'New Pet Booking Received',
      html: `
        <h2>New Pet Booking Notification</h2>
        <p>A new booking has been received with the following details:</p>
        
        <table style="border-collapse: collapse; width: 100%;">
          <tr style="background-color: #f2f2f2;">
            <td style="border: 1px solid #ddd; padding: 8px; font-weight: bold;">Full Name:</td>
            <td style="border: 1px solid #ddd; padding: 8px;">${bookingData.fullName}</td>
          </tr>
          <tr>
            <td style="border: 1px solid #ddd; padding: 8px; font-weight: bold;">Contact Number:</td>
            <td style="border: 1px solid #ddd; padding: 8px;">${bookingData.contactNumber}</td>
          </tr>
          <tr style="background-color: #f2f2f2;">
            <td style="border: 1px solid #ddd; padding: 8px; font-weight: bold;">Email:</td>
            <td style="border: 1px solid #ddd; padding: 8px;">${bookingData.email}</td>
          </tr>
          <tr>
            <td style="border: 1px solid #ddd; padding: 8px; font-weight: bold;">Service:</td>
            <td style="border: 1px solid #ddd; padding: 8px;">${bookingData.service}</td>
          </tr>
          <tr style="background-color: #f2f2f2;">
            <td style="border: 1px solid #ddd; padding: 8px; font-weight: bold;">Date:</td>
            <td style="border: 1px solid #ddd; padding: 8px;">${new Date(bookingData.date).toLocaleDateString()}</td>
          </tr>
          <tr>
            <td style="border: 1px solid #ddd; padding: 8px; font-weight: bold;">Time:</td>
            <td style="border: 1px solid #ddd; padding: 8px;">${bookingData.time}</td>
          </tr>
          <tr style="background-color: #f2f2f2;">
            <td style="border: 1px solid #ddd; padding: 8px; font-weight: bold;">Caretaker:</td>
            <td style="border: 1px solid #ddd; padding: 8px;">${bookingData.caretaker}</td>
          </tr>
          <tr>
            <td style="border: 1px solid #ddd; padding: 8px; font-weight: bold;">Status:</td>
            <td style="border: 1px solid #ddd; padding: 8px;">${bookingData.status || 'Pending'}</td>
          </tr>
        </table>
        
        <p style="margin-top: 20px;">
          <strong>Booking ID:</strong> ${bookingData.Id || bookingData.id || 'N/A'}<br>
          <strong>Date Received:</strong> ${new Date().toLocaleString()}
        </p>
        
        <hr style="margin: 20px 0;">
        <p style="color: #666; font-size: 12px;">
          This is an automated notification from the Pet Booking System.
        </p>
      `,
    };

    console.log('📤 Sending email with options:', {
      from: mailOptions.from,
      to: mailOptions.to,
      subject: mailOptions.subject
    });

    await transporter.sendMail(mailOptions);
    console.log('✅ Booking notification email sent successfully to jennyrosesingueo@gmail.com');
  } catch (error) {
    console.error('❌ Error sending booking notification email:', error.message);
    console.error('❌ Full error:', error);
  }
};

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

// In-memory storage fallback
let inMemoryBookings = [];
let nextId = 1;

// Create booking endpoint
app.post('/api/bookings', validateBooking, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { fullName, contactNumber, email, service, date, time, caretaker } = req.body;

    if (dbConnected) {
      // Use database
      const checkQuery = `
        SELECT COUNT(*) as count 
        FROM Bookings 
        WHERE Date = @date AND Time = @time
      `;

      const checkRequest = new sql.Request();
      checkRequest.input('date', sql.Date, date);
      checkRequest.input('time', sql.NVarChar(10), time);
      
      const checkResult = await checkRequest.query(checkQuery);
      
      if (checkResult.recordset[0].count >= 2) {
        return res.status(409).json({ 
          error: 'Time slot is fully booked (maximum 2 appointments per slot)' 
        });
      }

      // Insert new booking with Status and DateUpdated fields
      const insertQuery = `
        INSERT INTO Bookings (FullName, ContactNumber, Email, Service, Date, Time, Caretaker, Status, DateAdded, DateUpdated)
        OUTPUT INSERTED.*
        VALUES (@fullName, @contactNumber, @email, @service, @date, @time, @caretaker, @status, @dateAdded, @dateUpdated)
      `;

      const request = new sql.Request();
      request.input('fullName', sql.NVarChar(100), fullName);
      request.input('contactNumber', sql.NVarChar(15), contactNumber);
      request.input('email', sql.NVarChar(50), email);
      request.input('service', sql.NVarChar(100), service);
      request.input('date', sql.Date, date);
      request.input('time', sql.NVarChar(10), time);
      request.input('caretaker', sql.NVarChar(50), caretaker);
  // Provide explicit DateAdded and DateUpdated parameters to avoid DB defaults issues
  const now = new Date();
  request.input('status', sql.NVarChar(50), 'Pending');
  request.input('dateAdded', sql.DateTime, now);
  request.input('dateUpdated', sql.DateTime, now);

      const result = await request.query(insertQuery);
      
      // Send email notification
      await sendBookingNotification({
        ...req.body,
        ...result.recordset[0]
      });
      
      res.status(201).json({
        message: 'Booking created successfully',
        booking: result.recordset[0]
      });
    } else {
      // Use in-memory storage
      const existingBookings = inMemoryBookings.filter(b => b.date === date && b.time === time);
      
      if (existingBookings.length >= 2) {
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
        status: 'Pending',
        createdAt: new Date().toISOString()
      };

      inMemoryBookings.push(newBooking);

      // Send email notification
      await sendBookingNotification(newBooking);

      res.status(201).json({
        message: 'Booking created successfully',
        booking: newBooking
      });
    }

  } catch (error) {
    console.error('Booking creation error:', error);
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
    
    if (!date || !time) {
      return res.status(400).json({ 
        error: 'Date and time are required' 
      });
    }

    let bookingCount = 0;

    if (dbConnected) {
      const query = `
        SELECT COUNT(*) as count
        FROM Bookings 
        WHERE CAST(Date as DATE) = CAST(@date as DATE) AND Time = @time
      `;

      const request = new sql.Request();
      request.input('date', sql.Date, date);
      request.input('time', sql.NVarChar(10), time);
      
      const result = await request.query(query);
      bookingCount = result.recordset[0].count;
    } else {
      // Use in-memory storage
      const existingBookings = inMemoryBookings.filter(b => {
        const bookingDate = new Date(b.date).toISOString().split('T')[0];
        const queryDate = new Date(date).toISOString().split('T')[0];
        return bookingDate === queryDate && b.time === time;
      });
      bookingCount = existingBookings.length;
    }

    const isAvailable = bookingCount < 2;
    const status = bookingCount === 0 ? 'Available' : bookingCount === 1 ? '1 slot left' : 'Slot not available';
    
    res.json({ 
      available: isAvailable,
      bookingCount: bookingCount,
      status: status
    });
  } catch (error) {
    res.status(500).json({ 
      error: 'Internal server error',
      details: error.message
    });
  }
});

// Health check endpoint
app.get('/api/health', async (req, res) => {
  try {
    if (dbConnected) {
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
    if (dbConnected) {
      const query = 'SELECT * FROM Bookings ORDER BY Date, Time';
      const request = new sql.Request();
      const result = await request.query(query);
      res.json(result.recordset);
    } else {
      const sortedBookings = inMemoryBookings.sort((a, b) => {
        if (a.date === b.date) {
          return a.time.localeCompare(b.time);
        }
        return a.date.localeCompare(b.date);
      });
      res.json(sortedBookings);
    }
  } catch (error) {
    res.status(500).json({ 
      error: 'Internal server error' 
    });
  }
});

// Start server
app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});

// Handle unhandled rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});

module.exports = app;