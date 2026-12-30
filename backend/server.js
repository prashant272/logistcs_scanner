const express = require("express");
const dotenv = require("dotenv");
dotenv.config();
const cors = require("cors");
const http = require("http");
const connectDB = require("./config/db");
const { initSocket } = require('./utils/socketSetup');
const { initCronJobs } = require('./cron/cronJobs');


connectDB();

const app = express();

app.use(cors());
app.use(express.json());

// Routes
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/admin", require("./routes/adminRoutes"));
app.use("/api/menu", require("./routes/menuRoutes"));
app.use("/api/orders", require("./routes/orderRoutes"));
app.use("/api/offers", require("./routes/offerRoutes"));
app.use("/api/reservation", require("./routes/reservationRoutes"));
app.use("/api/pricing", require("./routes/pricingRoutes"));
app.use("/api/enquiries", require("./routes/enquiryRoutes"));
app.use("/api/contact", require("./routes/contactRoutes"));
app.use("/api/locations", require("./routes/locationRoutes"));
app.use("/api/plans", require("./routes/planRoutes"));
app.use("/api/coupons", require("./routes/couponRoutes"));
app.use("/api/complaints", require("./routes/complaintRoutes"));
app.use("/api/rm", require("./routes/rmRoutes"));
app.use("/api/finance", require("./routes/financeRoutes"));
app.use("/api/invoices", require("./routes/invoiceRoutes"));
app.use("/api/notifications", require("./routes/notificationRoutes"));
app.use("/api/ihc", require("./routes/ihcRoutes"));
app.use("/api/upload", require("./routes/uploadRoutes"));
app.use("/api/delhivery", require("./routes/delhiveryRoutes"));
app.use("/api/payments", require("./routes/paymentRoutes"));
app.use("/api/system-updates", require("./routes/systemUpdateRoutes"));
app.use("/api/crm", require("./routes/crmRoutes"));
app.use("/api/email", require("./routes/emailRoutes"));
app.use("/api/popups", require("./routes/popupRoutes"));
app.use("/api/ads", require("./routes/adRoutes"));
app.use("/api/chatbot", require("./routes/chatbotRoutes"));
app.use("/api/careers", require("./routes/careerRoutes"));

app.get("/", (req, res) => {
    res.send("logistics scanner API Running...");
});

const PORT = process.env.PORT || 5000;

// Automatic cleanup of expired pricing entries (after 30 days of expiry)
const runPricingCleanup = async () => {
    try {
        const mongoose = require('mongoose');
        if (!mongoose.connection || mongoose.connection.readyState !== 1) return;
        
        const Pricing = require('./models/Pricing');
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        thirtyDaysAgo.setHours(0,0,0,0);
        
        const result = await Pricing.deleteMany({
            validUntil: { $lt: thirtyDaysAgo }
        });
        if (result.deletedCount > 0) {
            console.log(`[Pricing Cleanup] Deleted ${result.deletedCount} pricing entries expired before ${thirtyDaysAgo.toLocaleDateString()}`);
        }
    } catch (err) {
        console.error('[Pricing Cleanup Error]', err);
    }
};

const server = http.createServer(app);

// Initialize Socket.io
initSocket(server);

// Initialize Cron Jobs
initCronJobs();

server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    // Run cleanup 10 seconds after startup, then every 24 hours
    setTimeout(runPricingCleanup, 10000);
    setInterval(runPricingCleanup, 24 * 60 * 60 * 1000);
});
