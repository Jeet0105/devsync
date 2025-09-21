import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { Server } from 'socket.io';
import http from 'http';
import helmet from 'helmet';
import xss from 'xss-clean';
import mongoSanitize from 'express-mongo-sanitize';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import userRoutes from './router/user.route.js';
import workspaceRoutes from './router/workspace.route.js';
import directoryRoutes from './router/directory.route.js';
import fileRoutes from './router/file.route.js';
import { socketHandler } from './socket/socketHandler.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI;

// ✅ Security Middlewares
app.use(helmet());
app.use(helmet.crossOriginResourcePolicy({ policy: 'cross-origin' }));
app.use(xss());
app.use(mongoSanitize());
app.use(cookieParser());
app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true,
}));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));

// ✅ Rate Limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: 'Too many requests from this IP, please try again later.',
});
app.use('/api/', apiLimiter);

// ✅ MongoDB Connection
mongoose.connect(MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true
})
  .then(() => console.log('✅ MongoDB connected'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// ✅ HTTP + Socket.IO Server
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: 'http://localhost:5173',
    methods: ['GET', 'POST'],
  },
});

// ✅ Attach io to req for controllers to use
app.use((req, res, next) => {
  req.io = io;
  next();
});

// ✅ Socket.IO Events
socketHandler(io);

// ✅ Routes
app.use('/api/users', userRoutes);
app.use('/api/workspaces', workspaceRoutes);
app.use('/api/directories', directoryRoutes);
app.use('/api/files', fileRoutes);

// ✅ Test Route
app.get('/', (req, res) => {
  res.send('🚀 Welcome to CodeTogether Backend!');
});

// ✅ Start Server
server.listen(PORT, () => {
  console.log(`🟢 Server running at http://localhost:${PORT}`);
});
