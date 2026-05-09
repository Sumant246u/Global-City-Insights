import mongoose from 'mongoose';

const dataSnapshotSchema = new mongoose.Schema(
  {
    cityId: { type: String, required: true, index: true },
    capturedAt: { type: Date, required: true, default: Date.now, index: true },
    temperatureC: Number,
    feelsLikeC: Number,
    humidity: Number,
    pressure: Number,
    windSpeedMps: Number,
    weatherMain: String,
    weatherDescription: String,
    aqi: Number,
    pm25: Number,
    pm10: Number,
    population: Number,
    geoDbUpdated: Boolean,
  },
  { collection: 'data_snapshots' }
);

dataSnapshotSchema.index({ cityId: 1, capturedAt: -1 });

export const DataSnapshot = mongoose.model('DataSnapshot', dataSnapshotSchema);
