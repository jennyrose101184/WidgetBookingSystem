import axios from 'axios';
import type { Booking, BookingFormData } from '../types/booking';
import { formatDateForServer } from '../utils/dateUtils';

// Configure your API base URL - replace with your actual backend URL
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const bookingService = {
  // Submit a new booking
  createBooking: async (bookingData: BookingFormData): Promise<Booking> => {
    try {
      console.log('🚀 Sending booking request to:', API_BASE_URL);
      console.log('📝 Booking data:', bookingData);
      
      const response = await api.post('/bookings', {
        fullName: bookingData.fullName,
        contactNumber: bookingData.contactNumber,
        email: bookingData.email,
        service: bookingData.service,
        date: bookingData.date ? formatDateForServer(bookingData.date) : null,
        time: bookingData.time,
        caretaker: bookingData.caretaker,
      });
      
      console.log('✅ Booking response:', response.data);
      return response.data.booking || response.data;
    } catch (error) {
      console.error('❌ Error creating booking:', error);
      console.error('❌ API URL:', API_BASE_URL);
      
      const err = error as any;
      if (err.response && err.response.data) {
        // Pass backend error details to frontend
        throw new Error(err.response.data.error + (err.response.data.details ? ': ' + JSON.stringify(err.response.data.details) : ''));
      }
      throw new Error(err.message || 'Failed to create booking. Please try again.');
    }
  },

  // Get all bookings (optional - for admin purposes)
  getAllBookings: async (): Promise<Booking[]> => {
    try {
      const response = await api.get('/bookings');
      return response.data;
    } catch (error) {
      console.error('Error fetching bookings:', error);
      throw new Error('Failed to fetch bookings.');
    }
  },

  // Check availability for a specific date and time
  checkAvailability: async (date: string, time: string): Promise<boolean> => {
    try {
      console.log('🔍 Frontend checking availability for:', { date, time });
      const response = await api.get(`/bookings/availability?date=${date}&time=${time}`);
      console.log('📊 Availability response:', response.data);
      return response.data.available;
    } catch (error) {
      console.error('Error checking availability:', error);
      // Return true as fallback to allow booking
      return true;
    }
  },

  // Get booking count for a specific date and time
  getBookingCount: async (date: string, time: string): Promise<number> => {
    try {
      const url = `/bookings/availability?date=${date}&time=${time}`;
      console.log('📊 Frontend making request to:', `${API_BASE_URL}${url}`);
      console.log('📊 Frontend request params:', { date, time });
      
      const response = await api.get(url);
      console.log('📊 Frontend received response:', response.data);
      console.log('📊 Extracted booking count:', response.data.bookingCount || 0);
      
      return response.data.bookingCount || 0;
    } catch (error) {
      console.error('❌ Frontend error getting booking count:', error);
      const err = error as any;
      if (err.response) {
        console.error('❌ Response status:', err.response.status);
        console.error('❌ Response data:', err.response.data);
      }
      return 0;
    }
  },
};