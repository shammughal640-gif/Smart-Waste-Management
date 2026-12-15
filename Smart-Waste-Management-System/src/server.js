require("dotenv").config();
const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/auth.routes");
const binRoutes = require("./routes/bin.routes");
const complaintRoutes = require("./routes/complaint.routes");
const userRoutes = require("./routes/user.routes");
const logisticsRoutes = require("./routes/logistics.routes");

const app = express();

app.use(cors());
app.use(express.json());

// Health check - useful for other teams to confirm backend is up
app.get("/api/health", (req, res) => {
  res.json({ success: true, message: "Backend is running" });
});

app.use("/api/auth", authRoutes);
app.use("/api/bins", binRoutes);
app.use("/api/complaints", complaintRoutes);
app.use("/api/users", userRoutes);
app.use("/api/logistics", logisticsRoutes);

app.use("/api/notifications", require("./routes/notification.routes"));

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

// Global error handler (catches anything thrown outside try/catch)
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: "Something went wrong" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
