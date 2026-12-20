import { Schema, model } from 'mongoose';
import { engineerFields } from './Engineer.js';
import { policyFields } from './Policy.js';

const embedded = { _id: false };
const engineerId = { type: Schema.Types.ObjectId, required: true };
const text = { type: String, required: true, trim: true };
const minutes = { type: Number, min: 0, validate: Number.isFinite };

const policySnapshot = new Schema(policyFields, embedded);
const responder = new Schema({ ...engineerFields, engineer: engineerId }, embedded);
const scenarioEntry = new Schema(
  {
    engineer: engineerId,
    response: { type: String, required: true, enum: ['acknowledge', 'no_response'] },
    delayMinutes: {
      type: Number,
      required() {
        return this.response === 'acknowledge';
      },
      validate(value) {
        return this.response === 'acknowledge' && Number.isFinite(value) && value >= 0;
      },
    },
  },
  embedded,
);

const event = new Schema(
  {
    type: text,
    timestamp: { type: Date, required: true },
    elapsedMinutes: { ...minutes, required: true },
    engineer: Schema.Types.ObjectId,
    description: text,
  },
  embedded,
);
const risk = new Schema({ code: text, severity: text, message: text }, embedded);

function matchesPolicy(entries) {
  const levels = this.policySnapshot?.escalationLevels;
  if (!levels?.length || entries?.length !== levels.length) return false;
  const ids = new Set(levels.map((level) => level?.engineerId?.toString()));
  return entries.every((entry) => entry?.engineer && ids.delete(entry.engineer.toString()));
}

const simulationSchema = new Schema(
  {
    incidentName: { ...text, maxLength: 150 },
    incidentTime: { type: Date, required: true },
    policyId: { type: Schema.Types.ObjectId, ref: 'Policy', required: true },
    policySnapshot: { type: policySnapshot, required: true },
    responderSnapshot: { type: [responder], required: true, validate: matchesPolicy },
    scenario: { type: [scenarioEntry], required: true, validate: matchesPolicy },
    timeline: [event],
    riskAnalysisVersion: { type: Number, min: 1, validate: Number.isInteger },
    risks: [risk],
    recommendations: [text],
    outcome: { type: String, required: true, enum: ['compliant', 'breached', 'unacknowledged'] },
    acknowledgementMinutes: {
      type: Number,
      default: null,
      required() {
        return this.outcome !== 'unacknowledged';
      },
      validate(value) {
        if (this.outcome === 'unacknowledged') return value === null;
        return Number.isFinite(value) && value >= 0;
      },
    },
  },
  { timestamps: true },
);

export default model('Simulation', simulationSchema);
