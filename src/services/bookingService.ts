import axios from 'axios';
import type { Booking, BookingFormData } from '../types/booking';
import { formatDateForServer } from '../utils/dateUtils';

// Configure your API base URL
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
    const response = await api.post('/bookings', {
      fullName: bookingData.fullName,
      contactNumber: bookingData.contactNumber,
      email: bookingData.email,
      service: bookingData.service,
      date: bookingData.date ? formatDateForServer(bookingData.date) : null,
      time: bookingData.time,
      caretaker: bookingData.caretaker,
    });
    
    return response.data.booking || response.data;
  },

  // Get all bookings (optional - for admin purposes)
  getAllBookings: async (): Promise<Booking[]> => {
    const response = await api.get('/bookings');
    return response.data;
  },

  // Check availability for a specific date and time
  checkAvailability: async (date: string, time: string): Promise<{ available: boolean; bookingCount: number; status: string }> => {
    const response = await api.get(`/bookings/availability?date=${date}&time=${time}`);
    return {
      available: response.data.available,
      bookingCount: response.data.bookingCount || 0,
      status: response.data.status || 'Available'
    };
  },

  // Get booking count for a specific date and time
  getBookingCount: async (date: string, time: string): Promise<number> => {
    const response = await api.get(`/bookings/availability?date=${date}&time=${time}`);
    return response.data.bookingCount || 0;
  },
};