const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const redis = require('redis');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

// Import routes
const authRoutes = require('./routes/auth');
const projectRoutes = require('./routes/projects');
const collaborationRoutes = require('./routes/collaboration');
const executionRoutes = require('./routes/execution');
const terminalRoutes = require('./routes/terminal');
const chatRoutes = require('./routes/chat');
const adminRoutes = require('./routes/admin');
const paymentRoutes = require('./routes/payment');
const analyticsRoutes = require('./routes/analytics');
const sharingRoutes = require('./routes/sharing');

// Import middleware
const authMiddleware = require('./middleware/auth');
const securityMiddleware = require('./middleware/security');
const errorHandler = require('./middleware/errorHandler');

// Import services
const collaborationService = require('./services/collaborationService');
const logger = require('./services/loggerService');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

// Database connections
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/codecollab', {
  useNewUrlParser: true,
  useUnifiedTopology: true
});

const redisClient = redis.createClient({
  url: process.env.REDIS_URI || 'redis://localhost:6379'
});

redisClient.connect().catch(console.error);

// Security middleware
app.use(helmet());
app.use(securityMiddleware);
app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:3000",
  credentials: true
}));
app.use(compression());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // limit each IP to 1000 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/projects', authMiddleware, projectRoutes);
app.use('/api/collaboration', authMiddleware, collaborationRoutes);
app.use('/api/execution', authMiddleware, executionRoutes);
app.use('/api/terminal', authMiddleware, terminalRoutes);
app.use('/api/chat', authMiddleware, chatRoutes);
app.use('/api/admin', authMiddleware, adminRoutes);
app.use('/api/payment', authMiddleware, paymentRoutes);
app.use('/api/analytics', authMiddleware, analyticsRoutes);
app.use('/api/sharing', authMiddleware, sharingRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Error handling
app.use(errorHandler);

// Socket.io for real-time collaboration
io.use(authMiddleware.socketAuth);

io.on('connection', (socket) => {
  logger.info(`User connected: ${socket.user.id}`);

  collaborationService.handleConnection(socket, io);

  socket.on('disconnect', () => {
    logger.info(`User disconnected: ${socket.user.id}`);
    collaborationService.handleDisconnection(socket);
  });
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    mongoose.connection.close();
    redisClient.quit();
    process.exit(0);
  });
});

module.exports = app;