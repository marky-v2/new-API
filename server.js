const express = require('express');
const bodyParser = require('body-parser');
const axios = require('axios');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const LINE_ACCESS_TOKEN = process.env.LINE_CHANNEL_ACCESS_TOKEN;
const LINE_USER_ID = process.env.LINE_USER_ID; 

app.use(bodyParser.json());

// Middleware to check for valid headers if needed, or simple logging
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
});

// Helper function to send LINE message
const sendLineMessage = async (message) => {
    try {
        if (!LINE_ACCESS_TOKEN) {
            console.error('LINE_CHANNEL_ACCESS_TOKEN is missing');
            return false;
        }

        // Determine if we are sending to a specific user or broadcasting
        // For this example, if LINE_USER_ID is provided, we push to that user.
        // Otherwise, you might want to use multicast or broadcast (broadcast requires premium plan usually).
        
        let url = 'https://api.line.me/v2/bot/message/push';
        let data = {
            to: LINE_USER_ID,
            messages: [{ type: 'text', text: message }]
        };

        if (!LINE_USER_ID) {
             // Fallback to broadcast (be careful with quota)
             // url = 'https://api.line.me/v2/bot/message/broadcast';
             // data = { messages: [{ type: 'text', text: message }] };
             console.log('No LINE_USER_ID specified, skipping message send to avoid accidental broadcast usage without config.');
             return false;
        }

        const response = await axios.post(url, data, {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${LINE_ACCESS_TOKEN}`
            }
        });
        
        console.log('LINE Message sent:', response.data);
        return true;
    } catch (error) {
        console.error('Error sending LINE message:', error.response ? error.response.data : error.message);
        return false;
    }
};

// Check Stock Endpoint
app.post('/api/stock-check', async (req, res) => {
    const { product, quantity, threshold } = req.body;
    
    if (!product || quantity === undefined) {
        return res.status(400).json({ error: 'Product name and quantity are required.' });
    }

    const limit = threshold || 5; // Default threshold is 5

    console.log(`Checking stock for ${product}: ${quantity} (Threshold: ${limit})`);

    let notificationSent = false;
    
    if (quantity <= 0) {
        const msg = `⚠️ สินค้าหมด! \nสินค้า: ${product} \nคงเหลือ: 0`;
        notificationSent = await sendLineMessage(msg);
    } else if (quantity <= limit) {
        const msg = `⚠️ สินค้าใกล้หมด! \nสินค้า: ${product} \nคงเหลือ: ${quantity}`;
        notificationSent = await sendLineMessage(msg);
    }

    res.json({
        message: 'Stock check processed',
        product,
        quantity,
        status: quantity <= 0 ? 'Out of Stock' : (quantity <= limit ? 'Low Stock' : 'In Stock'),
        notificationSent
    });
});

app.get('/', (req, res) => {
    res.send('Stock Notification API is running.');
});

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
