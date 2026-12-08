/**
 * GProA - Modelo de Contador Atómico para Folios
 * backend/models/Counter.js
 */

const mongoose = require('mongoose');
const { Schema } = mongoose;

const counterSchema = new Schema({
    _id: {
        type: String,
        required: true
    },
    seq: {
        type: Number,
        default: 0
    }
}, {
    timestamps: true
});

counterSchema.statics.getNextSequence = async function(key, session = null) {
    const options = { new: true, upsert: true };
    if (session) options.session = session;
    const counter = await this.findOneAndUpdate(
        { _id: key },
        { $inc: { seq: 1 } },
        options
    );
    return counter.seq;
};

const Counter = mongoose.model('Counter', counterSchema);

module.exports = Counter;

