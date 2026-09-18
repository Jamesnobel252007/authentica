require("dotenv").config();

const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

const User = require("./models/User");

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connected");
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  }
};

const seedAdmin = async () => {
  try {
    await connectDB();

    const email = "admin@authentica.local";
    const password = "Admin@123";
    
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      console.log("Admin user already exists.");
      process.exit(0);
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: "Authentica Admin",
      email,
      password: hashedPassword,
      role: "Admin",
      orgName: "Authentica",
    });

    console.log("Admin user created successfully.");
    console.log("Email:", user.email);
    console.log("Password:", password);

    process.exit(0);
  } catch (error) {
    console.error("Failed to create admin:", error);
    process.exit(1);
  }
};

seedAdmin();