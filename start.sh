#!/bin/bash
# Start the Energical Dashboard with Backend API

echo "🚀 Starting Energical Dashboard Stack..."
echo ""

# Check if we're in the right directory
if [ ! -f "app.py" ]; then
    echo "❌ Error: Please run this script from /home/lit_smokey/Desktop/energical_datafest"
    exit 1
fi

# Install Python dependencies
echo "📦 Installing Python dependencies..."
pip install -r requirements.txt

# Start backend API in background
echo "🔧 Starting Backend API on port 5000..."
python app.py &
BACKEND_PID=$!

# Give backend time to start
sleep 3

# Start dashboard dev server
echo "⚛️  Starting Dashboard on port 5173..."
cd energical-dashboard
npm run dev &
FRONTEND_PID=$!

echo ""
echo "✅ Stack is starting!"
echo ""
echo "📊 Dashboard: http://localhost:5173"
echo "🔌 Backend API: http://localhost:5000/api"
echo ""
echo "Press Ctrl+C to stop all services"
echo ""

# Wait for both processes
wait
