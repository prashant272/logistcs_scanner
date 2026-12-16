const express = require('express');
const router = express.Router();
const chatbotController = require('../controllers/chatbotController');

// POST /api/chatbot/query
router.post('/query', chatbotController.handleChatbotQuery);

// POST /api/chatbot/knowledge (Direct LLM for general logistics knowledge)
router.post('/knowledge', chatbotController.handleLogisticsKnowledge);

module.exports = router;
