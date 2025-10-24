-- Create Bookings table for JAEHubBookingSystem database
-- Run this script on your SQL Server to create the required table

USE JAEHubBookingSystem;
GO

-- Drop table if it exists (optional - remove this if you want to keep existing data)
-- DROP TABLE IF EXISTS Bookings;

-- Create Bookings table
CREATE TABLE Bookings (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    FullName NVARCHAR(100) NOT NULL,
    ContactNumber NVARCHAR(15) NOT NULL,
    Email NVARCHAR(50) NOT NULL,
    Service NVARCHAR(100) NOT NULL,
    Date DATE NOT NULL,
    Time NVARCHAR(10) NOT NULL,
    Caretaker NVARCHAR(50) NOT NULL,
    CreatedAt DATETIME DEFAULT GETDATE(),
    UpdatedAt DATETIME DEFAULT GETDATE()
);

-- Create index for better performance on date/time queries
CREATE INDEX IX_Bookings_DateTime ON Bookings (Date, Time);

-- Verify table creation
SELECT 'Table created successfully' AS Status;
SELECT * FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'Bookings';