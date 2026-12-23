const mongoose = require('mongoose');

const aiLeadSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    phone: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        trim: true,
        lowercase: true
    },
    businessType: {
        type: String,
        enum: ['Exporter', 'Importer', 'Both', 'Other'],
        default: 'Exporter'
    },
    query: {
        type: String,
        default: ''
    }
}, { timestamps: true });

module.exports = mongoose.model('AiLead', aiLeadSchema);
