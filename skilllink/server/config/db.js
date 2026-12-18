import mongoose from 'mongoose';
import ServiceCategory from '../models/ServiceCategory.js';

const defaultCategories = [
  { name: 'Plumbing', icon: 'wrench' },
  { name: 'Electrical', icon: 'bolt' },
  { name: 'Cleaning', icon: 'sparkles' },
  { name: 'Painting', icon: 'paintbrush' },
  { name: 'Carpentry', icon: 'hammer' },
  { name: 'AC Repair', icon: 'wind' }
];

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/hackathon');
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    await ServiceCategory.bulkWrite(defaultCategories.map((category) => ({
      updateOne: {
        filter: { name: category.name },
        update: { $setOnInsert: category },
        upsert: true
      }
    })));
  } catch (error) {
    console.error(`Error connecting to MongoDB: ${error.message}`);
    throw error;
  }
};

export default connectDB;
